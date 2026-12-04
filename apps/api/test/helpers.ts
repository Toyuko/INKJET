/**
 * Test-only helpers for permission / price-privacy / security-pack suites (Agent 09).
 * Does not change product business logic.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_SETTINGS, type Actor, type Role } from "@ijp/shared";

const here = dirname(fileURLToPath(import.meta.url));
export const API_SRC = join(here, "..", "src");

/** Set IJP_API_BASE_URL (e.g. http://127.0.0.1:8787) to enable live HTTP cases. */
export const API_BASE_URL = process.env.IJP_API_BASE_URL?.replace(/\/$/, "") ?? "";

/**
 * Agent 01 Phase 2 security batch is merged on the coordination branch.
 * Default ON; set IJP_AGENT01_SECURITY_BATCH=0 only to re-document the pre-fix defect shape.
 */
export const AGENT01_SECURITY_BATCH = process.env.IJP_AGENT01_SECURITY_BATCH !== "0";

export function readApiSrc(relativePath: string): string {
  return readFileSync(join(API_SRC, relativePath), "utf8");
}

export function actorStub(role: Role, overrides: Partial<Actor> = {}): Actor {
  return {
    role,
    approved: role !== "public" && role !== "awaiting_approval",
    businessId: role === "public" || role === "staff" || role === "admin" ? null : "00000000-0000-4000-8000-000000000001",
    settings: { ...DEFAULT_SETTINGS[role] },
    ...overrides,
  };
}

/** Keys / patterns that must never appear on public catalogue / share / embed payloads. */
export const PRICE_LEAK_KEYS = [
  "rrpCents",
  "yourCents",
  "buyCents",
  "unitCents",
  "subtotalCents",
  "gstCents",
  "totalCents",
  "commissionCents",
  "distributorBuyCents",
  "priceList",
  "contractPrice",
] as const;

export function collectPriceLeakPaths(value: unknown, path = "$"): string[] {
  const hits: string[] = [];
  if (value == null || typeof value !== "object") return hits;
  if (Array.isArray(value)) {
    value.forEach((item, i) => hits.push(...collectPriceLeakPaths(item, `${path}[${i}]`)));
    return hits;
  }
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    const next = `${path}.${key}`;
    if ((PRICE_LEAK_KEYS as readonly string[]).includes(key)) hits.push(next);
    hits.push(...collectPriceLeakPaths(child, next));
  }
  return hits;
}

export async function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  if (!API_BASE_URL) throw new Error("IJP_API_BASE_URL is not set");
  return fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      accept: "application/json",
      ...(init?.headers ?? {}),
    },
  });
}
