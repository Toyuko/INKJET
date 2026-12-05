/**
 * Xero queue job processor — shared by BullMQ (Node) and Cloudflare Queues consumer.
 * Keeps Xero as financial source of truth; never invents item codes or prices.
 */
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { eq } from "drizzle-orm";
import { db, t } from "../db";
import { env } from "../env";
import type { Jobs } from "../lib/jobs";
import { businessManagers, notify } from "../lib/notify";
import { enqueue } from "../lib/queue";
import { s3 } from "../lib/storage";
import { getSetting } from "../lib/util";
import { putObject } from "../services/documents";
import {
  attachToXero,
  createXeroQuote,
  ensureContact,
  invoiceFromQuote,
  quotePdf,
  recordPayment,
  setQuoteStatus,
  syncItems,
  xeroDemoReadiness,
} from "../services/xero";

async function fileBuffer(key: string): Promise<Buffer> {
  const r = await s3.send(new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
  return Buffer.from(await r.Body!.transformToByteArray());
}

export async function processXeroJob(d: Jobs["xero"]): Promise<void> {
  switch (d.kind) {
    case "create_quote": {
      const [q] = await db.select().from(t.quotes).where(eq(t.quotes.id, d.quoteId));
      if (!q?.lines) return;
      const ready = await xeroDemoReadiness();
      if (!ready.readyForQuotes) {
        console.warn(`[xero] create_quote deferred for ${d.quoteId} (${q.route}): ${ready.blockers.join("; ")}`);
        if (q.route === "auto") throw new Error(`Xero DEMO not ready: ${ready.blockers[0]}`);
        return;
      }
      await createXeroQuote(q.id, q.route === "review");
      if (q.route === "auto") await enqueue("xero", { kind: "send_quote", quoteId: q.id });
      return;
    }
    case "send_quote": {
      const [q] = await db.select().from(t.quotes).where(eq(t.quotes.id, d.quoteId));
      if (!q?.lines) return;
      const ready = await xeroDemoReadiness();
      if (!ready.readyForQuotes) {
        console.warn(`[xero] send_quote deferred for ${d.quoteId}: ${ready.blockers.join("; ")}`);
        throw new Error(`Xero DEMO not ready: ${ready.blockers[0]}`);
      }
      if (!q.xeroQuoteId) await createXeroQuote(q.id, false);
      else await setQuoteStatus(q.xeroQuoteId, "SENT");
      const [fresh] = await db.select().from(t.quotes).where(eq(t.quotes.id, d.quoteId));
      const pdf = await quotePdf(fresh!.xeroQuoteId!);
      const key = `quotes/${fresh!.businessId}/${fresh!.xeroQuoteNumber}.pdf`;
      await putObject(key, pdf, "application/pdf");
      await db.update(t.quotes).set({ pdfKey: key, status: "sent", updatedAt: new Date() }).where(eq(t.quotes.id, fresh!.id));
      const [biz] = await db.select({ name: t.businesses.name }).from(t.businesses).where(eq(t.businesses.id, fresh!.businessId));
      const recipients = [...new Set([fresh!.requesterUserId, ...(await businessManagers(fresh!.businessId))].filter(Boolean) as string[])];
      await notify(recipients, fresh!.source === "get_my_price" ? "N006" : "N005", { QU: fresh!.xeroQuoteNumber, business: biz?.name, product: "" }, { link: `inkjetprint://quotes/${fresh!.id}` });
      return;
    }
    case "accept_quote": {
      const [q] = await db.select().from(t.quotes).where(eq(t.quotes.id, d.quoteId));
      if (!q?.xeroQuoteId) return;
      const [order] = await db.select().from(t.orders).where(eq(t.orders.quoteId, q.id));
      // Idempotent retry: never create a second Xero invoice for the same order.
      if (order?.xeroInvoiceId) {
        if (order.status === "paid") await enqueue("xero", { kind: "record_payment", orderId: order.id }, { jobId: `xero-pay-${order.id}` });
        return;
      }
      await setQuoteStatus(q.xeroQuoteId, "ACCEPTED");
      const [biz] = await db.select().from(t.businesses).where(eq(t.businesses.id, q.businessId));
      const dueDays = order?.paymentMethod === "terms" ? Number(biz?.creditTerms?.match(/\d+/)?.[0] ?? 30) : 0;
      const inv = await invoiceFromQuote(q.id, dueDays);
      if (q.poFileKey) {
        const buf = await fileBuffer(q.poFileKey);
        const name = `PO ${q.poNumber ?? q.requestNo}.${q.poFileKey.split(".").pop()}`;
        await attachToXero("Quotes", q.xeroQuoteId, name, buf, "application/pdf").catch(() => undefined);
        await attachToXero("Invoices", inv.invoiceId, name, buf, "application/pdf");
      }
      await db.update(t.quotes).set({ status: "invoiced" }).where(eq(t.quotes.id, q.id));
      if (order) {
        await db.update(t.orders).set({ xeroInvoiceId: inv.invoiceId, xeroInvoiceNumber: inv.number, xeroOnlineInvoiceUrl: inv.onlineUrl }).where(eq(t.orders.id, order.id));
        if (order.status === "paid") await enqueue("xero", { kind: "record_payment", orderId: order.id }, { jobId: `xero-pay-${order.id}` });
      }
      return;
    }
    case "decline_quote": {
      const [q] = await db.select().from(t.quotes).where(eq(t.quotes.id, d.quoteId));
      if (q?.xeroQuoteId) await setQuoteStatus(q.xeroQuoteId, "DECLINED").catch((e) => console.warn(`[xero] decline_quote ${d.quoteId}`, e));
      return;
    }
    case "record_payment": {
      const [o] = await db.select().from(t.orders).where(eq(t.orders.id, d.orderId));
      const [q] = o ? await db.select().from(t.quotes).where(eq(t.quotes.id, o.quoteId)) : [];
      if (!o?.xeroInvoiceId || !q?.totalCents) return;
      const payKey = `xero_payment_recorded:${o.id}`;
      const seen = await getSetting<{ at: number } | null>(payKey, null);
      if (seen) return;
      await recordPayment(o.xeroInvoiceId, q.totalCents, `Stripe ${o.stripePaymentIntentId ?? ""}`);
      await db.insert(t.settings).values({ key: payKey, value: { at: Date.now(), invoiceId: o.xeroInvoiceId } }).onConflictDoNothing();
      return;
    }
    case "sync_items":
      await syncItems();
      return;
    case "sync_contact":
      await ensureContact(d.businessId);
      return;
  }
}
