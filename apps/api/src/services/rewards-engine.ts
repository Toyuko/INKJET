/**
 * v3.3 rewards engine — the DB side of packages/shared/src/v33.
 *
 *   fireRewardEvent(): WHEN event → load live rules → IF conditions → WITHIN limits → GIVE reward.
 *
 * Runs on both runtimes (Node worker and the Cloudflare queue consumer): plain queries only, no interactive
 * transactions (neon-http). Idempotency comes from the unique index reward_claims(rule, account, event, source_ref):
 * the same event can never fire the same rule twice, so queue retries are safe.
 *
 * Hard rules enforced here: H1 (rules validated on save + redemption guard), H3 (forbidden events never match),
 * H5 (rewards to business accounts only), H9 (ledger rows only, clawback = reversing rows), H10 (pending until paid).
 */
import { and, desc, eq, gt, inArray, isNull, lte, sql } from "drizzle-orm";
import {
  addMonths,
  clawbackEntries,
  defaultV33Rules,
  initialLedgerStatus,
  isRewardEvent,
  partnerRateStatus,
  pointsExpiry,
  pointsFromSpec,
  resolveV33Settings,
  rewardOptions,
  rewardValueCents,
  ruleMatches,
  walletBalance,
  withinLimits,
  CONSUMABLES_STACKING_GROUP,
  type EventContext,
  type LedgerEntry,
  type ReferralType,
  type RewardEvent,
  type RewardRule,
  type RewardSpec,
  type RuleAudience,
  type V33Settings,
} from "@ijp/shared";
import { db, t } from "../db";
import type { Jobs } from "../lib/jobs";
import { notify, businessManagers, staffUserIds } from "../lib/notify";
import { audit, getSetting, shortCode } from "../lib/util";

export const V33_SETTINGS_KEY = "v33";

export async function loadV33Settings(): Promise<V33Settings> {
  return resolveV33Settings(await getSetting<Partial<V33Settings> | null>(V33_SETTINGS_KEY, null));
}

/** Season key used for "per account per season" limits: the live season's id, else the calendar block. */
export function seasonKeyFor(now: Date, s: V33Settings, seasonId?: string | null): string {
  if (seasonId) return `season:${seasonId}`;
  const block = Math.floor(now.getUTCMonth() / s.seasonLengthMonths) + 1;
  return `${now.getUTCFullYear()}-S${s.seasonLengthMonths}-${block}`;
}

export function rowToRule(r: typeof t.rewardRules.$inferSelect): RewardRule {
  return {
    id: r.id,
    key: r.key,
    name: r.name,
    event: r.event as RewardEvent,
    conditions: r.conditions,
    reward: r.reward,
    limits: r.limits,
    stackingGroup: r.stackingGroup,
    status: r.status as RewardRule["status"],
    startsAt: r.startsAt?.toISOString() ?? null,
    endsAt: r.endsAt?.toISOString() ?? null,
  };
}

/** Insert the starting-value rules (brief 3.4 / 4.4 / 8.3) that don't exist yet. Never overwrites a staff edit. */
export async function seedDefaultRules(actorUserId: string | null): Promise<number> {
  const s = await loadV33Settings();
  let added = 0;
  for (const r of defaultV33Rules(s)) {
    const [row] = await db
      .insert(t.rewardRules)
      .values({ key: r.key ?? null, name: r.name, event: r.event, conditions: r.conditions, rewardType: rewardOptions(r.reward)[0]!.type, reward: r.reward, limits: r.limits, stackingGroup: r.stackingGroup, status: r.status, createdByUserId: actorUserId })
      .onConflictDoNothing()
      .returning({ id: t.rewardRules.id });
    if (row) added++;
  }
  if (added) await audit(actorUserId, "seed_default_rules", "reward_rules", null, null, { added });
  return added;
}

// ---------------------------------------------------------------------------
// Firing an event
// ---------------------------------------------------------------------------

export interface FireInput {
  event: RewardEvent;
  /** H5: always the business account. */
  accountId: string;
  /** Idempotency key for this occurrence, e.g. the Xero invoice id or `${referralId}:qualified`. */
  sourceRef: string;
  /** For "once per printer / referral" limits. */
  targetRef?: string | null;
  amountExGstCents?: number;
  xeroInvoiceId?: string | null;
  invoicePaid?: boolean;
  referralStage?: EventContext["referralStage"];
  referralType?: ReferralType;
  agentSaleIndex?: number;
  monthsSinceFirstAgentSale?: number;
  sellerMilestoneStep?: number;
  actorUserId?: string | null;
}

export interface FireResult {
  matched: number;
  issued: number;
  awaitingChoice: number;
  skipped: { ruleId: string; reason: string }[];
}

async function eventContext(input: FireInput, now: Date): Promise<{ ctx: EventContext; seasonId: string | null } | null> {
  const [biz] = await db.select().from(t.businesses).where(eq(t.businesses.id, input.accountId));
  if (!biz || biz.deletedAt) return null;
  const audience: RuleAudience = biz.type === "agent" || biz.type === "partner" || biz.type === "distributor" ? "seller" : biz.accessLevel === "approved" ? "approved_customer" : "prospect";
  const [site] = await db.select({ postcode: t.sites.postcode }).from(t.sites).where(eq(t.sites.businessId, biz.id)).limit(1);
  const models = await db.selectDistinct({ f: t.products.modelFamily }).from(t.equipment).innerJoin(t.products, eq(t.products.id, t.equipment.productId)).where(eq(t.equipment.businessId, biz.id));
  const [season] = await db.select({ id: t.seasons.id }).from(t.seasons).where(and(lte(t.seasons.startsAt, now), gt(t.seasons.endsAt, now))).limit(1);
  const live = await db.select({ id: t.offers.id }).from(t.offers).where(and(eq(t.offers.status, "live"), lte(t.offers.startsAt, now), gt(t.offers.endsAt, now)));
  return {
    seasonId: season?.id ?? null,
    ctx: {
      event: input.event,
      accountId: biz.id,
      audience,
      state: biz.state,
      postcode: site?.postcode ?? null,
      printerModels: models.map((m) => m.f).filter((f): f is string => Boolean(f)),
      activeSeasonId: season?.id ?? null,
      liveOfferIds: live.map((o) => o.id),
      referralStage: input.referralStage,
      referralType: input.referralType,
      agentSaleIndex: input.agentSaleIndex,
      monthsSinceFirstAgentSale: input.monthsSinceFirstAgentSale,
      sellerMilestoneStep: input.sellerMilestoneStep,
      amountExGstCents: input.amountExGstCents,
    },
  };
}

export async function fireRewardEvent(input: FireInput, now: Date = new Date()): Promise<FireResult> {
  const out: FireResult = { matched: 0, issued: 0, awaitingChoice: 0, skipped: [] };
  if (!isRewardEvent(input.event)) return out; // H3: forbidden / unknown events never reach a rule
  const s = await loadV33Settings();
  const ec = await eventContext(input, now);
  if (!ec) return out;
  const rows = await db.select().from(t.rewardRules).where(and(eq(t.rewardRules.event, input.event), eq(t.rewardRules.status, "live")));
  const seasonKey = seasonKeyFor(now, s, ec.seasonId);
  for (const row of rows) {
    const rule = rowToRule(row);
    if (!ruleMatches(rule, ec.ctx, now)) continue;
    out.matched++;
    const opts = rewardOptions(rule.reward);
    const amount = input.amountExGstCents ?? 0;
    const value = Math.max(...opts.map((o) => rewardValueCents(o, amount, s)), 0);
    const counts = await claimCounts(rule.id, input.accountId, seasonKey, input.targetRef ?? null);
    const lim = withinLimits(rule.limits, counts, value);
    if (!lim.ok) {
      out.skipped.push({ ruleId: rule.id, reason: lim.reason });
      continue;
    }
    const isChoice = opts.length > 1;
    const [claim] = await db
      .insert(t.rewardClaims)
      .values({
        ruleId: rule.id,
        accountId: input.accountId,
        seasonKey,
        targetRef: input.targetRef ?? null,
        sourceEvent: input.event,
        sourceRef: input.sourceRef,
        amountExGstCents: input.amountExGstCents ?? null,
        options: opts,
        valueCents: value,
        status: isChoice ? "awaiting_choice" : "issued",
        xeroInvoiceId: input.xeroInvoiceId ?? null,
      })
      .onConflictDoNothing()
      .returning();
    if (!claim) {
      out.skipped.push({ ruleId: rule.id, reason: "already_given" });
      continue;
    }
    if (isChoice) {
      out.awaitingChoice++;
      await notify(await businessManagers(input.accountId), "N-V33-CHOOSE", { reward: rule.name }, { link: "inkjetprint://rewards", fallback: { title: "Choose your reward", text: "You've earned a reward: {reward}. Open Rewards to choose.", channels: "Push" } });
      continue;
    }
    await issueReward(claim, rule, opts[0]!, s, input, now);
    out.issued++;
  }
  return out;
}

async function claimCounts(ruleId: string, accountId: string, seasonKey: string, targetRef: string | null) {
  const live = sql`${t.rewardClaims.status} <> 'reversed'`;
  const [a] = await db
    .select({
      season: sql<number>`count(*) filter (where ${t.rewardClaims.accountId} = ${accountId} and ${t.rewardClaims.seasonKey} = ${seasonKey})::int`,
      ever: sql<number>`count(*) filter (where ${t.rewardClaims.accountId} = ${accountId})::int`,
      total: sql<number>`count(*)::int`,
      spent: sql<number>`coalesce(sum(${t.rewardClaims.valueCents}), 0)::int`,
      target: targetRef ? sql<number>`count(*) filter (where ${t.rewardClaims.targetRef} = ${targetRef})::int` : sql<number>`0`,
    })
    .from(t.rewardClaims)
    .where(and(eq(t.rewardClaims.ruleId, ruleId), live));
  return { accountThisSeason: a?.season ?? 0, accountEver: a?.ever ?? 0, total: a?.total ?? 0, totalSpentCents: a?.spent ?? 0, sameTarget: a?.target ?? 0 };
}

/** Writes the reward itself. Called directly for single rewards, or after the account chooses one option. */
export async function issueReward(
  claim: typeof t.rewardClaims.$inferSelect,
  rule: Pick<RewardRule, "id" | "name" | "stackingGroup">,
  spec: RewardSpec,
  s: V33Settings,
  input: Pick<FireInput, "xeroInvoiceId" | "invoicePaid" | "actorUserId">,
  now: Date = new Date(),
): Promise<void> {
  const patch: Partial<typeof t.rewardClaims.$inferInsert> = { issuedAt: now, status: "issued" };
  switch (spec.type) {
    case "points": {
      const points = pointsFromSpec(spec, claim.amountExGstCents ?? 0, s);
      if (points <= 0) break;
      const [row] = await db
        .insert(t.rewardLedger)
        .values({
          accountId: claim.accountId,
          ruleId: rule.id,
          sourceEvent: claim.sourceEvent,
          sourceRef: claim.xeroInvoiceId ?? claim.sourceRef,
          points,
          status: initialLedgerStatus(Boolean(input.xeroInvoiceId ?? claim.xeroInvoiceId), input.invoicePaid ?? true),
          expiresAt: pointsExpiry(now, s),
          reason: rule.name,
          actorUserId: input.actorUserId ?? null,
        })
        .returning({ id: t.rewardLedger.id });
      patch.ledgerEntryId = row!.id;
      patch.valueCents = points * s.pointValueCents;
      break;
    }
    case "voucher": {
      const prefix = claim.sourceEvent === "referral_stage" ? "R" : claim.sourceEvent === "video_approved" ? "V" : "W";
      const consumables = spec.scopes.includes("consumables");
      const [v] = await db
        .insert(t.vouchers)
        .values({
          businessId: claim.accountId,
          type: "v33",
          percent: String(spec.percent ?? 0),
          source: claim.sourceEvent === "referral_stage" ? "referral" : claim.sourceEvent === "video_approved" ? "video" : "engine",
          sourceId: claim.id,
          code: `${prefix}-${shortCode(5)}`,
          ruleId: rule.id,
          claimId: claim.id,
          scopes: spec.scopes,
          amountCents: spec.amountCents ?? null,
          maxDiscountCents: spec.maxDiscountCents ?? null,
          minOrderCents: spec.minOrderCents ?? null,
          maxCartridges: consumables ? Math.min(spec.maxCartridges ?? s.consumablesRewardMaxCartridges, s.consumablesRewardMaxCartridges) : null,
          maxItems: spec.maxItems ?? null,
          stackingGroup: consumables ? CONSUMABLES_STACKING_GROUP : rule.stackingGroup === CONSUMABLES_STACKING_GROUP ? null : rule.stackingGroup,
          expiresAt: addMonths(now, spec.validMonths ?? 0),
        })
        .returning({ id: t.vouchers.id });
      patch.voucherId = v!.id;
      break;
    }
    case "credit": {
      await db.insert(t.creditLedger).values({ businessId: claim.accountId, source: "engine", sourceId: claim.id, amountCents: spec.amountCents, expiresAt: spec.validMonths ? addMonths(now, spec.validMonths) : null });
      break;
    }
    case "partner_rate": {
      // One per account; staff may have raised it — never lower an existing rate.
      await db
        .insert(t.partnerRates)
        .values({ accountId: claim.accountId, referralId: claim.targetRef && /^[0-9a-f-]{36}$/.test(claim.targetRef) ? claim.targetRef : null, rate: String(spec.percent), status: "active", agentLastSaleAt: now })
        .onConflictDoUpdate({ target: t.partnerRates.accountId, set: { rate: sql`greatest(${t.partnerRates.rate}, ${String(spec.percent)}::numeric)`, status: "active", agentLastSaleAt: now, updatedAt: now } });
      break;
    }
    case "free_item":
    case "commission_bonus":
      // Fulfilled by staff (free item) or read by commission maths while the condition holds (bonus).
      await notify(await staffUserIds("rewards"), "N-V33-FULFIL", { reward: rule.name }, { fallback: { title: "Reward to fulfil", text: "{reward} was earned. Check the rewards queue.", channels: "Push" } });
      break;
  }
  await db.update(t.rewardClaims).set(patch).where(eq(t.rewardClaims.id, claim.id));
  await audit(input.actorUserId ?? null, "reward_issued", "reward_claims", claim.id, null, { rule: rule.name, type: spec.type });
}

/** The account (a purchaser) picks one option of a "referrer's choice" reward. */
export async function chooseReward(claimId: string, accountId: string, index: number, userId: string): Promise<{ ok: true } | { ok: false; message: string }> {
  const [claim] = await db.select().from(t.rewardClaims).where(and(eq(t.rewardClaims.id, claimId), eq(t.rewardClaims.accountId, accountId)));
  if (!claim || claim.status !== "awaiting_choice") return { ok: false, message: "This reward has already been chosen." };
  const spec = claim.options[index];
  if (!spec) return { ok: false, message: "Pick one of the options." };
  // Guard against a double tap: only one request can move the claim out of awaiting_choice.
  const [locked] = await db.update(t.rewardClaims).set({ status: "issuing", chosenIndex: index, choseByUserId: userId }).where(and(eq(t.rewardClaims.id, claimId), eq(t.rewardClaims.status, "awaiting_choice"))).returning();
  if (!locked) return { ok: false, message: "This reward has already been chosen." };
  const [rule] = await db.select().from(t.rewardRules).where(eq(t.rewardRules.id, claim.ruleId));
  await issueReward(locked, { id: claim.ruleId, name: rule?.name ?? "Reward", stackingGroup: rule?.stackingGroup ?? null }, spec, await loadV33Settings(), { xeroInvoiceId: claim.xeroInvoiceId, invoicePaid: true, actorUserId: userId });
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Paid / credited invoices (H10, H9)
// ---------------------------------------------------------------------------

/** H10: invoice paid → its pending points become available. */
export async function releasePending(xeroInvoiceId: string): Promise<number> {
  const rows = await db.update(t.rewardLedger).set({ status: "available" }).where(and(eq(t.rewardLedger.sourceRef, xeroInvoiceId), eq(t.rewardLedger.status, "pending"))).returning({ id: t.rewardLedger.id });
  return rows.length;
}

/** H9 clawback: invoice credited or refunded → reverse its ledger rows and void unused vouchers from it. */
export async function clawbackInvoice(xeroInvoiceId: string, reason: string, actorUserId: string | null): Promise<{ reversedEntries: number; voidedVouchers: number }> {
  const entries = await db.select().from(t.rewardLedger).where(eq(t.rewardLedger.sourceRef, xeroInvoiceId));
  const byAccount = new Map<string, typeof entries>();
  for (const e of entries) byAccount.set(e.accountId, [...(byAccount.get(e.accountId) ?? []), e]);
  let reversed = 0;
  for (const [accountId, rows] of byAccount) {
    const back = clawbackEntries(rows.map(toLedgerEntry), xeroInvoiceId, reason);
    for (const b of back) {
      await db.insert(t.rewardLedger).values({ accountId, sourceEvent: "clawback", sourceRef: xeroInvoiceId, points: b.points, status: "reversed", reversesEntryId: b.reversesEntryId, reason, actorUserId });
      reversed++;
    }
  }
  const claims = await db.select().from(t.rewardClaims).where(and(eq(t.rewardClaims.xeroInvoiceId, xeroInvoiceId), inArray(t.rewardClaims.status, ["issued", "awaiting_choice"])));
  let voided = 0;
  for (const c of claims) {
    if (c.voucherId) {
      const r = await db.update(t.vouchers).set({ reversedAt: new Date() }).where(and(eq(t.vouchers.id, c.voucherId), isNull(t.vouchers.usedOnQuoteId), isNull(t.vouchers.usedOnInvoiceId), isNull(t.vouchers.reversedAt))).returning({ id: t.vouchers.id });
      voided += r.length;
    }
    await db.update(t.rewardClaims).set({ status: "reversed" }).where(eq(t.rewardClaims.id, c.id));
  }
  await audit(actorUserId, "reward_clawback", "xero_invoice", xeroInvoiceId, null, { reversed, voided, reason });
  return { reversedEntries: reversed, voidedVouchers: voided };
}

export function toLedgerEntry(r: typeof t.rewardLedger.$inferSelect): LedgerEntry {
  return { id: r.id, points: r.points, status: r.status as LedgerEntry["status"], sourceEvent: r.sourceEvent, sourceRef: r.sourceRef, reversesEntryId: r.reversesEntryId, createdAt: r.createdAt.toISOString(), expiresAt: r.expiresAt?.toISOString() ?? null, reason: r.reason };
}

export async function walletFor(accountId: string, now: Date = new Date()) {
  const s = await loadV33Settings();
  const rows = await db.select().from(t.rewardLedger).where(eq(t.rewardLedger.accountId, accountId)).orderBy(desc(t.rewardLedger.createdAt));
  const [pr] = await db.select().from(t.partnerRates).where(eq(t.partnerRates.accountId, accountId));
  const [biz] = await db.select({ deletedAt: t.businesses.deletedAt }).from(t.businesses).where(eq(t.businesses.id, accountId));
  const partnerRate = pr
    ? { rate: Number(pr.rate), status: partnerRateStatus({ agentLastPaidSaleAt: pr.agentLastSaleAt?.toISOString() ?? null, accountClosed: Boolean(biz?.deletedAt) }, s, now) }
    : null;
  return { settings: s, wallet: walletBalance(rows.map(toLedgerEntry), s, now), rows, partnerRate };
}

// ---------------------------------------------------------------------------
// Referral and agent-sale hooks
// ---------------------------------------------------------------------------

/** Fire the ladder rule for a referral stage. Rewards go to the referring business (H5). */
export async function fireReferralStage(referral: typeof t.referrals.$inferSelect, stage: "qualified" | "first_paid_order" | "agent_approved" | "agent_paid_sale", extra: Partial<FireInput> = {}): Promise<FireResult> {
  return fireRewardEvent({
    event: "referral_stage",
    accountId: referral.referrerAccountId,
    sourceRef: extra.sourceRef ?? `${referral.id}:${stage}`,
    targetRef: referral.id,
    referralStage: stage,
    referralType: referral.type as ReferralType,
    ...extra,
  });
}

function monthsBetween(a: Date, b: Date): number {
  return (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth()) - (b.getUTCDate() < a.getUTCDate() ? 1 : 0);
}

/**
 * An agent's sale was paid. If that agent came from a type C referral: the first paid sale moves the referral to
 * agent_paid_sale (Partner Rate), and every paid hardware sale for 24 months earns the referrer points.
 */
export async function onAgentPaidSale(agentBusinessId: string, orderId: string, hardwareExGstCents: number, xeroInvoiceId: string | null, now: Date = new Date()): Promise<void> {
  const [ref] = await db.select().from(t.referrals).where(and(eq(t.referrals.referredAgentBusinessId, agentBusinessId), eq(t.referrals.type, "C"), inArray(t.referrals.stage, ["agent_approved", "agent_paid_sale"])));
  if (!ref) return;
  const first = ref.agentFirstPaidSaleAt ?? now;
  if (!ref.agentFirstPaidSaleAt) {
    await db.update(t.referrals).set({ stage: "agent_paid_sale", agentFirstPaidSaleAt: now, stageDates: { ...ref.stageDates, agent_paid_sale: now.toISOString() }, updatedAt: now }).where(eq(t.referrals.id, ref.id));
  }
  const [{ n } = { n: 0 }] = await db.select({ n: sql<number>`count(distinct ${t.rewardClaims.sourceRef})::int` }).from(t.rewardClaims).where(and(eq(t.rewardClaims.targetRef, ref.id), sql`${t.rewardClaims.sourceRef} like ${`${ref.id}:sale:%`}`));
  // Partner Rate stays active while the agent keeps selling.
  await db.update(t.partnerRates).set({ agentLastSaleAt: now, status: "active", updatedAt: now }).where(eq(t.partnerRates.accountId, ref.referrerAccountId));
  await fireReferralStage(ref, "agent_paid_sale", {
    sourceRef: `${ref.id}:sale:${orderId}`,
    amountExGstCents: hardwareExGstCents,
    agentSaleIndex: ref.agentFirstPaidSaleAt ? Math.max(2, n + 1) : 1,
    monthsSinceFirstAgentSale: monthsBetween(first, now),
    // Clawback (H9) follows the customer invoice behind the sale.
    xeroInvoiceId,
    invoicePaid: true,
  });
}

// ---------------------------------------------------------------------------
// Queue entry point (Node BullMQ worker and Cloudflare queue consumer)
// ---------------------------------------------------------------------------

export type V33Job = Extract<Jobs["rewards"], { kind: `v33_${string}` }>;

export function isV33Job(d: { kind: string }): d is V33Job {
  return d.kind.startsWith("v33_");
}

const HARDWARE_KINDS = new Set(["printer", "machine", "line_project"]);

export async function processV33Job(d: V33Job): Promise<void> {
  if (d.kind === "v33_invoice_credited") {
    await clawbackInvoice(d.xeroInvoiceId, d.reason, null);
    return;
  }
  if (d.kind === "v33_event") {
    if (!isRewardEvent(d.event)) return; // H3 + unknown keys
    await fireRewardEvent({ event: d.event, accountId: d.accountId, sourceRef: d.sourceRef, targetRef: d.targetRef ?? null, amountExGstCents: d.amountExGstCents });
    return;
  }
  // v33_invoice_paid
  await releasePending(d.xeroInvoiceId);
  await fireRewardEvent({ event: "invoice_paid", accountId: d.businessId, sourceRef: d.xeroInvoiceId, amountExGstCents: d.subTotalExGstCents, xeroInvoiceId: d.xeroInvoiceId, invoicePaid: true });
  if (!d.orderId) return;
  const [o] = await db.select().from(t.orders).where(eq(t.orders.id, d.orderId));
  const [q] = o ? await db.select().from(t.quotes).where(eq(t.quotes.id, o.quoteId)) : [];
  if (!q) return;
  // Referred business's first paid order (A/B ladder step).
  const [ref] = await db.select().from(t.referrals).where(and(eq(t.referrals.referredBusinessId, d.businessId), inArray(t.referrals.type, ["A", "B"]), inArray(t.referrals.stage, ["qualified", "quote_sent"])));
  if (ref) {
    const now = new Date();
    await db.update(t.referrals).set({ stage: "first_paid_order", stageDates: { ...ref.stageDates, first_paid_order: now.toISOString() }, updatedAt: now }).where(eq(t.referrals.id, ref.id));
    await fireReferralStage(ref, "first_paid_order", { amountExGstCents: d.subTotalExGstCents, xeroInvoiceId: d.xeroInvoiceId, invoicePaid: true });
  }
  if (q.agentBusinessId && q.lines) {
    const hardware = q.lines.filter((l) => HARDWARE_KINDS.has(l.kind)).reduce((n, l) => n + l.amountCents, 0);
    if (hardware > 0) await onAgentPaidSale(q.agentBusinessId, o!.id, hardware, d.xeroInvoiceId);
  }
}
