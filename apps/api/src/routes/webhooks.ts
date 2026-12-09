/** Xero and Stripe webhooks, and the Xero connect flow. Raw bodies are verified before anything is trusted. */
import { Hono } from "hono";
import { and, eq, ne } from "drizzle-orm";
import { db, t } from "../db";
import { requireAdmin, type AppEnv } from "../lib/context";
import { enqueue } from "../lib/queue";
import { audit } from "../lib/util";
import { notify, businessManagers } from "../lib/notify";
import { getSetting, safeEqual } from "../lib/util";
import { getInvoice, verifyXeroWebhook, xeroExchangeCode } from "../services/xero";
import { savePaymentMethod, verifyStripeWebhook } from "../services/stripe";
import { env } from "../env";

export const webhookRoutes = new Hono<AppEnv>();

/** Xero invoice events: payment status releases dispatch, commission and loyalty counts. */
webhookRoutes.post("/webhooks/xero", async (c) => {
  const raw = await c.req.text();
  if (!verifyXeroWebhook(raw, c.req.header("x-xero-signature"))) return c.body(null, 401);
  let body: { events: { resourceId: string; eventCategory: string; eventType: string }[] };
  try {
    body = JSON.parse(raw) as typeof body;
  } catch {
    return c.body(null, 400);
  }
  for (const ev of body.events ?? []) {
    if (ev.eventCategory !== "INVOICE") continue;
    const evtKey = `xero_evt:${ev.eventCategory}:${ev.eventType}:${ev.resourceId}`;
    const seen = await getSetting<{ at: number } | null>(evtKey, null);
    if (seen) continue;

    const [order] = await db.select().from(t.orders).where(eq(t.orders.xeroInvoiceId, ev.resourceId));
    let inv: Awaited<ReturnType<typeof getInvoice>>;
    try {
      inv = await getInvoice(ev.resourceId);
    } catch {
      continue;
    }
    const [biz] = await db.select().from(t.businesses).where(eq(t.businesses.xeroContactId, inv.Contact.ContactID));
    if (inv.Status === "PAID" && biz) {
      if (order && order.status !== "paid") {
        await db.update(t.orders).set({ status: "paid", paidAt: new Date() }).where(eq(t.orders.id, order.id));
        await notify(await businessManagers(order.businessId), "N009", { INV: order.xeroInvoiceNumber ?? "" });
        await enqueue("rewards", { kind: "commission_from_order", orderId: order.id });
        await enqueue("rewards", { kind: "referral_check", businessId: order.businessId });
      }
      // v3.3 engine: points on every paid invoice (app, Xero or phone order), pending → available, referral and agent-sale ladder (H10: paid first).
      await enqueue("rewards", { kind: "v33_invoice_paid", xeroInvoiceId: inv.InvoiceID, businessId: biz.id, subTotalExGstCents: Math.round((inv.SubTotal ?? 0) * 100), orderId: order?.id ?? null }, { jobId: `v33-paid-${inv.InvoiceID}` });
      // Loyalty counts every paid cartridge invoice — app, Xero or phone order (plan 12.2). Idempotent per invoice.
      const prods = await db.select({ id: t.products.id, code: t.products.xeroItemCode }).from(t.products);
      const lines = inv.LineItems.map((l) => ({ productId: prods.find((p) => p.code && p.code === l.ItemCode)?.id ?? "", qty: l.Quantity })).filter((l) => l.productId);
      if (lines.length && biz.type === "customer") await enqueue("rewards", { kind: "loyalty_from_invoice", xeroInvoiceId: inv.InvoiceID, businessId: biz.id, lines, credit: false }, { jobId: `loyalty-${inv.InvoiceID}` });
    }
    // H9 clawback: a voided invoice reverses the rewards behind it. Credit notes against a paid invoice are applied by
    // staff from Admin › Rewards › Clawback until the Xero credit-note feed is connected (open question Q10).
    if (inv.Status === "VOIDED") {
      await enqueue("rewards", { kind: "v33_invoice_credited", xeroInvoiceId: inv.InvoiceID, reason: "Invoice voided in Xero" }, { jobId: `v33-void-${inv.InvoiceID}` });
      await audit(null, "xero_invoice_voided", "xero_invoice", inv.InvoiceID);
    }
    await db.insert(t.settings).values({ key: evtKey, value: { at: Date.now() } }).onConflictDoNothing();
  }
  return c.body(null, 200);
});

webhookRoutes.post("/webhooks/stripe", async (c) => {
  const raw = await c.req.text();
  let ev;
  try {
    ev = verifyStripeWebhook(raw, c.req.header("stripe-signature"));
  } catch {
    return c.body(null, 400);
  }
  // Idempotency: Stripe may retry the same event id.
  const evtKey = `stripe_evt:${ev.id}`;
  const seen = await getSetting<{ at: number } | null>(evtKey, null);
  if (seen) return c.json({ received: true, duplicate: true });
  // The event is marked processed only AFTER the handlers succeed: if one throws, Stripe's retry
  // is processed again instead of being dropped as a duplicate. Handlers below are idempotent.

  if (ev.type === "setup_intent.succeeded") {
    const si = ev.data.object as { payment_method: string | null; metadata: { businessId?: string } };
    if (si.payment_method && si.metadata.businessId) await savePaymentMethod(si.metadata.businessId, si.payment_method, null);
  }
  if (ev.type === "payment_intent.succeeded" || ev.type === "payment_intent.payment_failed") {
    const pi = ev.data.object as { id: string; metadata: { orderId?: string } };
    if (pi.metadata.orderId) {
      const ok = ev.type === "payment_intent.succeeded";
      const nextStatus = ok ? "paid" : "payment_failed";
      // Only enqueue Xero payment when status actually transitions (avoids duplicate Payments on redelivery).
      const [o] = await db
        .update(t.orders)
        .set({ status: nextStatus, paidAt: ok ? new Date() : null })
        .where(and(eq(t.orders.id, pi.metadata.orderId), eq(t.orders.stripePaymentIntentId, pi.id), ne(t.orders.status, nextStatus)))
        .returning();
      if (o && ok) await enqueue("xero", { kind: "record_payment", orderId: o.id }, { jobId: `xero-pay-${o.id}` });
      if (o && !ok) await notify(await businessManagers(o.businessId), "N010", { INV: o.xeroInvoiceNumber ?? "" });
    }
  }
  if (ev.type === "charge.refunded") {
    const ch = ev.data.object as { payment_intent?: string | null };
    if (ch.payment_intent) {
      await db.update(t.orders).set({ status: "refunded" }).where(eq(t.orders.stripePaymentIntentId, ch.payment_intent));
    }
  }
  await db.insert(t.settings).values({ key: evtKey, value: { at: Date.now(), type: ev.type } }).onConflictDoNothing();
  return c.json({ received: true });
});

webhookRoutes.get("/integrations/xero/callback", async (c) => {
  const a = c.get("actor");
  requireAdmin(a);
  const code = c.req.query("code");
  const state = c.req.query("state");
  if (!code || !state) return c.text("Missing OAuth code or state", 400);
  const saved = await getSetting<{ state: string; expiresAt: number } | null>("xero_oauth_state", null);
  if (!saved?.state || saved.expiresAt < Date.now() || !safeEqual(saved.state, state)) {
    return c.text("Invalid or expired OAuth state. Start Connect Xero again from Admin › Integrations.", 400);
  }
  await db.delete(t.settings).where(eq(t.settings.key, "xero_oauth_state"));
  await xeroExchangeCode(code);
  return c.redirect(`${env.WEB_URL}/admin/integrations?xero=connected`);
});
