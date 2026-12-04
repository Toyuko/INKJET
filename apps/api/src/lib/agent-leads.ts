/**
 * Shared lead attribution helpers for the agent portal and website-kit embed.
 * Conflict rules: first valid ABN / work-email domain wins while protected (plan 14).
 * v3.1 area pins / allocations will extend this — do not invent a second commission path here.
 */
import { and, eq, gt, ne, or } from "drizzle-orm";
import { emailDomain, FREE_MAIL, isValidAbn } from "@ijp/shared";
import { db, t } from "../db";
import { bad } from "./util";

/** Seeded / ensured by GET+POST agent agreement routes until Agent 01 owns formal seed content. */
export const AGENT_AGREEMENT_VERSION = "2026-11";
export const AGENT_AGREEMENT_TEXT = `INKJETPRINT Agent Agreement (${AGENT_AGREEMENT_VERSION})

You refer manufacturers who need coding and marking. INKJETPRINT quotes, supplies and supports the customer. You receive commission on paid printer and machine sales only — never on ink, cartridges or other consumables.

Lead protection: when we accept a lead you register, that business is protected for you for 90 days (reset by genuine quote/trial/sample activity). First valid registration by ABN or work email domain wins while protected.

Referral link and website kit: share only your INKJETPRINT referral link or embed. Never publish prices. Enquiries from your showcase become your leads once accepted.

Where you act for a customer, tell them you may receive a commission from INKJETPRINT.

Bank details are collected in Xero for payouts — never stored in this app.

This interim text will be replaced after lawyer review (decisions 29 and 72). Allocations, enquiry pins, advertising campaigns and consumables credits from App Plan v3.1 will be added by amendment — they are not live yet.`;

export async function ensureAgentAgreement() {
  const [existing] = await db
    .select()
    .from(t.agreements)
    .where(and(eq(t.agreements.type, "agent"), eq(t.agreements.version, AGENT_AGREEMENT_VERSION)));
  if (existing) return existing;
  const [row] = await db
    .insert(t.agreements)
    .values({ type: "agent", version: AGENT_AGREEMENT_VERSION, text: AGENT_AGREEMENT_TEXT })
    .onConflictDoNothing()
    .returning();
  if (row) return row;
  const [again] = await db
    .select()
    .from(t.agreements)
    .where(and(eq(t.agreements.type, "agent"), eq(t.agreements.version, AGENT_AGREEMENT_VERSION)));
  return again!;
}

export type LeadClash = { id: string; agentBusinessId: string };

/** Returns a protected lead owned by another agent that clashes on ABN or work email domain. */
export async function findProtectedLeadClash(opts: {
  abn?: string | null;
  email?: string | null;
  exceptAgentBusinessId?: string;
}): Promise<{ clash?: LeadClash; domain: string | null; abn: string | undefined }> {
  const abn = opts.abn?.replace(/\s/g, "") || undefined;
  if (abn && !isValidAbn(abn)) bad("That ABN isn't valid.");
  const domain = opts.email ? emailDomain(opts.email) : null;
  const conds = [
    abn ? eq(t.leads.abn, abn) : undefined,
    domain && !FREE_MAIL.has(domain) ? eq(t.leads.emailDomain, domain) : undefined,
  ].filter(Boolean);
  if (!conds.length) return { domain, abn };
  const where = and(
    or(...(conds as never[])),
    gt(t.leads.protectedUntil, new Date()),
    opts.exceptAgentBusinessId ? ne(t.leads.agentBusinessId, opts.exceptAgentBusinessId) : undefined,
  );
  const [clash] = await db
    .select({ id: t.leads.id, agentBusinessId: t.leads.agentBusinessId })
    .from(t.leads)
    .where(where);
  return { clash, domain, abn };
}
