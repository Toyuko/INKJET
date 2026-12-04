import { test } from "node:test";
import assert from "node:assert/strict";
import { clientIpFromHeaders, isAdminSecretSetting, isQuoteOpenStatus } from "../src/lib/security";

test("admin secret settings: xero_tokens and token-like keys require admin", () => {
  assert.equal(isAdminSecretSetting("xero_tokens"), true);
  assert.equal(isAdminSecretSetting("xero_oauth_state"), true);
  assert.equal(isAdminSecretSetting("stripe_secrets"), true);
  assert.equal(isAdminSecretSetting("foo_tokens"), true);
  assert.equal(isAdminSecretSetting("api_secret"), true);
  assert.equal(isAdminSecretSetting("rewards"), false);
  assert.equal(isAdminSecretSetting("quote_terms"), false);
});

test("quote open statuses: only sent/viewed can accept or decline", () => {
  assert.equal(isQuoteOpenStatus("sent"), true);
  assert.equal(isQuoteOpenStatus("viewed"), true);
  assert.equal(isQuoteOpenStatus("accepted"), false);
  assert.equal(isQuoteOpenStatus("paid"), false);
  assert.equal(isQuoteOpenStatus("declined"), false);
});

test("client IP: ignores client X-Forwarded-For when trustProxy is false", () => {
  assert.equal(
    clientIpFromHeaders({
      trustProxy: false,
      headers: { "x-forwarded-for": "1.2.3.4, 5.6.7.8" },
    }),
    "local",
  );
});

test("client IP: prefers CF-Connecting-IP even when trustProxy is false", () => {
  assert.equal(
    clientIpFromHeaders({
      trustProxy: false,
      headers: { "cf-connecting-ip": "203.0.113.9", "x-forwarded-for": "1.2.3.4" },
    }),
    "203.0.113.9",
  );
});

test("client IP: with trustProxy uses X-Real-IP then final XFF hop", () => {
  assert.equal(
    clientIpFromHeaders({
      trustProxy: true,
      headers: { "x-real-ip": "10.0.0.2", "x-forwarded-for": "1.2.3.4, 10.0.0.2" },
    }),
    "10.0.0.2",
  );
  assert.equal(
    clientIpFromHeaders({
      trustProxy: true,
      headers: { "x-forwarded-for": "1.2.3.4, 10.0.0.9" },
    }),
    "10.0.0.9",
  );
});
