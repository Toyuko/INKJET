/**
 * App Plan v3.3 Stage 1B — static API guards for the hard rules that live in the HTTP layer.
 * The business rules themselves are tested in packages/shared/test/v33-hard-rules.test.ts.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { readApiSrc } from "./helpers";

const routes = readApiSrc("routes/v33.ts");
const engine = readApiSrc("services/rewards-engine.ts");
const handler = (path: string, method?: "get" | "post" | "put" | "patch") => {
  const i = method ? Math.max(routes.indexOf(`v33Routes.${method}("${path}"`), routes.indexOf(`adminV33Routes.${method}(\n  "${path}"`), routes.indexOf(`adminV33Routes.${method}("${path}"`), routes.indexOf(`v33Routes.${method}(\n  "${path}"`)) : routes.indexOf(`"${path}"`);
  assert.ok(i > 0, `route ${path} present`);
  const next = routes.slice(i + 1).search(/\n(v33Routes|adminV33Routes)\.(get|post|put|patch|delete)\(/);
  return routes.slice(i, next > 0 ? i + 1 + next : undefined);
};

test("v3.3 routes are mounted: customer on /v1, admin on /v1/admin", () => {
  const app = readApiSrc("app.ts");
  assert.match(app, /app\.route\("\/v1", v33Routes\)/);
  assert.match(app, /app\.route\("\/v1\/admin", adminV33Routes\)/);
  assert.match(routes, /adminV33Routes\.use\("\/v33\/\*", async \(c, next\) => \{\s*requireStaff/);
});

test("H2: the redemption preview is gated like a protected quote and uses the server-side quote snapshot", () => {
  const h = handler("/v33/quotes/:id/redemption");
  assert.match(h, /requireCan\(a, "see_prices"\)/);
  assert.match(h, /eq\(t\.quotes\.businessId, a\.businessId\)/);
  assert.doesNotMatch(h, /c\.req\.(json|valid)\(/, "lines never come from the client");
});

test("H2: the customer Rewards payload carries no catalogue price keys", () => {
  const h = handler("/v33/rewards");
  for (const k of ["rrpCents", "yourCents", "unitCents", "subtotalCents", "totalCents", "priceList"]) assert.doesNotMatch(h, new RegExp(k), k);
});

test("H3: queue events are checked with isRewardEvent before reaching the engine", () => {
  assert.match(engine, /if \(!isRewardEvent\(input\.event\)\) return out;/);
  assert.match(engine, /if \(!isRewardEvent\(d\.event\)\) return;/);
});

test("H4: staff-entered rule text and terms are checked for restricted company names; EF docs are staff-only", () => {
  assert.match(routes, /mentionsRestrictedCompany\(`\$\{b\.name\}/);
  assert.match(handler("/v33/terms", "post"), /mentionsRestrictedCompany\(b\.text/);
  assert.match(routes, /company === "EF" && effective !== "staff"/);
});

test("H5: referrals and rewards belong to the business account", () => {
  assert.match(handler("/v33/referrals", "post"), /requireBusiness\(a\)/);
  assert.match(routes, /referrerAccountId: a\.businessId/);
  assert.match(engine, /accountId: referral\.referrerAccountId/);
});

test("H6: contact consent is stored and the referrer's link is offered when it isn't given", () => {
  const h = handler("/v33/referrals", "post");
  assert.match(h, /contactConsent: b\.contactConsent/);
  assert.match(h, /shareLink: b\.contactConsent \? null/);
  assert.match(routes, /mayContact: mayContactReferred/);
});

test("H7: uploads are only decided by staff; the AI has no reject path and Stage 1B never auto-approves", () => {
  const h = handler("/v33/uploads/:id/decision");
  assert.match(h, /requireStaff\(a, "videos"\)/);
  assert.match(h, /validateUploadDecision\(b\.decision, \{ kind: "staff", userId: a\.userId \}/);
  assert.match(routes, /routeUpload\(\{ purpose: b\.purpose, rewardIsPointsOnly: false, autoCheck: check, ai: null \}/);
  assert.doesNotMatch(routes, /kind: "ai"/);
});

test("H8: v3.3 settings are validated on both the dedicated and the generic settings route", () => {
  assert.match(handler("/v33/settings", "put"), /validateV33Settings\(merged\)/);
  assert.match(readApiSrc("routes/admin.ts"), /key === "v33"[\s\S]{0,200}validateV33Settings/);
});

test("H9: corrections and clawbacks are ledger rows; there is no balance column to edit", () => {
  const schema = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../../../packages/db/src/schema/v33.ts"), "utf8");
  const ledger = schema.slice(schema.indexOf('pgTable(\n  "reward_ledger"'), schema.indexOf("export const rewardClaims"));
  assert.doesNotMatch(ledger, /balance/i);
  assert.doesNotMatch(routes + engine, /update\(t\.rewardLedger\)\.set\(\{ points/);
  assert.match(engine, /sourceEvent: "clawback"/);
});

test("H10: invoice-paid rewards are enqueued only from a PAID Xero invoice; voided invoices claw back", () => {
  const wh = readApiSrc("routes/webhooks.ts");
  const paidBlock = wh.slice(wh.indexOf('if (inv.Status === "PAID" && biz)'), wh.indexOf('if (inv.Status === "VOIDED")'));
  assert.match(paidBlock, /kind: "v33_invoice_paid"/);
  assert.match(wh, /inv\.Status === "VOIDED"[\s\S]{0,200}kind: "v33_invoice_credited"/);
  assert.match(engine, /releasePending\(d\.xeroInvoiceId\)/);
});

test("engine runs on both runtimes: Node worker and the Cloudflare rewards consumer", () => {
  assert.match(readApiSrc("workers/index.ts"), /if \(isV33Job\(d\)\) return processV33Job\(d\);/);
  assert.match(readApiSrc("cf-entry.ts"), /processV33Job/);
  assert.doesNotMatch(engine, /db\.transaction\(/, "neon-http has no interactive transactions");
});

test("terms gate: referrals and uploads require their terms; acceptance records version, device and IP", () => {
  assert.match(handler("/v33/referrals", "post"), /requireTerms\(a, "rewards_referrals"\)/);
  assert.match(handler("/v33/uploads", "post"), /requireTerms\(a, "uploads"\)/);
  const acc = handler("/v33/terms/accept");
  assert.match(acc, /current\.version !== b\.version/);
  assert.match(acc, /device:/);
  assert.match(acc, /ip: clientIp\(c\)/);
});

test("upload link check is SSRF-guarded and never reads the response body", () => {
  const h = handler("/v33/uploads", "post");
  assert.match(h, /isSafePublicUrl\(b\.link\)/);
  assert.match(h, /redirect: "manual"/);
  assert.doesNotMatch(h, /redirect: "follow"/);
  assert.doesNotMatch(h, /res\.(text|json|arrayBuffer)\(/);
});

test("CSV exports neutralise formula injection and are admin-only", () => {
  assert.match(routes, /\/\^\[=\+\\-@\\t\\r\]\/\.test\(s\)/);
  assert.match(handler("/v33/export/:what"), /requireAdmin\(a\)/);
});

test("Engine events are fired (queued) from the existing approval routes, idempotent per source", () => {
  const admin = readApiSrc("routes/admin.ts");
  assert.match(admin, /event: "account_approved", accountId: biz\.id[\s\S]*jobId: `v33-approved-\$\{biz\.id\}`/);
  assert.match(admin, /kind === "app_extension" \? "older_printer_registered" : "printer_registered"[\s\S]*jobId: `v33-reg-\$\{r\.id\}`/);
  const line = handler("/v33/printers/:id/line-machine", "post");
  assert.match(line, /ownPrinter\(a, c\.req\.param\("id"\)\)/, "only the account's own printer");
  assert.match(line, /event: "line_machine_added"/);
  const trade = handler("/v33/trade-ins/:id/complete", "post");
  assert.match(trade, /requireStaff\(a, "approvals"\)/);
  assert.match(trade, /ne\(t\.tradeIns\.status, "done"\)/, "completing twice can't fire twice");
  assert.match(trade, /event: "trade_in_or_listing"/);
});

test("H6: a sign-up through a customer link becomes a type A referral marked signed-up-via-link, never a self-referral", () => {
  const account = readApiSrc("routes/account.ts");
  assert.match(account, /link\.kind === "customer" && b\.type === "customer" && link\.ownerBusinessId !== biz!\.id/);
  assert.match(account, /signedUpViaLink: true[\s\S]*source: "link"/);
});

test("Terms gate fails closed when a terms set has never been published", () => {
  const i = routes.indexOf("async function requireTerms");
  const fn = routes.slice(i, routes.indexOf("\n}\n", i));
  assert.match(fn, /const unpublished = sets\.find\(\(s\) => !current\[s\]\)/);
  assert.match(fn, /if \(unpublished\)[\s\S]*HTTPException\(428/);
});
