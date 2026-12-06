/**
 * Prompts 27–29 static guards. Hardware, Xero, Stripe, ABS boundaries and desktop MSVC stay BLOCKED.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { readApiSrc } from "./helpers";

const repo = join(dirname(fileURLToPath(import.meta.url)), "../../..");

test("printer: cloud authorize does not send protocol start/stop", () => {
  const consoleRoute = readApiSrc("routes/console.ts");
  assert.match(consoleRoute, /Nothing in the cloud can start or stop/);
  assert.match(consoleRoute, /authorize/);
  assert.doesNotMatch(consoleRoute, /192\.168\.83\.1/);
  assert.doesNotMatch(consoleRoute, /fetch\(/);
});

test("printer: documents queue processes warranty certificates", () => {
  const entry = readApiSrc("cf-entry.ts");
  const docs = readApiSrc("workers/document-jobs.ts");
  assert.match(entry, /processDocumentJob/);
  assert.match(docs, /warranty_certificate/);
  assert.match(docs, /certificateKey/);
});

test("software: nexlink decision is server-side", () => {
  const software = readApiSrc("routes/software.ts");
  assert.match(software, /nexLinkFor/);
  assert.match(software, /xonnect/);
});

test("agent v3.1 routes enforce do-not-quote, pin cap, payout floor, withheld rewards", () => {
  const routes = readApiSrc("routes/agent-v31.ts");
  assert.match(routes, /do not quote/);
  assert.match(routes, /MAX_ACTIVE_PINS/);
  assert.match(routes, /MIN_PAYOUT_CENTS/);
  assert.match(routes, /moneySent: false/);
  assert.match(routes, /withheld/);
  assert.match(routes, /boundaries: null/);
});

test("agent v3.1 pins omit customer identity columns", () => {
  const src = readFileSync(join(repo, "packages/db/src/schema/agent-v31.ts"), "utf8");
  const pins = src.slice(src.indexOf("export const enquiryPins"), src.indexOf("export const agentAdCampaigns"));
  assert.doesNotMatch(pins, /email|phone|street|contactName/i);
  assert.match(pins, /postcode/);
});

test("agent earnings response must not expose baseCents (customer sell price)", () => {
  const routes = readApiSrc("routes/agent-v31.ts");
  assert.match(routes, /Never expose baseCents/);
  const earningsFn = routes.slice(routes.indexOf('"/agents/earnings"'), routes.indexOf('"/agents/payouts"'));
  assert.match(earningsFn, /amountCents/);
  assert.doesNotMatch(earningsFn, /baseCents:\s*e\.baseCents|baseCents:\s*raw/);
  assert.match(earningsFn, /rawEntries\.map/);
});

test("agent campaigns list is available to the owning agent", () => {
  const routes = readApiSrc("routes/agent-v31.ts");
  assert.match(routes, /"\/agents\/campaigns"/);
});
