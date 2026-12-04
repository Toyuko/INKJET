/**
 * Error code lookup — plan 10.1. U2 codes are typed as shown on the printer (e.g. 0x40B2);
 * patterns use * for any hex character (0x**B2). Exact matches win, then the most specific pattern.
 */
import { ERROR_CODES, type ErrorCodeEntry } from "./errorCodesData";

export { ERROR_CODES, type ErrorCodeEntry };

export function normaliseU2Code(input: string): string | null {
  const hex = input.trim().toUpperCase().replace(/^0X/, "").replace(/[^0-9A-F]/g, "");
  if (hex.length === 0 || hex.length > 4) return null;
  return `0x${hex.padStart(4, "0")}`;
}

function patternMatches(pattern: string, code: string): boolean {
  const p = pattern.toUpperCase().replace(/^0X/, "");
  const c = code.toUpperCase().replace(/^0X/, "");
  if (p.length !== c.length) return false;
  for (let i = 0; i < p.length; i++) if (p[i] !== "*" && p[i] !== c[i]) return false;
  return true;
}

export function lookupU2Code(input: string): ErrorCodeEntry | null {
  const code = normaliseU2Code(input);
  if (!code) return null;
  const u2 = ERROR_CODES.filter((e) => e.printer === "U2");
  const exact = u2.find((e) => e.match === "exact" && e.code.toUpperCase() === code.toUpperCase());
  if (exact) return exact;
  const hits = u2
    .filter((e) => e.match === "pattern" && patternMatches(e.code, code))
    .sort((a, b) => (a.code.match(/\*/g)?.length ?? 0) - (b.code.match(/\*/g)?.length ?? 0));
  return hits[0] ?? null;
}

export function sphLights(): ErrorCodeEntry[] {
  return ERROR_CODES.filter((e) => e.printer === "SPH");
}
