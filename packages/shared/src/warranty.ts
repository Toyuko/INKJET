/**
 * Printer warranty on registration (v3 decision 50).
 *  - ANSER SPH and all NexGen printers (X1, X1 Lite, A1) supplied by INKJETPRINT: 7 years.
 *  - Any ANSER printer that is already out of warranty (e.g. an older U2 PRO-S or U2 Smart) and is registered in the
 *    INKJETPRINT app: 12 months' extra warranty from the day INKJETPRINT approves the registration. Once per printer.
 *  - Cartridges and ink: never a warranty period (see WORDING.cartridgeWarranty).
 * The serial number is typed in AND a photo of the serial label is uploaded, every time.
 */

export const WARRANTY = {
  nexgenYears: 7,
  appExtensionMonths: 12,
  /** Families on the ANSER NexGen platform (NexGen Communication Protocol). */
  nexgenFamilies: ["SPH", "X1", "X1_LITE", "A1"] as readonly string[],
  /** Older ANSER printers that can get the app extension once out of warranty. */
  legacyFamilies: ["U2_PROS", "U2_SMART", "U2"] as readonly string[],
} as const;

export type WarrantyFamily = "nexgen" | "legacy" | "other";

export function warrantyFamily(modelFamily: string | null | undefined, modelName?: string | null): WarrantyFamily {
  const f = (modelFamily ?? "").toUpperCase();
  if (WARRANTY.nexgenFamilies.includes(f)) return "nexgen";
  if (WARRANTY.legacyFamilies.includes(f)) return "legacy";
  const n = (modelName ?? "").toUpperCase();
  if (/\bSPH\b|SMART PRINTHEAD|\bX1\b|\bA1\b/.test(n)) return "nexgen";
  if (/\bU2\b/.test(n)) return "legacy";
  return "other";
}

export interface WarrantyInput {
  family: WarrantyFamily;
  /** Standard warranty for the model from the catalogue (NexGen is always 7). Null = not set yet (e.g. U2). */
  standardYears: number | null | undefined;
  /** Invoice / purchase date if we have it, otherwise the install date the customer entered. */
  startDate: Date | null | undefined;
  /** The day the extension would start — the approval date (or today, for a preview). */
  asOf: Date;
  /** True if this printer (by serial) has already had the 12-month app extension. */
  extensionAlreadyGiven: boolean;
}

export type WarrantyOutcome =
  | { kind: "standard"; years: number; months: 0; startDate: Date; endDate: Date; label: string }
  | { kind: "app_extension"; years: 0; months: number; startDate: Date; endDate: Date; standardEndedOn: Date | null; label: string; needsTestPrint: true }
  | { kind: "expired"; standardEndedOn: Date | null; label: string }
  | { kind: "needs_review"; reason: string; label: string };

const addMonths = (d: Date, m: number) => {
  const x = new Date(d);
  const day = x.getDate();
  x.setMonth(x.getMonth() + m);
  if (x.getDate() < day) x.setDate(0); // 31 Jan + 1 month → 28/29 Feb, not 3 Mar
  return x;
};
const fmt = (d: Date) => d.toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" });

export function warrantyFor(i: WarrantyInput): WarrantyOutcome {
  const years = i.family === "nexgen" ? WARRANTY.nexgenYears : i.standardYears ?? null;
  const isAnser = i.family === "nexgen" || i.family === "legacy";

  if (years && i.startDate) {
    const end = addMonths(i.startDate, years * 12);
    if (end > i.asOf) {
      return { kind: "standard", years, months: 0, startDate: i.startDate, endDate: end, label: `${years}-year warranty to ${fmt(end)}` };
    }
    return extensionOrExpired(i, end, isAnser);
  }

  // Standard years not set for this model, or no purchase/install date: staff check it and choose.
  return { kind: "needs_review", reason: years ? "No purchase or install date." : "No standard warranty set for this model.", label: "We'll check this printer and confirm its warranty." };
}

function extensionOrExpired(i: WarrantyInput, standardEndedOn: Date | null, isAnser: boolean): WarrantyOutcome {
  if (!isAnser) return { kind: "needs_review", reason: "Out of warranty and not an ANSER printer.", label: "We'll check this printer and confirm its warranty." };
  if (i.extensionAlreadyGiven) {
    return { kind: "expired", standardEndedOn, label: "Out of warranty. The 12-month app extension has already been used for this printer." };
  }
  const end = addMonths(i.asOf, WARRANTY.appExtensionMonths);
  return {
    kind: "app_extension",
    years: 0,
    months: WARRANTY.appExtensionMonths,
    startDate: i.asOf,
    endDate: end,
    standardEndedOn,
    needsTestPrint: true,
    label: `Out of warranty${standardEndedOn ? ` since ${fmt(standardEndedOn)}` : ""}. If it's fully working, registering adds 12 months' warranty from the day we approve it.`,
  };
}

/** Customer-facing wording for the extension. Keep it short; terms are on the certificate. */
export const APP_EXTENSION_WORDING = {
  offer: "Older ANSER printer out of warranty? Register it in the INKJETPRINT app and we'll add 12 months' warranty from the day we approve it. Once per printer.",
  terms: "The 12-month registration extension is for printers that are fully working when we approve it. It covers faults that start after that day — not faults that were already there, damage, misuse or wear parts. One extension per printer.",
  needsTestPrint: "Print a test message and take a photo of it, so we can see the printer is fully working today.",
} as const;
