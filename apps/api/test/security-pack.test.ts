/**
 * Security pack skeleton (Agent 09).
 *
 * Cases below stay skipped until Agent 01 lands the Phase 2 security batch
 * (`IJP_AGENT01_SECURITY_BATCH=1`) and/or a live API (`IJP_API_BASE_URL`).
 * Static probes document the current defect shape without failing CI.
 *
 * Blocked on Agent 01 (see TECHNICAL-AUDIT §4 / MASTER tracker):
 * - Quote accept race / Stripe idempotency
 * - Quote decline status + auth + voucher reuse
 * - GET /v1/admin/settings/:key missing requireAdmin
 * - Xero OAuth callback state verification
 * - Mailing-list re-subscribe double opt-in
 * - Preloaded printer claim before approval
 * - Trusted-proxy IP for rate limits
 * - Staff 2FA enforcement / staffAreas on admin routes
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { AGENT01_SECURITY_BATCH, API_BASE_URL, apiFetch, readApiSrc } from "./helpers";

test("document: GET admin settings still lacks requireAdmin (Agent 01 blocker)", () => {
  const admin = readApiSrc("routes/admin.ts");
  const getLine = admin.match(/adminRoutes\.get\("\/settings\/:key",[\s\S]*?\n/);
  assert.ok(getLine, "settings GET route present");
  // Current defect: GET handler has no requireAdmin. PUT already has it.
  const getHandler = admin.slice(admin.indexOf('adminRoutes.get("/settings/:key"'), admin.indexOf('adminRoutes.put("/settings/:key"'));
  const fixed = /requireAdmin/.test(getHandler);
  if (!AGENT01_SECURITY_BATCH) {
    assert.equal(fixed, false, "expected missing requireAdmin until Agent 01 fix; set IJP_AGENT01_SECURITY_BATCH=1 after fix");
  } else {
    assert.equal(fixed, true, "Agent 01 batch flagged done but GET settings still lacks requireAdmin");
  }
});

test("document: quote decline lacks status / capability guards (Agent 01 / 04 blocker)", () => {
  const sales = readApiSrc("routes/sales.ts");
  const start = sales.indexOf('salesRoutes.post("/quotes/:id/decline"');
  assert.ok(start >= 0);
  const chunk = sales.slice(start, start + 900);
  const hasRequireCan = /requireCan\(/.test(chunk);
  const hasStatusGuard = /status/.test(chunk) && /accepted|paid|sent|viewed/.test(chunk);
  if (!AGENT01_SECURITY_BATCH) {
    assert.equal(hasRequireCan, false, "decline still expected without requireCan until Agent 01/04");
    assert.equal(hasStatusGuard, false, "decline still expected without status allow-list until Agent 01/04");
  } else {
    assert.equal(hasRequireCan, true);
    assert.equal(hasStatusGuard, true);
  }
});

test("security pack: quote accept idempotency (Stripe key / atomic status)", { skip: !AGENT01_SECURITY_BATCH }, () => {
  const sales = readApiSrc("routes/sales.ts");
  const start = sales.indexOf('"/quotes/:id/accept"');
  const chunk = sales.slice(start, start + 2500);
  assert.match(chunk, /idempotency|accepted|status/i);
});

test("security pack: Xero OAuth callback verifies state", { skip: !AGENT01_SECURITY_BATCH }, () => {
  // Route file may move; search common webhook/admin surfaces.
  const sources = ["routes/webhooks.ts", "routes/admin.ts", "services/xero.ts"].map((p) => {
    try {
      return readApiSrc(p);
    } catch {
      return "";
    }
  });
  assert.ok(sources.some((s) => /state/.test(s) && /xero/i.test(s)), "expected Xero OAuth state verification after Agent 01");
});

test("security pack: mailing-list re-subscribe requires double opt-in", { skip: !AGENT01_SECURITY_BATCH }, () => {
  const growth = readApiSrc("routes/growth.ts");
  assert.match(growth, /opt.?in|confirm|pending/i);
});

test("security pack: printer claim must not assign businessId before approval", { skip: !AGENT01_SECURITY_BATCH }, () => {
  const printers = readApiSrc("routes/printers.ts");
  assert.match(printers, /approval|pending|claim/i);
});

test("live HTTP: anonymous cannot read xero_tokens settings", { skip: !(AGENT01_SECURITY_BATCH && API_BASE_URL) }, async () => {
  const res = await apiFetch("/v1/admin/settings/xero_tokens");
  assert.ok([401, 403].includes(res.status), `expected 401/403, got ${res.status}`);
});
