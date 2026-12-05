/**
 * Stripe: saved cards (SetupIntent + off-session PaymentIntent) and BECS direct debit. Plan 06.
 * The app stores only Stripe IDs, brand, last 4 and expiry — never card numbers / PAN / CVC.
 * Use Stripe **test mode** (`sk_test_…`) until Stage 1B sign-off. No surcharge on eftpos,
 * Mastercard or Visa (RBA ban from 1 October 2026).
 */
import Stripe from "stripe";
import { eq } from "drizzle-orm";
import { db, t } from "../db";
import { env } from "../env";

export const stripe = env.STRIPE_SECRET_KEY ? new Stripe(env.STRIPE_SECRET_KEY) : null;

export function stripeConfigured(): boolean {
  return Boolean(env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET);
}

/** Test-mode keys start with sk_test_ / pk_test_. Empty config also counts as non-live. */
export function isStripeTestMode(): boolean {
  const key = env.STRIPE_SECRET_KEY;
  if (!key) return true;
  return key.startsWith("sk_test_");
}

export function stripeReadiness(): { configured: boolean; testMode: boolean; readyForCharges: boolean; blockers: string[] } {
  const blockers: string[] = [];
  if (!env.STRIPE_SECRET_KEY) blockers.push("STRIPE_SECRET_KEY empty");
  if (!env.STRIPE_WEBHOOK_SECRET) blockers.push("STRIPE_WEBHOOK_SECRET empty");
  if (env.STRIPE_SECRET_KEY && !isStripeTestMode() && env.APP_ENV !== "production") {
    blockers.push("Live Stripe key in non-production APP_ENV — use sk_test_ until 1B sign-off");
  }
  return {
    configured: Boolean(env.STRIPE_SECRET_KEY),
    testMode: isStripeTestMode(),
    readyForCharges: blockers.length === 0,
    blockers,
  };
}

function need(): Stripe {
  if (!stripe) throw new Error("Stripe is not configured (STRIPE_SECRET_KEY). Use a sk_test_ key for local/demo.");
  return stripe;
}

export async function ensureStripeCustomer(businessId: string): Promise<string> {
  const [b] = await db.select().from(t.businesses).where(eq(t.businesses.id, businessId));
  if (!b) throw new Error("Business not found");
  if (b.stripeCustomerId) return b.stripeCustomerId;
  const c = await need().customers.create({ name: b.name, metadata: { businessId, abn: b.abn ?? "" } });
  await db.update(t.businesses).set({ stripeCustomerId: c.id }).where(eq(t.businesses.id, businessId));
  return c.id;
}

/** Mobile uses the native PaymentSheet in setup mode; web uses Stripe Elements. */
export async function createSetupIntent(businessId: string, kind: "card" | "au_becs_debit") {
  const customer = await ensureStripeCustomer(businessId);
  const si = await need().setupIntents.create({ customer, payment_method_types: [kind], usage: "off_session", metadata: { businessId } });
  // Must match the API version of @stripe/stripe-react-native in the mobile app (Toy to confirm on install).
  const ek = await need().ephemeralKeys.create({ customer }, { apiVersion: process.env.STRIPE_EPHEMERAL_API_VERSION ?? "2025-10-29.clover" });
  return { setupIntentClientSecret: si.client_secret, customerId: customer, ephemeralKey: ek.secret, testMode: isStripeTestMode() };
}

/**
 * Persist display metadata only. Never accept or store raw card numbers, CVC, or full BECS account numbers.
 * Stripe PaymentMethod IDs (pm_…) are the sole secret reference.
 */
export async function savePaymentMethod(businessId: string, paymentMethodId: string, userId: string | null) {
  if (!paymentMethodId.startsWith("pm_")) throw new Error("Only Stripe PaymentMethod IDs (pm_…) may be saved.");
  const pm = await need().paymentMethods.retrieve(paymentMethodId);
  // Defence in depth: Stripe objects can include expanded number fields in some API shapes — never write them.
  await db
    .insert(t.paymentMethods)
    .values({
      businessId,
      stripePaymentMethodId: pm.id,
      type: pm.type,
      brand: pm.card?.brand ?? (pm.au_becs_debit ? "BECS" : null),
      last4: pm.card?.last4 ?? pm.au_becs_debit?.last4 ?? null,
      expMonth: pm.card?.exp_month ?? null,
      expYear: pm.card?.exp_year ?? null,
      addedByUserId: userId ?? undefined,
    })
    .onConflictDoNothing();
}

export interface ChargeSavedOpts {
  /** Agent 01 accept path should pass `quote-accept:${quoteId}` (or similar) for Stripe idempotency. */
  idempotencyKey?: string;
  /** When charging a saved AU BECS debit method. */
  paymentMethodTypes?: ("card" | "au_becs_debit")[];
}

/** Charge a saved method when the customer accepts a quote (their consent is the Accept tap). */
export async function chargeSaved(
  businessId: string,
  paymentMethodId: string,
  amountCents: number,
  description: string,
  metadata: Record<string, string>,
  opts?: ChargeSavedOpts,
) {
  const customer = await ensureStripeCustomer(businessId);
  const requestOpts = opts?.idempotencyKey ? { idempotencyKey: opts.idempotencyKey } : undefined;
  const types = opts?.paymentMethodTypes;
  return need().paymentIntents.create(
    {
      amount: amountCents,
      currency: "aud",
      customer,
      payment_method: paymentMethodId,
      off_session: true,
      confirm: true,
      description,
      metadata,
      ...(types?.length ? { payment_method_types: types } : {}),
    },
    requestOpts,
  );
}

export function verifyStripeWebhook(raw: string, sig: string | undefined) {
  return need().webhooks.constructEvent(raw, sig ?? "", env.STRIPE_WEBHOOK_SECRET);
}

/** Refund a PaymentIntent (test mode). Never logs PAN/CVC — only PI id and amount. */
export async function refundPaymentIntent(paymentIntentId: string, amountCents?: number, reason?: "duplicate" | "fraudulent" | "requested_by_customer") {
  if (!paymentIntentId.startsWith("pi_")) throw new Error("Only Stripe PaymentIntent IDs (pi_…) may be refunded.");
  return need().refunds.create({
    payment_intent: paymentIntentId,
    ...(amountCents != null ? { amount: amountCents } : {}),
    ...(reason ? { reason } : {}),
  });
}
