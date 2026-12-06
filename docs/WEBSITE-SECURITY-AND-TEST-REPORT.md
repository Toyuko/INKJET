# WEBSITE SECURITY AND TEST REPORT

**Date:** 6 December 2026  
**Branch:** `cursor/website-completion-stage-1a-1b`  
**Node on runner:** v24.15.0 (repo wants 26.x — warnings only)

## Commands run and results

| Suite | Command | Result |
| --- | --- | --- |
| Web public routes | `pnpm --filter @ijp/web exec tsx src/lib/public-routes.test.ts` | **PASS** (24 pages) |
| Web price privacy | `pnpm --filter @ijp/web exec tsx src/lib/price-privacy.test.ts` | **PASS** |
| Web responsive CSS | `pnpm --filter @ijp/web exec tsx src/lib/responsive-css.test.ts` | **PASS** (incl. 390px) |
| Web catalogue images | `pnpm --filter @ijp/web exec tsx src/lib/catalogue-images.test.ts` | **PASS** (26 matched / 25 missing) |
| Web typecheck | `pnpm --filter @ijp/web exec tsc --noEmit` | **PASS** |
| API typecheck | `pnpm --filter @ijp/api exec tsc --noEmit` | **PASS** (after shim/youtube fixes) |
| Shared unit | `pnpm --filter @ijp/shared test` | **PASS** 39/39 |
| API price-privacy + prompts-27-29 + stage-1a | `tsx --test …` | **PASS** 22; **SKIP** 7 live HTTP (no `IJP_API_BASE_URL`) |

## Security checks covered

- Public catalogue must not import pricing / money fields (static + prior live PASS documented)
- Agent earnings must not return `baseCents` (new static test)
- Pins schema omits customer identity
- Area Map boundaries null; staff-only
- Role matrix: operators without pricePermission cannot see prices
- Unverified email gates on onboarding/quotes/trials/rfqs/agent apply (static)

## Browser checks

- Live preview home + products: **51 products**, no prices visible
- Emulated **390px** mobile products layout: nav/search/filters usable

## Not run / skipped

- Authenticated staging E2E (session + Neon migrate)
- Live Xero/Stripe webhook exercises
- Dependency `pnpm audit` full report not executed this run
- Playwright full portal E2E not present as a green suite against staging

## Fixes during QA

- `apps/api/src/shims/empty-module.ts` default/Pool export conflict
- `youtube.ts` / `queue.ts` redis.set typing
- RFQ upload argument order bug
