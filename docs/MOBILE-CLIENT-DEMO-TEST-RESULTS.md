# Mobile client demo — test results

**Date:** 6 December 2026  
**Branch:** `cursor/mobile-client-demo-ready`  
**Rule:** Results below are only marked pass when executed; unverified items are listed honestly.

## Automated

| Suite | Command | Result | Notes |
|-------|---------|--------|-------|
| Mobile price-security contract | `pnpm --filter @ijp/mobile test` | **Pass** (5/5) | Cart shape, PriceTag copy, priceViewFor gates |
| Mobile TypeScript | `pnpm --filter @ijp/mobile typecheck` | **Pass** | `tsc --noEmit` clean |
| Shared permissions / privacy | `pnpm --filter @ijp/shared exec … permissions-matrix.test.ts` | **Pass** (9/9) | Price capability matrix |
| API price privacy | `pnpm --filter @ijp/api exec … price-privacy.test.ts` | **Pass** 3 static; 3 live skipped | Set `IJP_API_BASE_URL` for live catalogue leak probes |

## Device / simulator journeys

| Journey | Small Android | Standard Android | Large Android | iPhone | Large iPhone | Result |
|---------|---------------|------------------|---------------|--------|--------------|--------|
| A New customer | — | — | — | — | — | Not run in this session |
| B Quote request | — | — | — | — | — | Not run in this session |
| C Printer registration | — | — | — | — | — | Not run in this session |
| D Support | — | — | — | — | — | Not run in this session |
| E Account | — | — | — | — | — | Not run in this session |

Code review confirms routes and handlers for A–E exist and call real APIs. **Do not treat as device-verified.**

## Visual / UX spot checks (code review)

| Check | Result |
|-------|--------|
| Five tabs labelled per v3.1 | Pass (code) |
| Dead primary CTAs on Home | Pass (all quick actions route) |
| Public price exposure in cart/UI | Pass (contract + architecture) |
| Empty states for printers / tickets / quotes | Pass (code) |
| Pending approval messaging | Pass (code) |
| Fake reward / printer status invention | Pass (only renders API data) |

## Builds

| Build | Result |
|-------|--------|
| Android EAS preview | Not run — needs EAS project + credentials |
| iOS EAS preview / TestFlight | Not run — needs Apple IDs + macOS runner |

## How to complete device verification

1. Create approved demo account (account setup guide).  
2. Install preview build or run `pnpm android` / `pnpm ios` with staging API.  
3. Execute journeys A–E; photograph key screens.  
4. Update this file with Pass/Fail and device models.  
5. Only then raise status from “READY WITH DOCUMENTED LIMITATIONS” if no critical fails remain.
