/**
 * Background workers (BullMQ). Run with `pnpm dev:worker` (separate process from the API).
 * Repeating jobs: YouTube refresh, quote follow-ups, gateway offline watch, trial check-ins,
 * warranty reminders, voucher expiry, history pruning, Xero item sync, reorder nudges, scheduled campaigns.
 */
import { Worker, type Job } from "bullmq";
import { and, eq, gt, inArray, isNotNull, isNull, lt, sql } from "drizzle-orm";
import { addDays, addMonths, applyLoyalty, BRAND, CONTACT, cartridgeUnits, commissionCents, commissionPayableFrom, DEFAULT_REWARD_SETTINGS, referralEligible, type RewardSettings } from "@ijp/shared";
import { db, t } from "../db";
import { env } from "../env";
import { businessManagers, notify } from "../lib/notify";
import { enqueue, type Jobs } from "../lib/queue";
import { queue, redis } from "../lib/queue-bullmq";

import { getSetting } from "../lib/util";
import { putObject, warrantyCertificate } from "../services/documents";
import { sendEmail } from "../services/email";
import { sendPush } from "../services/push";
import { attachToXero, createXeroQuote, ensureContact, invoiceFromQuote, quotePdf, recordPayment, setQuoteStatus, syncItems, xeroDemoReadiness } from "../services/xero";
import { refreshYouTube } from "../services/youtube";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { s3 } from "../lib/storage";

const connection = redis;

async function fileBuffer(key: string): Promise<Buffer> {
  const r = await s3.send(new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
  return Buffer.from(await r.Body!.transformToByteArray());
}

// ---------------------------- Xero ----------------------------
new Worker<Jobs["xero"]>("xero", async (job) => {
  const d = job.data;
  switch (d.kind) {
    case "create_quote": {
      const [q] = await db.select().from(t.quotes).where(eq(t.quotes.id, d.quoteId));
      // Review without priced lines stays in the staff queue — never auto-SENT.
      if (!q?.lines) return;
      const ready = await xeroDemoReadiness();
      if (!ready.readyForQuotes) {
        console.warn(`[xero] create_quote deferred for ${d.quoteId} (${q.route}): ${ready.blockers.join("; ")}`);
        // Auto quotes must eventually reach Xero SENT — fail the job so BullMQ retries once DEMO is connected.
        // Review quotes stay in the staff queue without burning retries.
        if (q.route === "auto") throw new Error(`Xero DEMO not ready: ${ready.blockers[0]}`);
        return;
      }
      // review → Xero DRAFT only; auto → SENT then PDF/notify via send_quote
      await createXeroQuote(q.id, q.route === "review");
      if (q.route === "auto") await queue("xero").add("send_quote", { kind: "send_quote", quoteId: q.id });
      return;
    }
    case "send_quote": {
      const [q] = await db.select().from(t.quotes).where(eq(t.quotes.id, d.quoteId));
      if (!q?.lines) return; // staff must price review quotes before send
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
      await setQuoteStatus(q.xeroQuoteId, "ACCEPTED");
      const [order] = await db.select().from(t.orders).where(eq(t.orders.quoteId, q.id));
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
        if (order.status === "paid") await queue("xero").add("record_payment", { kind: "record_payment", orderId: order.id });
      }
      return;
    }
    case "record_payment": {
      const [o] = await db.select().from(t.orders).where(eq(t.orders.id, d.orderId));
      const [q] = o ? await db.select().from(t.quotes).where(eq(t.quotes.id, o.quoteId)) : [];
      if (o?.xeroInvoiceId && q?.totalCents) await recordPayment(o.xeroInvoiceId, q.totalCents, `Stripe ${o.stripePaymentIntentId ?? ""}`);
      return;
    }
    case "sync_items":
      await syncItems();
      return;
    case "sync_contact":
      await ensureContact(d.businessId);
      return;
  }
}, { connection, concurrency: 2, limiter: { max: 50, duration: 60_000 } }); // Xero: 60 calls/min per org

// ---------------------------- Email and push ----------------------------
new Worker<Jobs["email"]>("email", async (job) => {
  const attachments = await Promise.all((job.data.attachments ?? []).map(async (a) => ({ filename: a.filename, content: await fileBuffer(a.key) })));
  await sendEmail({ ...job.data, attachments });
}, { connection, concurrency: 5 });

new Worker<Jobs["push"]>("push", async (job) => {
  const d = job.data;
  if (d.marketing) {
    // Max marketing pushes per user per week (default 2).
    const s = await getSetting<RewardSettings>("rewards", DEFAULT_REWARD_SETTINGS);
    const ok: string[] = [];
    for (const u of d.userIds) {
      const k = `mkt:${u}:${Math.floor(Date.now() / (7 * 864e5))}`;
      const n = await redis.incr(k);
      await redis.expire(k, 8 * 86400);
      if (n <= s.marketingPushesPerWeek) ok.push(u);
    }
    d.userIds = ok;
  }
  await sendPush(d.userIds, d);
}, { connection, concurrency: 5 });

// ---------------------------- Documents ----------------------------
new Worker<Jobs["documents"]>("documents", async (job) => {
  const d = job.data;
  if (d.kind === "warranty_certificate") {
    const [r] = await db.select().from(t.warrantyRegistrations).where(eq(t.warrantyRegistrations.id, d.registrationId));
    if (!r) return;
    const [e] = await db.select().from(t.equipment).where(eq(t.equipment.id, r.equipmentId));
    const [biz] = await db.select().from(t.businesses).where(eq(t.businesses.id, e!.businessId!));
    const [site] = e!.siteId ? await db.select().from(t.sites).where(eq(t.sites.id, e!.siteId)) : [];
    if (r.status !== "approved" || !r.endDate) return;
    const kind = r.kind === "app_extension" ? "app_extension" : "standard";
    const pdf = await warrantyCertificate({
      business: biz!.name, model: e!.model, serial: e!.serial, installDate: e!.installDate ?? r.registeredAt, startDate: r.startDate ?? e!.installDate ?? r.registeredAt,
      endDate: r.endDate, years: r.warrantyYears, months: r.warrantyMonths, kind, standardEndedOn: r.standardEndedOn, site: site?.name, registrationId: r.id,
    });
    const key = `warranty/${biz!.id}/${e!.serial}.pdf`;
    await putObject(key, pdf, "application/pdf");
    await db.update(t.warrantyRegistrations).set({ certificateKey: key }).where(eq(t.warrantyRegistrations.id, r.id));
    const ends = r.endDate.toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric", timeZone: "Australia/Sydney" });
    await notify(await businessManagers(biz!.id), kind === "app_extension" ? "N047" : "N015", { model: e!.model, serial: e!.serial, date: ends }, { link: `inkjetprint://printers/${e!.id}` });
  }
}, { connection });

// ---------------------------- Rewards and commission ----------------------------
new Worker<Jobs["rewards"]>("rewards", async (job) => {
  const d = job.data;
  const s = await getSetting<RewardSettings>("rewards", DEFAULT_REWARD_SETTINGS);
  if (d.kind === "loyalty_from_invoice") {
    const exists = await db.select().from(t.loyaltyEvents).where(eq(t.loyaltyEvents.xeroDocumentId, d.xeroInvoiceId));
    if (exists.length) return;
    const prods = await db.select().from(t.products).where(inArray(t.products.id, d.lines.map((l) => l.productId)));
    const units = d.lines.reduce((n, l) => {
      const p = prods.find((x) => x.id === l.productId);
      return n + (p ? cartridgeUnits({ isCartridge: p.isCartridge, isXl: p.isXlCartridge, qty: l.qty }, s) : 0);
    }, 0) * (d.credit ? -1 : 1);
    if (!units) return;
    const [lc] = await db.select().from(t.loyaltyCounters).where(eq(t.loyaltyCounters.businessId, d.businessId));
    const r = applyLoyalty({ units: lc?.units ?? 0, vouchersIssued: lc?.vouchersIssued ?? 0 }, units, s);
    await db.insert(t.loyaltyEvents).values({ businessId: d.businessId, xeroDocumentId: d.xeroInvoiceId, deltaUnits: units });
    await db.insert(t.loyaltyCounters).values({ businessId: d.businessId, ...r.state }).onConflictDoUpdate({ target: t.loyaltyCounters.businessId, set: { ...r.state, updatedAt: new Date() } });
    const managers = await businessManagers(d.businessId);
    for (let i = 0; i < r.newVouchers; i++) {
      const exp = addMonths(new Date(), s.loyaltyValidMonths);
      await db.insert(t.vouchers).values({ businessId: d.businessId, type: "loyalty_printer", percent: String(s.loyaltyPercent), source: "loyalty", expiresAt: exp });
      await notify(managers, "N025", { date: exp.toLocaleDateString("en-AU") }, { link: "inkjetprint://rewards" });
    }
    if (r.reversedVouchers > 0) {
      const unused = await db.select().from(t.vouchers).where(and(eq(t.vouchers.businessId, d.businessId), eq(t.vouchers.type, "loyalty_printer"), isNull(t.vouchers.usedOnQuoteId), isNull(t.vouchers.reversedAt))).limit(r.reversedVouchers);
      if (unused.length) await db.update(t.vouchers).set({ reversedAt: new Date() }).where(inArray(t.vouchers.id, unused.map((v) => v.id)));
    }
    const remaining = s.loyaltyThreshold - (r.state.units % s.loyaltyThreshold);
    if (r.newVouchers === 0 && remaining <= 3) await notify(managers, "N024", { n: remaining });
  }
  if (d.kind === "commission_from_order") {
    const [o] = await db.select().from(t.orders).where(eq(t.orders.id, d.orderId));
    const [q] = o ? await db.select().from(t.quotes).where(eq(t.quotes.id, o.quoteId)) : [];
    if (!q?.agentBusinessId || !q.lines) return;
    const [agent] = await db.select().from(t.agentProfiles).where(eq(t.agentProfiles.businessId, q.agentBusinessId));
    if (!agent || agent.status !== "approved") return;
    const [buyer] = await db.select({ abn: t.businesses.abn }).from(t.businesses).where(eq(t.businesses.id, q.businessId));
    const [ag] = await db.select({ abn: t.businesses.abn }).from(t.businesses).where(eq(t.businesses.id, q.agentBusinessId));
    if (buyer?.abn && buyer.abn === ag?.abn) return; // no self-referral
    const rate = Number(agent.commissionRate);
    const amount = commissionCents(q.lines.map((l) => ({ kind: l.kind, amountCents: l.amountCents, appliesTo: l.appliesTo, productId: l.productId })), rate);
    if (amount <= 0) return;
    await db.insert(t.commissionEntries).values({ agentBusinessId: q.agentBusinessId, quoteId: q.id, orderId: o!.id, baseCents: Math.round(amount / rate), rate: String(rate), amountCents: amount, payableFrom: commissionPayableFrom(o!.paidAt ?? new Date(), s.commissionHoldDays) });
  }
  if (d.kind === "referral_check") {
    const [biz] = await db.select().from(t.businesses).where(eq(t.businesses.id, d.businessId));
    if (!biz?.referredByLinkId) return;
    const [link] = await db.select().from(t.referralLinks).where(eq(t.referralLinks.id, biz.referredByLinkId));
    if (!link || link.kind !== "customer") return; // agents earn commission instead
    const already = await db.select().from(t.creditLedger).where(and(eq(t.creditLedger.source, "referral"), eq(t.creditLedger.sourceId, biz.id)));
    if (already.length) return;
    const hardwarePaid = await db.select({ n: sql<number>`count(*)::int` }).from(t.orders).innerJoin(t.quotes, eq(t.quotes.id, t.orders.quoteId)).where(and(eq(t.orders.businessId, biz.id), eq(t.orders.status, "paid"), sql`exists (select 1 from jsonb_array_elements(${t.quotes.lines}) l where l->>'kind' in ('printer','machine','line_project'))`));
    if (!hardwarePaid[0]?.n) return;
    const [referrer] = await db.select().from(t.businesses).where(eq(t.businesses.id, link.ownerBusinessId));
    if (!referralEligible(referrer?.abn ?? null, biz.abn)) return;
    await db.insert(t.creditLedger).values({ businessId: link.ownerBusinessId, source: "referral", sourceId: biz.id, amountCents: s.referralCreditCents, expiresAt: addMonths(new Date(), s.referralValidMonths) });
    await notify(await businessManagers(link.ownerBusinessId), "N027", { business: biz.name, amount: (s.referralCreditCents / 100).toFixed(0) });
  }
}, { connection });

// ---------------------------- Repeating jobs ----------------------------
new Worker<Jobs["schedule"]>("schedule", async (job: Job<Jobs["schedule"]>) => {
  const kind = job.data.kind;
  const now = new Date();

  if (kind === "youtube") await refreshYouTube();
  if (kind === "xero_items") await queue("xero").add("sync_items", { kind: "sync_items" });

  if (kind === "gateway_watch") {
    const cutoff = new Date(now.getTime() - env.GATEWAY_OFFLINE_AFTER_SECONDS * 1000);
    const stale = await db.select().from(t.gateways).where(and(eq(t.gateways.enabled, true), lt(t.gateways.lastSeenAt, cutoff), isNull(t.gateways.offlineAlertSentAt)));
    for (const g of stale) {
      await db.update(t.gateways).set({ offlineAlertSentAt: now }).where(eq(t.gateways.id, g.id));
      await notify(await businessManagers(g.businessId), "N043", { gateway: g.name, pc: g.pcName ?? "the site PC", time: g.lastSeenAt?.toLocaleTimeString("en-AU", { timeZone: "Australia/Sydney" }) });
    }
    // Printers a gateway watches that stopped answering → N035 (once per outage).
    const silent = await db.select({ p: t.consolePrinters }).from(t.consolePrinters).innerJoin(t.gateways, eq(t.gateways.id, t.consolePrinters.gatewayId)).where(and(eq(t.consolePrinters.lastStatus, "not_reachable"), gt(t.gateways.lastSeenAt, cutoff)));
    for (const { p } of silent) {
      const k = `n035:${p.id}:${p.lastCheckedAt?.toISOString().slice(0, 13)}`;
      if (await redis.set(k, "1", "EX", 86400, "NX")) await notify(await businessManagers(p.businessId), "N035", { printer: p.name, time: p.lastCheckedAt?.toLocaleTimeString("en-AU", { timeZone: "Australia/Sydney" }) });
    }
  }

  if (kind === "quote_followups") {
    const open = await db.select().from(t.quotes).where(and(inArray(t.quotes.status, ["sent", "viewed"]), eq(t.quotes.followUpsOff, false)));
    for (const q of open) {
      const age = Math.floor((now.getTime() - q.updatedAt.getTime()) / 864e5);
      const toExpiry = q.expiresAt ? Math.floor((q.expiresAt.getTime() - now.getTime()) / 864e5) : 99;
      const due = [3, 7, 14].includes(age) || toExpiry === 2;
      if (due && q.requesterUserId) await notify([q.requesterUserId], "N007", { QU: q.xeroQuoteNumber, date: q.expiresAt?.toLocaleDateString("en-AU") }, { link: `inkjetprint://quotes/${q.id}` });
      if (toExpiry < 0) await db.update(t.quotes).set({ status: "expired" }).where(eq(t.quotes.id, q.id));
    }
  }

  if (kind === "trials") {
    const active = await db.select().from(t.trials).where(and(eq(t.trials.kind, "trial"), inArray(t.trials.status, ["dispatched", "active"])));
    for (const tr of active) {
      if (!tr.startsOn || !tr.requesterUserId) continue;
      const day = Math.floor((now.getTime() - tr.startsOn.getTime()) / 864e5);
      if (day === 3 || day === 14) await notify([tr.requesterUserId], "N020", {});
      if (day === 19) await notify([tr.requesterUserId], "N021", { date: tr.dueOn?.toLocaleDateString("en-AU") });
      if (day >= 21) await db.update(t.trials).set({ status: "due" }).where(eq(t.trials.id, tr.id));
    }
  }

  if (kind === "warranty_reminders") {
    const in90 = addDays(now, 90);
    const ending = await db.select().from(t.equipment).where(and(eq(t.equipment.status, "active"), sql`${t.equipment.warrantyEndsOn}::date = ${in90.toISOString().slice(0, 10)}::date`));
    for (const e of ending) {
      if (!e.businessId) continue;
      // The 12-month app extension ending is the natural moment to offer a trade-in to a new SPH (decision 50).
      const code = e.appExtensionGivenAt ? "N050" : "N038";
      await notify(await businessManagers(e.businessId), code, { model: e.model, serial: e.serial, date: e.warrantyEndsOn?.toLocaleDateString("en-AU", { timeZone: "Australia/Sydney" }) }, { link: `inkjetprint://printers/${e.id}` });
    }
  }

  if (kind === "voucher_expiry") {
    const soon = await db.select().from(t.vouchers).where(and(isNull(t.vouchers.usedOnQuoteId), isNull(t.vouchers.reversedAt), sql`${t.vouchers.expiresAt}::date = ${addDays(now, 14).toISOString().slice(0, 10)}::date`));
    for (const v of soon) await notify(await businessManagers(v.businessId), "N026", { voucher: v.type.replace("_", " "), date: v.expiresAt.toLocaleDateString("en-AU") });
  }

  if (kind === "prune") {
    await db.delete(t.printerStatusHistory).where(lt(t.printerStatusHistory.at, addDays(now, -90)));
    await db.delete(t.printerCommands).where(lt(t.printerCommands.at, addDays(now, -730)));
    await db.delete(t.notifications).where(lt(t.notifications.createdAt, addDays(now, -365)));
  }

  if (kind.startsWith("campaign:")) {
    const id = kind.split(":")[1]!;
    const [cmp] = await db.select().from(t.campaigns).where(eq(t.campaigns.id, id));
    if (!cmp) return;
    const seg = cmp.segment as { audience?: "customers" | "agents" | "everyone"; state?: string; model?: string; models?: string[]; outOfWarranty?: boolean };
    let users = await db.select({ u: t.members.userId, biz: t.members.businessId }).from(t.members).innerJoin(t.businesses, eq(t.businesses.id, t.members.businessId)).where(and(eq(t.businesses.accessLevel, "approved"), seg.state ? eq(t.businesses.state, seg.state) : undefined, seg.audience === "agents" ? inArray(t.businesses.type, ["agent", "distributor"]) : seg.audience === "customers" ? eq(t.businesses.type, "customer") : undefined));
    const models = seg.models ?? (seg.model ? [seg.model] : null);
    if (models || seg.outOfWarranty) {
      const owners = await db
        .select({ b: t.equipment.businessId, fam: t.products.modelFamily, ends: t.equipment.warrantyEndsOn })
        .from(t.equipment)
        .leftJoin(t.products, eq(t.products.id, t.equipment.productId))
        .where(models ? inArray(t.products.modelFamily, models) : undefined);
      const set = new Set(owners.filter((o) => !seg.outOfWarranty || !o.ends || o.ends < now).map((o) => o.b));
      users = users.filter((u) => set.has(u.biz));
    }
    const channels = cmp.channels ?? ["push"];
    if (channels.includes("push")) await notify(users.map((u) => u.u), "N036", { title: cmp.title, text: cmp.text, date: "" }, { marketing: true, link: cmp.link ?? undefined });
    let emailed = 0;
    if (channels.includes("email")) {
      // Email goes ONLY to confirmed mailing-list subscribers (decision 54). Segmented campaigns email the segment's
      // subscribers; an unsegmented one emails the whole list, including website and agent-site sign-ups.
      const segmented = Boolean(models || seg.outOfWarranty || seg.state || seg.audience);
      const ids = users.map((u) => u.u);
      const list = await db
        .select()
        .from(t.mailingList)
        .where(and(isNotNull(t.mailingList.confirmedAt), isNull(t.mailingList.unsubscribedAt), segmented ? (ids.length ? inArray(t.mailingList.userId, ids) : sql`false`) : undefined));
      for (const r of list) {
        await enqueue("email", {
          to: r.email,
          subject: cmp.title,
          text: `${cmp.text}${cmp.link?.startsWith("http") ? `\n\n${cmp.link}` : ""}\n\n—\n${BRAND.legalName} · ABN ${BRAND.abn} · ${BRAND.address}\n${CONTACT.supportPhone} · ${CONTACT.salesEmail}\nUnsubscribe: ${env.WEB_URL}/mailing-list/unsubscribe/${r.unsubscribeToken}`,
        });
        emailed++;
      }
    }
    await db.update(t.campaigns).set({ status: "sent", sentAt: now, sentCount: users.length + emailed }).where(eq(t.campaigns.id, id));
  }

  if (kind === "campaigns_due") {
    const due = await db.select().from(t.campaigns).where(and(eq(t.campaigns.status, "scheduled"), lt(t.campaigns.scheduleAt, now)));
    for (const cmp of due) await queue("schedule").add(`campaign:${cmp.id}`, { kind: `campaign:${cmp.id}` });
  }
}, { connection });

// Register repeating jobs (idempotent).
const every = async (id: string, ms: number) => queue("schedule").upsertJobScheduler(id, { every: ms }, { name: id, data: { kind: id } });
await every("youtube", 60 * 60 * 1000);
await every("xero_items", 24 * 60 * 60 * 1000);
await every("gateway_watch", 60 * 1000);
await every("quote_followups", 24 * 60 * 60 * 1000);
await every("trials", 24 * 60 * 60 * 1000);
await every("warranty_reminders", 24 * 60 * 60 * 1000);
await every("voucher_expiry", 24 * 60 * 60 * 1000);
await every("prune", 24 * 60 * 60 * 1000);
await every("campaigns_due", 60 * 1000);

console.log("INKJETPRINT workers running");
