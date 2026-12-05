/** INKJETPRINT brand, contacts and fixed wording. Ground rules from plan section 02. */

export const BRAND = {
  name: "INKJETPRINT",
  legalName: "INKJETPRINT Pty Ltd",
  abn: "70 604 909 711",
  tagline: "More Than Ink.",
  address: "Factory 7, 27 Mars Road, Lane Cove West NSW 2066",
  website: "https://inkjetprint.com.au",
  /** Customer web app / sign-up (Vercel staging until production domain is attached). */
  appUrl: "https://inkjetprint.vercel.app",
  signUpUrl: "https://inkjetprint.vercel.app/register",
  colours: {
    green: "#78BE20",
    greenDark: "#4E8F12",
    greenTint: "#EEF6E4",
    black: "#141414",
    ink: "#161616",
    grey: "#666666",
    line: "#E2E2E2",
    soft: "#F4F4F4",
    white: "#FFFFFF",
    alarm: "#D64545",
    amber: "#E8A317",
  },
} as const;

export const CONTACT = {
  supportPhone: "0402 028 140",
  supportPhoneIntl: "+61402028140",
  whatsapp: "https://wa.me/61402028140",
  salesEmail: "sales@inkjetprint.com.au",
  robinEmail: "robin@inkjetprint.com.au",
  googleReviewUrl: "https://g.page/r/CTR1gePxJphgEAE/review",
  cartridgeReturnsAttn: "Attn: INKJETPRINT – Cartridge Returns",
} as const;

/** Fixed customer-facing wording. Never state a warranty period for cartridges. */
export const WORDING = {
  printerWarranty: "7-year warranty on ANSER SPH and NexGen printers (X1, X1 Lite, A1) supplied by INKJETPRINT. INKJETPRINT warranty and replacement terms apply.",
  printerWarrantyExtension: "Older ANSER printer out of warranty? If it's fully working, register it in the app and we'll add 12 months' warranty from the day we approve it. Once per printer.",
  cartridgeWarranty:
    "Cartridges that are mishandled, damaged, dropped or dried out (left unclipped) are out of warranty immediately.",
  cartridgeCare:
    "Refit the protective clip whenever a cartridge is out of the printer. Never clean the nozzle face with alcohol — use ANSER wiper cloths only.",
  pricesExGst: "Prices ex GST. GST shown at checkout.",
  noConsumableDiscounts: "No discounts apply to ink or cartridges, except a video reward ink voucher.",
  firmwareCaution: "Call us on 0402 028 140 before updating if you're not sure.",
  commissionDisclosure:
    "This quote was referred by an INKJETPRINT agent, who may receive a commission from INKJETPRINT.",
  rewardedVideoDisclosure: "This customer received a discount for sharing this video.",
} as const;

/** Spam Act 2003 consent line for mailing-list sign-ups (decision 54). Never pre-tick. */
export const MAILING_CONSENT =
  "Yes, email me INKJETPRINT news, special offers and product updates. I can unsubscribe at any time.";

/** Words that must never appear next to a cartridge in customer copy (checked in tests and admin). */
export const FORBIDDEN_CARTRIDGE_PHRASES = [/\b\d+[- ]?(year|month|day)s?\b.{0,20}warrant/i, /warrant.{0,20}\b\d+[- ]?(year|month|day)s?\b/i];

export function cartridgeCopyIsSafe(text: string): boolean {
  return !FORBIDDEN_CARTRIDGE_PHRASES.some((re) => re.test(text));
}
