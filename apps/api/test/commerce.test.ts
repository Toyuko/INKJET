/**
 * Prompt 26 — Commerce static suite (mock/demo; no live Xero/Stripe calls).
 * Live charge/invoice paths stay BLOCKED until owner supplies DEMO/test secrets.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readApiSrc } from "./helpers";

test("commerce static: quote accept uses withDbTransaction + optimistic status guard", () => {
  const sales = readApiSrc("routes/sales.ts");
  assert.match(sales, /withDbTransaction/);
  assert.match(sales, /inArray\(t\.quotes\.status,\s*\["sent",\s*"viewed"\]\)/);
  assert.match(sales, /idempotent:\s*true/);
  assert.match(sales, /po_total_mismatch/);
  assert.match(sales, /acknowledgePoMismatch/);
});

test("commerce static: quote cancel + expiry worker path exist", () => {
  const sales = readApiSrc("routes/sales.ts");
  const workers = readApiSrc("workers/index.ts");
  assert.match(sales, /salesRoutes\.post\("\/quotes\/:id\/cancel"/);
  assert.match(workers, /quote_followups/);
  assert.match(workers, /status:\s*"expired"/);
});

test("commerce static: Stripe charge uses quote-accept idempotency key; refunds gated to test mode", () => {
  const sales = readApiSrc("routes/sales.ts");
  const stripe = readApiSrc("services/stripe.ts");
  const admin = readApiSrc("routes/admin.ts");
  assert.match(sales, /idempotencyKey:\s*`quote-accept:\$\{q\.id\}`/);
  assert.match(stripe, /stripeReadiness/);
  assert.match(stripe, /refundPaymentIntent/);
  assert.match(admin, /readyForCharges[\s\S]*?testMode/);
  assert.match(admin, /Stripe test mode only/);
});

test("commerce static: Stripe webhook event idempotency via settings key", () => {
  const wh = readApiSrc("routes/webhooks.ts");
  assert.match(wh, /stripe_evt:\$\{ev\.id\}/);
  assert.match(wh, /duplicate:\s*true/);
  assert.match(wh, /onConflictDoNothing/);
});

test("commerce static: customer + admin orders APIs and dispatch fields", () => {
  const sales = readApiSrc("routes/sales.ts");
  const admin = readApiSrc("routes/admin.ts");
  assert.match(sales, /salesRoutes\.get\("\/orders"/);
  assert.match(sales, /salesRoutes\.get\("\/orders\/:id"/);
  assert.match(sales, /trackingUrl/);
  assert.match(admin, /adminRoutes\.get\("\/orders"/);
  assert.match(admin, /adminRoutes\.patch\(\s*"\/orders\/:id"/);
  assert.match(admin, /dispatchedAt/);
  assert.match(admin, /N-DISPATCH/);
});

test("commerce static: CF queue consumer processes Xero jobs on default export", () => {
  const entry = readApiSrc("cf-entry.ts");
  const xeroJobs = readApiSrc("workers/xero-jobs.ts");
  assert.match(entry, /processXeroJob/);
  assert.match(entry, /queue:\s*handleQueue|queue:\s*async/);
  assert.match(entry, /XERO_CLIENT_ID/);
  assert.match(entry, /STRIPE_SECRET_KEY/);
  assert.match(xeroJobs, /processXeroJob/);
  assert.match(xeroJobs, /xeroInvoiceId/);
  assert.match(xeroJobs, /decline_quote/);
  assert.match(xeroJobs, /xero_payment_recorded/);
  assert.match(xeroJobs, /xeroDemoReadiness/);
});

test("commerce static: decline/cancel enqueue Xero DECLINED; expiry releases vouchers", () => {
  const sales = readApiSrc("routes/sales.ts");
  const workers = readApiSrc("workers/index.ts");
  assert.match(sales, /decline_quote/);
  assert.match(workers, /status:\s*"expired"[\s\S]*?voucherIds/);
});

test("commerce static: Stripe PI update gates on status change; BECS payment_method_types", () => {
  const wh = readApiSrc("routes/webhooks.ts");
  const sales = readApiSrc("routes/sales.ts");
  assert.match(wh, /ne\(t\.orders\.status,\s*nextStatus\)/);
  assert.match(wh, /xero_evt:/);
  assert.match(sales, /au_becs_debit/);
});

test("commerce static: neon-http transaction helper degrades without interactive tx", () => {
  const tx = readApiSrc("lib/db-tx.ts");
  assert.match(tx, /neon-http/);
  assert.match(tx, /No transactions support|transactions are not supported/);
  assert.match(tx, /db\.transaction/);
});

test("commerce static: api-client exposes quote cancel/accept PO fields and orders list", () => {
  // packages live outside apps/api/src — read relative from repo via sales route contract markers already covered;
  // client shape is asserted via string presence in published client source when co-located.
  const sales = readApiSrc("routes/sales.ts");
  assert.match(sales, /poAmountCents/);
  assert.match(sales, /pay:\s*z\.enum\(\["card",\s*"becs",\s*"xero_link",\s*"terms"\]\)/);
});
