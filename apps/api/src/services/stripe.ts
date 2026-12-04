/**
 * Stripe: saved cards (SetupIntent + off-session PaymentIntent) and BECS direct debit. Plan 06.
 * The app stores only Stripe IDs, brand, last 4 and expiry — never card numbers.
 * No surcharge on eftpos, Mastercard or Visa (RBA ban from 1 October 2026).
 */
import Stripe from "stripe";
import { eq } from "drizzle-orm";
import { db, t } from "../db";
import { env } from "../env";

export const stripe = env.STRIPE_SECRET_KEY ? new Stripe(env.STRIPE_SECRET_KEY) : null;

function need(): Stripe {
  if (!stripe) throw new Error("Stripe is not configured (STRIPE_SECRET_KEY).");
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
  return { setupIntentClientSecret: si.client_secret, customerId: customer, ephemeralKey: ek.secret };
}

export async function savePaymentMethod(businessId: string, paymentMethodId: string, userId: string | null) {
  const pm = await need().paymentMethods.retrieve(paymentMethodId);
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

/** Charge a saved method when the customer accepts a quote (their consent is the Accept tap). */
export async function chargeSaved(
  businessId: string,
  paymentMethodId: string,
  amountCents: number,
  description: string,
  metadata: Record<string, string>,
  opts?: { idempotencyKey?: string },
) {
  const customer = await ensureStripeCustomer(businessId);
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
    },
    opts?.idempotencyKey ? { idempotencyKey: opts.idempotencyKey } : undefined,
  );
}

export function verifyStripeWebhook(raw: string, sig: string | undefined) {
  return need().webhooks.constructEvent(raw, sig ?? "", env.STRIPE_WEBHOOK_SECRET);
}
