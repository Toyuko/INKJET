# Warranty registration and growth features (v3 decisions 50–56)

## Warranty registration (decision 50)

**Every registration needs:** the serial number typed in **and** a photo of the serial label. A QR tag scan finds the printer record but doesn't replace either. The typed serial is checked against the QR record (spaces and dashes ignored).

| Printer | Warranty |
|---|---|
| ANSER SPH and NexGen (X1, X1 Lite, A1) supplied by INKJETPRINT | **7 years** from the invoice date (or install date if we have no invoice date) |
| U2 PRO-S / U2 series, still in warranty | Standard years from admin (seeded at **5** per Distributor Program Terms — decision 10, Robin to confirm) |
| Any older ANSER printer **already out of warranty**, registered in the app, **fully working** | **12 months from the day INKJETPRINT approves it**, once per printer |
| IJP-MTI machines | Per model in admin; never the 12-month extension |
| Cartridges and ink | Never a period. Only: mishandled, damaged, dropped or dried-out (unclipped) cartridges are out of warranty immediately |

How it works:
1. While the customer types, the app calls `POST /v1/printers/warranty-preview` and shows what they'll get.
2. If it's the 12-month extension, the app asks for a **test print photo** (proof it's fully working). The API refuses without it (`code: needs_test_print`).
3. Standard warranty matched to our records (QR tag or invoice number) is approved automatically. **The extension and anything unclear always go to staff** (Admin → Approvals → Printer registrations), who check the serial photo and test print, then approve standard, approve +12 months, or decline with a reason.
4. Approval sets `equipment.warranty_ends_on`, marks `app_extension_given_at` (so it can't be given twice — checked by serial across all businesses), creates the certificate PDF, and notifies the owner (N015 or N047; decline N048).
5. 90 days before an extension ends, the owner gets N050 ("ask us about a trade-in on a new SPH") and the printer appears in Admin → Installed base → Extensions ending.

Certificate wording for the extension: covers faults that start after approval — not faults already there, damage, misuse or wear parts. Nothing in the certificate limits Australian Consumer Law rights.

**Admin → Installed base** shows every ANSER printer we know about by model: registered, in warranty, out of warranty, on extension, unclaimed, average age, firmware versions seen. This is the "old printers in service" data the extension is designed to collect.

## Push notifications (decision 53)

- iPhone/Android: Expo push. Order, quote, warranty, support and printer alarms always come through; offers only for people who said yes to marketing.
- Desktop: the app checks the inbox every 5 minutes and shows Windows/macOS notifications.
- Admin → Campaigns: staff draft, admins send. Segments: everyone, customers, SPH/NexGen owners, U2 owners, owners with a printer out of warranty, agents. Capped per customer per week (Rewards & limits).

## Mailing list (decision 54)

- Toggle in the app (Account → Offers and updates) and the desktop app (Account). Signed-in users with a verified email are confirmed straight away.
- Website and agent showcase sign-ups are **double opt-in** (confirm link by email). Consent box is never pre-ticked.
- Consent wording and time stored with each sign-up. Every marketing email names INKJETPRINT, ABN, address and has a one-tap unsubscribe (Spam Act 2003).
- Campaign emails go **only** to confirmed, not-unsubscribed addresses. Admin → Mailing list shows counts and exports CSV (admin only, audit logged) if Robin wants to use Mailchimp or similar later.

## Agent website kit (decision 55)

- Agent portal → Website kit gives the agent an `<iframe>` line for their website and a plain link. It shows `/embed/<agent code>`: ANSER printers and IJP-MTI machines with photos, descriptions and warranty wording — **no prices** — plus an enquiry form.
- Enquiries become **leads for that agent** (`source: agent_site`), same acceptance and 90-day lead protection as leads logged in the app. Staff get a push, the agent gets N049.
- Honeypot field + rate limit (5 per IP per hour). Add Cloudflare Turnstile before launch if spam shows up.
- Website-ready product pack (photos, short descriptions, unbranded brochures) lives in the downloads library under "Agent website kit" with audience `agents`.

## Getting people to install, share and review (decision 56)

- **Reasons to install:** warranty registration (7 years / 12 extra months), Printer Console, two-tap reorder, app-only deals, video reward and cartridge loyalty, referral credit.
- **Share:** Account → "Share the INKJETPRINT app" and "Refer a business" (referral link; $200 credit when they pay their first printer or machine invoice, never on ink).
- **Google reviews:** "Rate us on Google" button in Account and Support, and a card after positive moments (approved video, solved ticket, 30 days after install). **No reward, no "5-star" wording, no screening** — Google policy and the ACCC. Link: https://g.page/r/CTR1gePxJphgEAE/review
- **Outside the app (for Robin):** "Get the app" line and QR on Xero quote/invoice emails and PDFs, QR stickers on every printer, a card in every cartridge box ("Register your printer — older U2? 12 months extra warranty"), email signatures, smart app banner on inkjetprint.com.au.
