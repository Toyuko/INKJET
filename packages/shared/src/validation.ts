/** Small validators used by sign-up, agent onboarding and admin forms. */

/** ABN checksum (Australian Business Register algorithm). */
export function isValidAbn(input: string): boolean {
  const d = input.replace(/\s/g, "");
  if (!/^\d{11}$/.test(d)) return false;
  const weights = [10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19];
  const digits = d.split("").map(Number);
  digits[0] = digits[0]! - 1;
  const sum = digits.reduce((s, n, i) => s + n * weights[i]!, 0);
  return sum % 89 === 0;
}

export function formatAbn(input: string): string {
  const d = input.replace(/\D/g, "");
  return d.length === 11 ? `${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5, 8)} ${d.slice(8)}` : input;
}

export function isValidAuPostcode(p: string): boolean {
  return /^\d{4}$/.test(p.trim());
}

export function normaliseAuMobile(input: string): string | null {
  const d = input.replace(/[^\d+]/g, "");
  if (/^04\d{8}$/.test(d)) return `+61${d.slice(1)}`;
  if (/^\+614\d{8}$/.test(d)) return d;
  if (/^614\d{8}$/.test(d)) return `+${d}`;
  return null;
}

export function emailDomain(email: string): string {
  return email.split("@")[1]?.toLowerCase().trim() ?? "";
}

/** Free-mail domains don't count as a business match for lead protection. */
export const FREE_MAIL = new Set(["gmail.com", "hotmail.com", "outlook.com", "live.com", "yahoo.com", "yahoo.com.au", "icloud.com", "bigpond.com", "bigpond.net.au", "optusnet.com.au"]);
