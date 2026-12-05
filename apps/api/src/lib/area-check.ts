/**
 * Loads v3.1 area matches and resolves priority.
 * Allocation wins over lead, existing customer, pin, campaign, then house.
 */
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { resolveAreaCheck, type AreaCheckInput, type AreaMatch } from "@ijp/shared";
import { db, t } from "../db";

export async function loadAreaMatches(input: { businessId?: string | null; postcode?: string | null; abn?: string | null }): Promise<AreaMatch[]> {
  const matches: AreaMatch[] = [];
  const now = new Date();

  const allocWhere = input.abn
    ? and(eq(t.agentAllocations.status, "approved"), eq(t.agentAllocations.abn, input.abn))
    : input.businessId
      ? and(eq(t.agentAllocations.status, "approved"), eq(t.agentAllocations.customerBusinessId, input.businessId))
      : undefined;
  if (allocWhere) {
    const rows = await db
      .select({ id: t.agentAllocations.agentBusinessId, name: t.businesses.name })
      .from(t.agentAllocations)
      .innerJoin(t.businesses, eq(t.businesses.id, t.agentAllocations.agentBusinessId))
      .where(allocWhere)
      .limit(5);
    for (const r of rows) matches.push({ kind: "allocation", agentBusinessId: r.id, agentName: r.name });
  }

  if (input.abn) {
    const leads = await db
      .select({ id: t.leads.agentBusinessId, name: t.businesses.name })
      .from(t.leads)
      .innerJoin(t.businesses, eq(t.businesses.id, t.leads.agentBusinessId))
      .where(and(eq(t.leads.abn, input.abn), eq(t.leads.status, "accepted"), gt(t.leads.protectedUntil, now)))
      .limit(5);
    for (const r of leads) matches.push({ kind: "lead", agentBusinessId: r.id, agentName: r.name });

    const existing = await db
      .select({ id: t.businesses.id, name: t.businesses.name })
      .from(t.businesses)
      .where(and(eq(t.businesses.abn, input.abn), eq(t.businesses.type, "customer")))
      .limit(1);
    if (existing[0] && existing[0].id !== input.businessId) {
      matches.push({ kind: "existing_customer", agentBusinessId: existing[0].id, agentName: existing[0].name });
    }
  }

  if (input.postcode) {
    const pins = await db
      .select({ id: t.enquiryPins.agentBusinessId, name: t.businesses.name })
      .from(t.enquiryPins)
      .innerJoin(t.businesses, eq(t.businesses.id, t.enquiryPins.agentBusinessId))
      .where(and(eq(t.enquiryPins.postcode, input.postcode), isNull(t.enquiryPins.removedAt), gt(t.enquiryPins.expiresAt, now)))
      .limit(5);
    for (const r of pins) matches.push({ kind: "pin", agentBusinessId: r.id, agentName: r.name });

    const since = new Date(now.getTime() - 30 * 86_400_000);
    const camps = await db
      .select({ id: t.agentAdCampaigns.agentBusinessId, name: t.businesses.name, postcodes: t.agentAdCampaigns.postcodes })
      .from(t.agentAdCampaigns)
      .innerJoin(t.businesses, eq(t.businesses.id, t.agentAdCampaigns.agentBusinessId))
      .where(and(eq(t.agentAdCampaigns.status, "approved"), gt(t.agentAdCampaigns.reviewedAt, since)))
      .limit(50);
    for (const r of camps) {
      if (r.postcodes.includes(input.postcode)) matches.push({ kind: "campaign", agentBusinessId: r.id, agentName: r.name });
    }
  }

  return matches;
}

export async function runAreaCheck(input: AreaCheckInput) {
  const matches = await loadAreaMatches(input);
  return { ...resolveAreaCheck(input, matches), matches };
}

export async function countActivePins(agentBusinessId: string): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(t.enquiryPins)
    .where(and(eq(t.enquiryPins.agentBusinessId, agentBusinessId), isNull(t.enquiryPins.removedAt), gt(t.enquiryPins.expiresAt, new Date())));
  return row?.n ?? 0;
}
