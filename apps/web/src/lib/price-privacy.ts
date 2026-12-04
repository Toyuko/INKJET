/**
 * Defence-in-depth for public / embed pages: reject any JSON that looks like it
 * carries money amounts. Catalogue and share APIs must never include these keys.
 * `priceDisplayMode` is a catalogue flag (not a dollar amount) and is allowed.
 */

const FORBIDDEN_KEY =
  /^(?:.*(?:rrp|unit|buy|sell|total|subtotal|gst|freight|credit|commission|amount|allowance).*cents|.*price(?:cents)?|cents)$/i;

const ALLOWED_EXCEPTION = new Set(["pricedisplaymode"]);

export function assertNoPublicPrices(value: unknown, path = "$"): void {
  if (value == null) return;
  if (Array.isArray(value)) {
    value.forEach((v, i) => assertNoPublicPrices(v, `${path}[${i}]`));
    return;
  }
  if (typeof value !== "object") return;
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    const key = k.toLowerCase();
    if (!ALLOWED_EXCEPTION.has(key) && FORBIDDEN_KEY.test(key)) {
      throw new Error(`Price privacy: public payload must not include "${k}" at ${path}`);
    }
    assertNoPublicPrices(v, `${path}.${k}`);
  }
}
