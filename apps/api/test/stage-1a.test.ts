/**
 * Prompt 25 — Stage 1A static + optional live suite.
 * Static guards always run. Live HTTP skips until IJP_API_BASE_URL is set.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { can, PRICE_DISPLAY_MODES, warrantyFor, WARRANTY, isValidAbn } from "@ijp/shared";
import { API_BASE_URL, actorStub, apiFetch, collectPriceLeakPaths, readApiSrc } from "./helpers";

test("stage-1a static: verified email gate on onboarding, quotes, trials, rfqs, agent apply", () => {
  const account = readApiSrc("routes/account.ts");
  const sales = readApiSrc("routes/sales.ts");
  const agents = readApiSrc("routes/agents.ts");
  assert.match(account, /onboarding\/business[\s\S]*?requireVerifiedEmail/);
  assert.match(sales, /createQuoteFor[\s\S]*?requireVerifiedEmail/);
  assert.match(sales, /\/trials[\s\S]*?requireVerifiedEmail/);
  assert.match(sales, /\/rfqs[\s\S]*?requireVerifiedEmail/);
  assert.match(agents, /agents\/apply[\s\S]*?requireVerifiedEmail/);
});

test("stage-1a static: ABN route soft-fails when ABR_GUID missing", () => {
  const pub = readApiSrc("routes/public.ts");
  const abn = readApiSrc("services/abn.ts");
  assert.match(abn, /AbrNotConfiguredError|abrConfigured/);
  assert.match(pub, /abr_not_configured/);
  assert.match(pub, /503/);
});

test("stage-1a static: staffAreas enforced on key admin approval / quote paths", () => {
  const admin = readApiSrc("routes/admin.ts");
  assert.match(admin, /requireStaff\(a,\s*"approvals"\)/);
  assert.match(admin, /requireStaff\(a,\s*"trials"\)/);
  assert.match(admin, /requireStaff\(c\.get\("actor"\),\s*"quotes"\)/);
});

test("stage-1a static: REQUIRE_STAFF_2FA gate exists on requireStaff/requireAdmin", () => {
  const ctx = readApiSrc("lib/context.ts");
  assert.match(ctx, /REQUIRE_STAFF_2FA/);
  assert.match(ctx, /twoFactorEnabled/);
});

test("stage-1a static: customer trial status list endpoint exists", () => {
  const sales = readApiSrc("routes/sales.ts");
  assert.match(sales, /salesRoutes\.get\("\/trials"/);
});

test("stage-1a static: public catalogue never imports pricing / priceList cents", () => {
  const pub = readApiSrc("routes/public.ts");
  assert.doesNotMatch(pub, /from ["'].*services\/pricing["']/);
  assert.doesNotMatch(pub, /rrpCents|unitCents|priceList|distributorBuyCents/);
});

test("stage-1a shared: all four price display modes are defined", () => {
  assert.deepEqual([...PRICE_DISPLAY_MODES], ["hidden", "price_on_request", "rrp_only", "rrp_and_your_price"]);
});

test("stage-1a shared: ABN checksum rejects garbage", () => {
  assert.equal(isValidAbn("00000000000"), false);
  assert.equal(isValidAbn("not-an-abn"), false);
});

test("stage-1a shared: role permissions — public cannot see_prices; owner can request_quote", () => {
  assert.equal(can(actorStub("public"), "see_prices"), false);
  assert.equal(can(actorStub("owner"), "request_quote"), true);
  assert.equal(can(actorStub("operator"), "accept_and_pay"), false);
});

test("stage-1a shared: warranty eligibility — nexgen 7y; legacy extension once; never invent years for other", () => {
  const start = new Date("2024-01-15");
  const asOf = new Date("2024-06-01");
  const nex = warrantyFor({ family: "nexgen", standardYears: 7, startDate: start, asOf, extensionAlreadyGiven: false });
  assert.equal(nex.kind, "standard");
  if (nex.kind === "standard") assert.equal(nex.years, WARRANTY.nexgenYears);

  const expiredStart = new Date("2015-01-01");
  const ext = warrantyFor({ family: "legacy", standardYears: 5, startDate: expiredStart, asOf, extensionAlreadyGiven: false });
  assert.equal(ext.kind, "app_extension");
  if (ext.kind === "app_extension") assert.equal(ext.months, WARRANTY.appExtensionMonths);

  const used = warrantyFor({ family: "legacy", standardYears: 5, startDate: expiredStart, asOf, extensionAlreadyGiven: true });
  assert.equal(used.kind, "expired");

  const other = warrantyFor({ family: "other", standardYears: null, startDate: null, asOf, extensionAlreadyGiven: false });
  assert.equal(other.kind, "needs_review");
});

test("stage-1a static: free 21-day trial dueOn set on dispatch", () => {
  const admin = readApiSrc("routes/admin.ts");
  assert.match(admin, /addDays\(new Date\(\),\s*21\)/);
});

test("stage-1a static: agent apply + lead protection helpers present", () => {
  const agents = readApiSrc("routes/agents.ts");
  assert.match(agents, /agents\/apply/);
  assert.match(agents, /findProtectedLeadClash|agent-leads/);
});

test("live HTTP: public catalogue has no price leaks", { skip: !API_BASE_URL }, async () => {
  const res = await apiFetch("/v1/catalogue/products");
  assert.equal(res.status, 200);
  assert.deepEqual(collectPriceLeakPaths(await res.json()), []);
});

test("live HTTP: anonymous /v1/prices returns none views", { skip: !API_BASE_URL }, async () => {
  const list = await apiFetch("/v1/catalogue/products");
  const products = (await list.json()) as Array<{ id: string }>;
  const res = await apiFetch("/v1/prices", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ productIds: products.slice(0, 2).map((p) => p.id) }),
  });
  assert.equal(res.status, 200);
  const body = (await res.json()) as Array<{ view: { kind: string } }>;
  for (const row of body) assert.equal(row.view.kind, "none");
});

test("live HTTP: ABN endpoint returns 404 or 503 (never 500) for valid-format unknown", { skip: !API_BASE_URL }, async () => {
  // Checksum-valid ABN unlikely to exist; service may 404 or 503 if ABR unset.
  const res = await apiFetch("/v1/abn/51824753556");
  assert.ok([404, 503].includes(res.status), `expected 404/503 got ${res.status}`);
  if (res.status === 503) {
    const body = (await res.json()) as { code?: string };
    assert.equal(body.code, "abr_not_configured");
  }
});

test("live HTTP: unverified cannot create business without session (401)", { skip: !API_BASE_URL }, async () => {
  const res = await apiFetch("/v1/onboarding/business", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ abn: "51824753556", name: "Test Co" }),
  });
  assert.ok([401, 403].includes(res.status), `expected 401/403 got ${res.status}`);
});
