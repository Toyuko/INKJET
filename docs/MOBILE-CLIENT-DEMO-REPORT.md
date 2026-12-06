# Mobile client demo — final report

**Product:** INKJETPRINT mobile (`apps/mobile`)  
**Branch:** `cursor/mobile-client-demo-ready`  
**Website reference:** https://inkjetprint.vercel.app/  
**Date:** 6 December 2026  

## Verdict

# READY WITH DOCUMENTED LIMITATIONS

The customer application has a complete five-tab IA, live catalogue wiring, auth funnel, persisted quote cart, printer registration UI, support resources, and account management against the shared staging API. It is suitable for a guided client demonstration once an approved staging account and a preview build (or local development client) are available.

It is **not** a claim that Stage 1A/1B are fully complete, nor that store distribution or every native integration is production-ready.

## Acceptance criteria

| # | Criterion | Status |
|---|-----------|--------|
| 1 | App opens reliably | Ready in code; confirm on device build |
| 2 | Branding and navigation polished | Met (logo, industrial theme, five tabs) |
| 3 | All five customer tabs work | Met in code |
| 4 | Catalogue from staging API | Met when `EXPO_PUBLIC_API_URL` points at staging |
| 5 | Product details work | Met |
| 6 | Cart works and persists | Met (AsyncStorage) |
| 7 | Quote requests submit and can be viewed | Met against quote API |
| 8 | Authentication against staging | Met (Better Auth Expo) |
| 9 | Account approval states work | Met (pending banners) |
| 10 | Printer registration submits | Met (server decides warranty) |
| 11 | Support resources work | Met (offline guides + tickets) |
| 12 | Downloads respect permissions | Met (server signed URLs) |
| 13 | Account screens work | Met |
| 14 | No unauthorized price data | Met by architecture + contract tests |
| 15 | No critical navigation dead ends | Met for primary journeys |
| 16 | Android build available | Config ready; build not produced this session |
| 17 | iOS build prepared or blocker documented | Blocker documented (Apple IDs) |
| 18 | Client demonstration instructions complete | Met (docs set) |

## What the client can demonstrate

1. Sign in / register / see pending approval  
2. Browse the same catalogue categories as the website  
3. Open a product, add to quote cart, change qty, remove, submit  
4. View quote status without inventing acceptance  
5. Register a printer with serial + label photo  
6. Use Care Guide and error-code lookup offline  
7. Review account permissions and sign out  

## Documented limitations

See `MOBILE-CLIENT-DEMO-BLOCKERS.md`. Headline items:

- EAS project ID / push  
- Stripe test key for payment sheet  
- Apple/Google store submit IDs  
- AASA / Digital Asset Links not verified  
- Printer Console SoftAP needs custom build + hardware  
- Device E2E not executed in this session  

## Documentation index

| Doc | Purpose |
|-----|---------|
| `MOBILE-CLIENT-DEMO-PROGRESS.md` | Living progress |
| `MOBILE-CLIENT-DEMO-AUDIT.md` | Feature status audit |
| `MOBILE-CLIENT-DEMO-ROUTE-INVENTORY.md` | Route map |
| `MOBILE-CLIENT-DEMO-BLOCKERS.md` | External blockers |
| `MOBILE-CLIENT-DEMO-ACCOUNT-SETUP.md` | Demo account + journeys |
| `MOBILE-CLIENT-DEMO-BUILD-GUIDE.md` | EAS / env / deep links |
| `MOBILE-CLIENT-DEMO-TEST-RESULTS.md` | Test honesty log |
| `MOBILE-CLIENT-DEMO-REPORT.md` | This verdict |

## Recommendation

1. Owner: create/approve demo account and set EAS project ID.  
2. Produce Android preview build and walk journeys B, C, D, E.  
3. Optionally add Stripe test key for accept-quote.  
4. After a clean dry-run, invite the client with the account setup guide.  
5. Keep production deploy, DNS, and `main` merge out of scope until authorized.
