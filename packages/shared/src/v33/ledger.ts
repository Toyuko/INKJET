/**
 * Points wallet (brief 3.4, hard rules H1, H9, H10).
 *  - One wallet per business account. Balance = SUM of reward_ledger rows; never stored or edited directly.
 *  - pending (invoice unpaid) → available → used / reversed / expired.
 *  - Staff corrections are ledger rows with a reason. Clawback writes reversing rows; it never deletes.
 */
import type { V33Settings } from "./settings";
import { NON_CONSUMABLE_SCOPES, type VoucherScope } from "./rules";

export const LEDGER_STATUSES = ["pending", "available", "used", "reversed", "expired"] as const;
export type LedgerStatus = (typeof LEDGER_STATUSES)[number];

export interface LedgerEntry {
  id: string;
  points: number; // + earn, − spend / reverse / expire
  status: LedgerStatus;
  sourceEvent: string;
  sourceRef?: string | null; // xero invoice id, referral id, printer id …
  reversesEntryId?: string | null;
  createdAt: string;
  expiresAt?: string | null;
  reason?: string | null;
}

export interface WalletSummary {
  availablePoints: number;
  pendingPoints: number;
  valueCents: number;
  expiringSoon: { points: number; on: string }[];
}

/**
 * H9: the wallet is a pure function of ledger rows.
 * Earn rows count while `available` and unexpired; negative rows (spend, reversal, expiry, correction) always count.
 */
export function walletBalance(entries: LedgerEntry[], s: V33Settings, now: Date = new Date()): WalletSummary {
  let available = 0;
  let pending = 0;
  const byId = new Map(entries.map((e) => [e.id, e]));
  for (const e of entries) {
    if (e.points < 0) {
      // A reversal of a pending row never touched the available balance.
      const target = e.reversesEntryId ? byId.get(e.reversesEntryId) : undefined;
      if (target?.status === "pending") pending += e.points;
      else available += e.points;
    } else if (e.status === "pending") pending += e.points;
    else if (e.status === "available" || e.status === "used") available += e.points;
  }
  // Expiry the nightly job hasn't written yet still applies (same FIFO maths as the job).
  for (const x of expiryEntries(entries, now)) available += x.points;
  // Warn about points that will expire in the next 60 days (FIFO remainder).
  const soon = expiryEntries(entries, new Date(now.getTime() + 60 * 864e5))
    .filter((x) => !expiryEntries(entries, now).some((y) => y.reversesEntryId === x.reversesEntryId))
    .map((x) => ({ points: -x.points, on: (byId.get(x.reversesEntryId ?? "")?.expiresAt ?? "").slice(0, 10) }));
  available = Math.max(0, available);
  return { availablePoints: available, pendingPoints: Math.max(0, pending), valueCents: available * s.pointValueCents, expiringSoon: soon };
}

/** 1 point per $1 ex GST on paid invoices, every product including consumables (earning is fine; spending isn't). */
export function pointsForPaidInvoice(totalExGstCents: number, s: V33Settings): number {
  return Math.max(0, Math.floor((totalExGstCents / 100) * s.pointsPerDollarExGst));
}

export function pointsExpiry(earnedAt: Date, s: V33Settings): Date {
  const d = new Date(earnedAt);
  d.setUTCMonth(d.getUTCMonth() + s.pointsExpiryMonths);
  return d;
}

/**
 * H10: nothing becomes available until the Xero invoice behind it is paid.
 * Points from invoice-linked events start `pending` and move to `available` on payment.
 */
export function initialLedgerStatus(linkedToInvoice: boolean, invoicePaid: boolean): LedgerStatus {
  return linkedToInvoice && !invoicePaid ? "pending" : "available";
}

/** H1: points can be spent on printers, machines, spares, accessories and service — never consumables, never cashed out. */
export function pointsSpendableOn(scope: VoucherScope | "consumables" | "cash"): boolean {
  return (NON_CONSUMABLE_SCOPES as string[]).includes(scope);
}

export interface SpendCheck {
  ok: boolean;
  reason?: string;
  maxPoints: number;
}

/**
 * How many points may be applied to a quote: only against its non-consumables subtotal, only by a user with
 * purchasing permission, never more than the wallet holds.
 */
export function maxSpendablePoints(input: { availablePoints: number; nonConsumablesSubtotalCents: number; canPurchase: boolean }, s: V33Settings): SpendCheck {
  if (!input.canPurchase) return { ok: false, reason: "Only people who can buy for your business can spend points.", maxPoints: 0 };
  const cap = Math.floor(input.nonConsumablesSubtotalCents / s.pointValueCents);
  const maxPoints = Math.max(0, Math.min(input.availablePoints, cap));
  return maxPoints > 0 ? { ok: true, maxPoints } : { ok: false, reason: "Points can't be used on ink or cartridges.", maxPoints: 0 };
}

/**
 * H9 clawback: when the paid invoice behind rewards is credited or refunded, write a reversing row for every
 * earn row tied to it that hasn't already been reversed. Returns the rows to insert.
 */
export function clawbackEntries(entries: LedgerEntry[], sourceRef: string, reason: string, now: Date = new Date()): Omit<LedgerEntry, "id">[] {
  const already = new Set(entries.filter((e) => e.reversesEntryId).map((e) => e.reversesEntryId));
  return entries
    .filter((e) => e.sourceRef === sourceRef && e.points > 0 && !already.has(e.id) && e.status !== "reversed" && e.status !== "expired")
    .map((e) => ({ points: -e.points, status: "reversed" as const, sourceEvent: "clawback", sourceRef, reversesEntryId: e.id, createdAt: now.toISOString(), reason }));
}

/**
 * Expiry job: spends are taken from the oldest points first (FIFO), so only the unspent remainder of an earn row
 * expires. Returns one negative "expired" row per earn row past its expiry that still has points left.
 */
export function expiryEntries(entries: LedgerEntry[], now: Date = new Date()): Omit<LedgerEntry, "id">[] {
  const done = new Set(entries.filter((e) => e.reversesEntryId).map((e) => e.reversesEntryId));
  const earns = entries
    .filter((e) => e.points > 0 && (e.status === "available" || e.status === "used") && !done.has(e.id))
    .sort((a, b) => (a.expiresAt ?? "9999").localeCompare(b.expiresAt ?? "9999") || a.createdAt.localeCompare(b.createdAt));
  let spent = -entries.filter((e) => e.points < 0 && !e.reversesEntryId).reduce((n, e) => n + e.points, 0);
  const out: Omit<LedgerEntry, "id">[] = [];
  for (const e of earns) {
    const used = Math.min(spent, e.points);
    spent -= used;
    const left = e.points - used;
    if (left > 0 && e.expiresAt && new Date(e.expiresAt) <= now) {
      out.push({ points: -left, status: "expired", sourceEvent: "expiry", sourceRef: e.sourceRef ?? null, reversesEntryId: e.id, createdAt: now.toISOString(), reason: "Points expired" });
    }
  }
  return out;
}

/** H5: rewards always go to the business account, never to an individual employee. */
export function rewardRecipient(referrer: { businessId: string | null; userId?: string | null }): { accountId: string } {
  if (!referrer.businessId) throw new Error("Rewards go to a business account. The referrer has no business account yet.");
  return { accountId: referrer.businessId };
}
