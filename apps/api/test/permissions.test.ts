/**
 * API permission contract skeleton (Agent 09).
 * Static source checks always run. Authenticated HTTP cases skip without IJP_API_BASE_URL
 * (and usually need seeded session cookies — enable when staging harness exists).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { can } from "@ijp/shared";
import { API_BASE_URL, actorStub, apiFetch, readApiSrc } from "./helpers";

test("static: context exports requireCan / requireAdmin / requireStaff and loadActor", () => {
  const src = readApiSrc("lib/context.ts");
  for (const name of ["loadActor", "requireUser", "requireBusiness", "requireApproved", "requireCan", "requireStaff", "requireAdmin"]) {
    assert.match(src, new RegExp(`export function ${name}|export const ${name}`));
  }
});

test("static: get-my-price route requires get_my_price capability", () => {
  const sales = readApiSrc("routes/sales.ts");
  assert.match(sales, /quotes\/get-my-price[\s\S]*?requireCan\(a,\s*"get_my_price"\)/);
});

test("static: quote accept requires accept_and_pay", () => {
  const sales = readApiSrc("routes/sales.ts");
  assert.match(sales, /quotes\/:id\/accept[\s\S]*?requireCan\(a,\s*"accept_and_pay"\)/);
});

test("shared can() is the server capability source — operator cannot accept_and_pay", () => {
  assert.equal(can(actorStub("operator"), "accept_and_pay"), false);
  assert.equal(can(actorStub("owner"), "accept_and_pay"), true);
});

test("live HTTP: unauthenticated admin settings denied (expects Agent 01 requireAdmin on GET)", { skip: !API_BASE_URL }, async () => {
  const res = await apiFetch("/v1/admin/settings/rewards");
  // Once Agent 01 lands requireAdmin on GET, anonymous must be 401/403 — not 200 with secrets.
  assert.ok([401, 403].includes(res.status), `expected 401/403, got ${res.status}`);
});
