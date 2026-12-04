/**
 * Price-privacy helpers for commerce + Agent 09 leak tests (v3.1 §04.1 / §20).
 * Public/catalogue/share/embed payloads must never carry these money fields.
 * Numbers only leave the server via POST /v1/prices (and authorised quote/admin paths).
 */

/** Field names that indicate a monetary amount leaked into a response. */
export const PRICE_LEAK_KEYS = [
  "rrpCents",
  "yourCents",
  "buyCents",
  "unitCents",
  "amountCents",
  "subtotalCents",
  "gstCents",
  "totalCents",
  "freightCents",
  "offerCents",
  "allowanceCents",
  "distributorBuyCents",
  "cardLimitCents",
  "payLimitCents",
  "commissionCents",
  "baseCents",
  "rateCents",
  "creditCents",
  "referralCreditCents",
] as const;

export type PriceLeakKey = (typeof PRICE_LEAK_KEYS)[number];

const LEAK_SET = new Set<string>(PRICE_LEAK_KEYS);

/** Loose string patterns that often carry money in public HTML/JSON. */
export const PRICE_LEAK_STRING_PATTERNS: RegExp[] = [
  /\$\s?\d/,
  /\bex\s*GST\b/i,
  /\binc(?:l)?\.?\s*GST\b/i,
  /\bAUD\s*\d/i,
];

export interface PriceLeakHit {
  path: string;
  key: string;
  value: unknown;
}

/**
 * Walk a JSON-like value and collect money-field leaks.
 * Use from Agent 09 suites against public catalogue, share, embed, and push payloads.
 */
export function findPriceLeaks(value: unknown, path = "$"): PriceLeakHit[] {
  const hits: PriceLeakHit[] = [];
  walk(value, path, hits);
  return hits;
}

function walk(value: unknown, path: string, hits: PriceLeakHit[]): void {
  if (value == null) return;
  if (Array.isArray(value)) {
    value.forEach((item, i) => walk(item, `${path}[${i}]`, hits));
    return;
  }
  if (typeof value !== "object") return;
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    const childPath = `${path}.${key}`;
    if (LEAK_SET.has(key) && child != null) {
      hits.push({ path: childPath, key, value: child });
    }
    walk(child, childPath, hits);
  }
}

/** Throws if any money field is present — for Agent 09 public-endpoint assertions. */
export function assertNoPriceLeak(value: unknown, label = "payload"): void {
  const hits = findPriceLeaks(value);
  if (hits.length) {
    const sample = hits
      .slice(0, 5)
      .map((h) => h.path)
      .join(", ");
    throw new Error(`Price leak in ${label}: ${sample}${hits.length > 5 ? ` (+${hits.length - 5} more)` : ""}`);
  }
}

/** True when a PriceView (or similar) contains numeric money the viewer was shown. */
export function priceViewExposesMoney(view: { kind: string } | null | undefined): boolean {
  if (!view) return false;
  return ["rrp", "rrp_and_yours", "rrp_and_commission", "rrp_and_buy"].includes(view.kind);
}

/**
 * Strip known money keys from a shallow/deep clone for unprivileged quote summaries.
 * Keeps structure; sets money fields to null when present.
 */
export function redactMoneyFields<T>(value: T): T {
  return redact(value) as T;
}

function redact(value: unknown): unknown {
  if (value == null) return value;
  if (Array.isArray(value)) return value.map(redact);
  if (typeof value !== "object") return value;
  const out: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (LEAK_SET.has(key)) out[key] = null;
    else out[key] = redact(child);
  }
  return out;
}
