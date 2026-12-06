# WEBSITE STAGING RELEASE REPORT

**Date:** 6 December 2026  
**Branch:** `cursor/website-completion-stage-1a-1b`  
**Production deploy:** **No**  
**Staging deploy this run:** **No** (code prepared; credentials/migrations still open)

## Readiness checklist

| Item | Status |
| --- | --- |
| Env vars documented by name only | See `.env.example` / prior staging docs (`API_URL`, `WEB_URL`, `DATABASE_URL`, `ABR_GUID`, Xero, Stripe, Resend, R2) |
| Migrations reviewed | `0003` orders unique, `0004` agent v3.1 — **must apply on Neon before Worker deploy of this code** |
| Staging API + web config match | Preview uses rewrite to `API_URL`; Worker URL documented historically |
| Test data isolation | Staging Neon / demo Xero / Stripe test only — no production writes |
| Error logging | Worker + Vercel existing; no new production monitors purchased |
| Rollback | Revert branch / redeploy previous Worker + Vercel deployment |
| Integrations demo/test | Required; live keys forbidden |
| Deep links | Public routes present; portal routes need session |
| Console errors on public preview | No critical errors observed on home/products |
| Dead-end forms | Public contact/mailing present; portal forms need API |

## Recommended staging sequence (owner)

1. Apply Neon migrations `0003`, `0004` on staging only.
2. Set Worker secrets: `ABR_GUID`, Xero DEMO, Stripe `sk_test_` / webhook, Resend.
3. Point Vercel Preview `API_URL` at staging Worker; set `WEB_URL` to preview origin.
4. Run authenticated E2E + live price-privacy scrape.
5. Gate D: send one verification email to authorized recipient and confirm click.
6. Do **not** merge `main` or attach production DNS until owner checklist complete.
