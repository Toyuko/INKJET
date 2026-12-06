# Mobile client demo — audit

**App:** `apps/mobile` (Expo SDK 58, React Native 0.88, Expo Router)  
**Spec:** INKJETPRINT App Plan v3.1 (4 December 2026)  
**Audit date:** 6 December 2026  
**Branch:** `cursor/mobile-client-demo-ready`

Status legend:

1. Complete and tested  
2. Implemented but not tested  
3. Partially implemented  
4. Missing  
5. Blocked by external dependency  

## Foundation

| Area | Status | Notes |
|------|--------|-------|
| Expo / app.config | 3 | Scheme, permissions, splash OK; `eas.projectId` placeholder |
| EAS profiles | 2 / 5 | Dev/preview → staging Worker; submit Apple IDs placeholders |
| API client + Better Auth | 2 | SecureStore session; `x-business-id`; staging URL in eas.json |
| Theme / UI kit | 2 | Industrial black/white/green; Banner/Skeleton/Toast added |
| Automated tests | 3 | Mobile contract tests added; no RN E2E harness |
| TypeScript | 2 | `pnpm --filter @ijp/mobile typecheck` |

## Customer five tabs (v3.1)

| Tab | Status | Notes |
|-----|--------|-------|
| Home | 2 | Logo, quick actions, printers/quotes, care guide, videos, contact |
| Shop | 2 | Categories, search, no public prices |
| My Printers | 2 | List, register, QR; Console needs custom native build |
| Support | 2 | Care guide, error lookup, tickets, downloads, software |
| Account | 2 | Profile, permissions, pending approval, mailing, sign-out |

## Feature matrix

| Feature | Status | Evidence |
|---------|--------|----------|
| Sign in / sign up / verify / reset | 2 | `(auth)/*`, `reset.tsx` |
| Business ABN onboarding | 2 / 5 | Soft-fails if ABR missing |
| Account pending approval UX | 2 | Home + Account banners |
| Catalogue categories / products | 2 | Same `/v1/catalogue/*` as website |
| Product detail + actions | 2 | Quote, trial, sample, trade-in CTAs |
| Price security (no client prices) | 2 | Cart IDs only; `POST /v1/prices`; API suite |
| Quote cart persistence | 2 | AsyncStorage `ijp.quote-cart.v1` |
| Quote submit + status | 2 | `/quote/request`, `/quotes` |
| Accept quote / Stripe pay | 5 | Needs publishable key + approved account |
| Printer register + warranty preview | 2 | Serial + photos; server decides warranty |
| Printer Console (LAN/SoftAP) | 5 | Needs dev client + network entitlements |
| QR scan / deep link `/q/` | 2 / 3 | Camera UI present; App Links declared |
| Care Guide offline | 2 | Local content + ack API |
| Error code lookup offline | 2 | `@ijp/shared` U2/SPH |
| Support tickets | 2 | Create/list/detail when API + uploads OK |
| Downloads signed URLs | 2 | Audience filtering server-side |
| Watch / YouTube | 2 | From `api.watch()` |
| Inbox / push | 3 / 5 | Inbox UI; push blocked without EAS project |
| Team invites / members | 2 | Owner screens present |
| Agent Stage 1A | 2 | Apply, leads, link, kit, commission view |
| Agent Stage 1B | 3 | Honest “Coming soon” |
| iOS Universal Links | 3 / 5 | Associated domain declared; AASA not verified |
| Android App Links | 3 / 5 | Paths expanded; assetlinks not verified |
| Offline document cache | 4 | Not built beyond Care Guide / error codes |

## Price security findings

- Catalogue responses must not contain money fields (enforced API-side; live tests in `apps/api/test/price-privacy.test.ts`).
- Mobile cart stores `{ productId, name, qty }` only.
- UI prices only via server `PriceView`.
- Copy for denied viewers: “Sign in to request your account pricing.” / “Request pricing from your manager.”
- Mobile contract tests: `apps/mobile/test/price-security-contract.test.ts`.

## What already worked well before this branch

- Correct five-tab IA  
- Thin typed `@ijp/api-client` usage  
- Auth funnel (verify → business → approval)  
- Industrial UI with large tap targets  
- Printer registration policy aligned with warranty rules  

## Gaps closed on this branch

- Cart volatility (now persisted)  
- Home missing printers/quotes/contact/logo density  
- Weak empty states (support tickets, printers)  
- Incomplete Android HTTPS deep-link path declarations  
- Missing mobile price-security contract tests  
- Sparse demo documentation  

## Remaining before “Complete and tested”

1. Device dry-run of journeys A–E on staging  
2. Set `EAS_PROJECT_ID` and run a preview build  
3. Confirm AASA + Digital Asset Links for `app.inkjetprint.com.au`  
4. Stripe test publishable key for accept-quote demo (optional)  
5. Confirm ABR + R2 + Xero staging credentials with owner  
