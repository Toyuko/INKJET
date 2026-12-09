/**
 * Regression tests for the December 2026 platform audit fixes.
 * Pure helpers are unit-tested; route guards are checked against the source in the same
 * style as security-pack.test.ts (no DB needed), so they run in CI on every branch.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { isQuoteEditableStatus, STAFF_ONLY_QUOTE_FIELDS, withoutStaffQuoteFields } from "../src/lib/security";
import { readApiSrc } from "./helpers";

/** Source of one Hono handler: from its registration line up to the next top-level route registration. */
function handler(file: string, marker: string): string {
  const src = readApiSrc(file);
  const start = src.indexOf(marker);
  assert.ok(start >= 0, `handler not found: ${marker}`);
  const rest = src.slice(start + marker.length);
  const next = rest.search(/\n[a-zA-Z]+Routes\.(get|post|put|patch|delete)\(/);
  return marker + (next >= 0 ? rest.slice(0, next) : rest);
}

test("customer quote view drops staff routing reasons and assignment", () => {
  const q = { id: "q1", status: "sent", totalCents: 1100, routeReasons: ["Allocated to Agent X — do not quote"], assignedStaffUserId: "staff-1" };
  const out = withoutStaffQuoteFields(q);
  for (const k of STAFF_ONLY_QUOTE_FIELDS) assert.equal(k in out, false, `${k} must not reach customers`);
  assert.equal(out.totalCents, 1100);
  assert.deepEqual(q.routeReasons, ["Allocated to Agent X — do not quote"], "input is not mutated");
});

test("quote editability: accepted and closed quotes are locked", () => {
  for (const s of ["requested", "draft", "sent", "viewed"]) assert.equal(isQuoteEditableStatus(s), true, s);
  for (const s of ["accepted", "invoiced", "paid", "declined", "cancelled", "expired"]) assert.equal(isQuoteEditableStatus(s), false, s);
});

test("GET /quotes/:id strips staff-only fields on every branch", () => {
  const h = handler("routes/sales.ts", 'salesRoutes.get("/quotes/:id"');
  assert.doesNotMatch(h, /c\.json\(\{\s*\.\.\.q,/, "must not spread the raw quote row");
  assert.equal((h.match(/withoutStaffQuoteFields\(/g) ?? []).length, 2);
});

test("quote accept resolves the payment method before the status transition", () => {
  const h = handler("routes/sales.ts", '"/quotes/:id/accept"');
  const pmCheck = h.indexOf('bad("Choose a saved card or bank account.")');
  const transition = h.indexOf("withDbTransaction(");
  assert.ok(pmCheck > 0 && transition > 0 && pmCheck < transition, "payment method must be validated before the quote is accepted");
  assert.doesNotMatch(h, /catch \{/, "Stripe failures must be logged, not swallowed");
});

test("agent RFQs for another business require an accepted lead", () => {
  // First '"/rfqs",' occurrence is the POST registration (the GET follows it).
  const h = handler("routes/sales.ts", '"/rfqs",');
  assert.match(h, /t\.leads\.status, "accepted"/);
});

test("trade-in and campaign uploads must belong to the caller", () => {
  assert.match(handler("routes/sales.ts", '"/trade-ins"'), /ownsUploadKey/);
  assert.match(handler("routes/agent-v31.ts", '"/agents/ad-campaigns"'), /ownsUploadKey/);
});

test("support tickets only reference the caller's own printers", () => {
  const h = handler("routes/team.ts", '"/support/tickets",');
  assert.match(h, /t\.equipment\.businessId, a\.businessId/);
  assert.match(h, /t\.consolePrinters\.businessId, a\.businessId/);
});

test("admin money and quote endpoints are scoped (not open to every staff member)", () => {
  const scoped: [string, RegExp][] = [
    ['adminRoutes.get("/quotes/:id"', /requireStaff\(c\.get\("actor"\), "quotes"\)/],
    ['adminRoutes.patch("/quotes/:id"', /requireStaff\(a, "quotes"\)/],
    ['adminRoutes.get("/rfqs"', /requireStaff\(c\.get\("actor"\), "quotes"\)/],
    ['adminRoutes.get("/rfqs/:id/files"', /requireStaff\(c\.get\("actor"\), "quotes"\)/],
    ['adminRoutes.post("/approvals/trade-in/:id"', /requireStaff\(a, "approvals"\)/],
    ['adminRoutes.post("/approvals/lead/:id"', /requireStaff\(a, "agents"\)/],
    ['adminRoutes.post("/approvals/video/:id"', /requireStaff\(a, "videos"\)/],
  ];
  for (const [marker, guard] of scoped) assert.match(handler("routes/admin.ts", marker), guard, marker);
});

test("staff quote edits are locked after acceptance and validated", () => {
  const h = handler("routes/admin.ts", 'adminRoutes.patch("/quotes/:id"');
  assert.match(h, /isQuoteEditableStatus\(before\.status\)/);
  assert.match(h, /qty: z\.number\(\)\.int\(\)\.min\(1\)/);
  assert.match(h, /if \(!before\) notFound\(\)/);
});

test("price tables stay admin-only on the admin product endpoints", () => {
  const list = handler("routes/admin.ts", 'adminRoutes.get("/products"');
  assert.match(list, /isAdmin/);
  assert.match(list, /buyCents: null/);
  assert.match(handler("routes/admin.ts", 'adminRoutes.post("/products"'), /requireAdmin/);
});

test("pricing table replace validates input and restores rows on failure", () => {
  const h = handler("routes/admin.ts", 'adminRoutes.put("/pricing/:table"');
  assert.match(h, /safeParse/);
  assert.match(h, /previous/);
  assert.doesNotMatch(h, /as Record<string, unknown>\[\];\n/, "raw unvalidated body cast removed");
});

test("staff fleet view hides gateways of businesses that don't share printer status", () => {
  const h = handler("routes/admin.ts", 'adminRoutes.get("/fleet"');
  assert.equal((h.match(/sharesPrinterStatus, true/g) ?? []).length, 2);
});

test("console writes validate site / line / equipment ownership and timestamps", () => {
  const src = readApiSrc("routes/console.ts");
  assert.match(src, /async function assertOwnRefs/);
  assert.match(handler("routes/console.ts", 'consoleRoutes.patch("/console/printers/:id"'), /assertOwnRefs/);
  assert.match(handler("routes/console.ts", 'consoleRoutes.post("/console/printers"'), /assertOwnRefs/);
  assert.match(src, /at: z\.iso\.datetime/);
  assert.match(handler("routes/console.ts", '"/console/printers/:id/history"'), /Number\.isFinite/);
});

test("Stripe events are marked processed only after handling", () => {
  const h = handler("routes/webhooks.ts", 'webhookRoutes.post("/webhooks/stripe"');
  const mark = h.indexOf("db.insert(t.settings)");
  const lastHandler = h.indexOf('ev.type === "charge.refunded"');
  assert.ok(mark > lastHandler, "idempotency marker must be written after the handlers run");
});
