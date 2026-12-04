# Staging API test report (PROMPT 18)

**Date:** 5 December 2026  
**Branch:** `cursor/master-architecture-prompt-00`  
**Constraint:** No paid AWS resources provisioned; no live Stripe/Xero; no production deploy.

## Legend

| Kind | Meaning |
| --- | --- |
| **Simulated** | Code/path/static review or local suite without staging ALB |
| **Live (local)** | HTTP against local/docker API when available |
| **Blocked** | Requires staging AWS / credentials / approval |

---

## A. Customer journey (website ↔ API)

| Step | Expected | Result | Kind |
| --- | --- | --- | --- |
| 1. Visit website | Preview loads, noindex | PASS — `https://inkjetprint.vercel.app` | Live (Vercel) |
| 2. View catalogue | Seed fallback today; live when `API_URL` set | PASS seed (51 products); live API blocked on AWS | Simulated + Live preview |
| 3. Register | Better Auth `/api/auth/*` via rewrite | Code ready; needs API_URL + SMTP | Simulated |
| 4. Verify email | Auth verification email | Blocked — SMTP | Blocked |
| 5. Business details | `POST /v1/onboarding/business` | Route ready in `account.ts` | Simulated |
| 6. Admin approve | Admin approvals inbox | Route ready; needs staff session | Simulated |
| 7. Request quotation | `POST /v1/quotes` | Route ready; price privacy via `/prices` | Simulated |
| 8. Admin review quote | Admin quotes patch/send | Route ready | Simulated |
| 9. Customer quote status | `GET /v1/quotes` on `/account` | UI ready; needs API | Simulated |

## B. Media & downloads

| Check | Result | Kind |
| --- | --- | --- |
| Product images (local preview) | 26 verified public matches | Live (web) |
| S3 media layout | `infra/aws-staging/s3-media-layout.json` + dry-run sync script | Simulated |
| Signed downloads | `library.ts` audience checks + `signedGet` | Simulated |
| Private pack exclusion | Downloads page filters distributor/agent packs | Live (web) |

## C. Price privacy & security

| Check | Result | Kind |
| --- | --- | --- |
| Web `publicGet` assertNoPublicPrices | PASS | Live (local suite) |
| Catalogue image map + seed privacy | PASS | Live (local suite) |
| API static + HTTP price-privacy suite | PASS 23/23 when API reachable | Live (local) |
| Live Stripe / Xero | Not used | Blocked (intentional) |

## D. Staging readiness probes

| Check | Result |
| --- | --- |
| Dockerfiles api/worker | Present |
| ECS task defs (api/worker/migrate) | Present; health check syntax fixed |
| ALB sketch | Present |
| `/api/staging-status` on web | Added — reports API_URL mode without secrets |
| CORS trusted origins example | Friendly + branch preview URLs |

## E. Remaining before full E2E live

1. Approve AWS spend and provision staging.  
2. Migrate + seed staging DB.  
3. Set Vercel Preview `API_URL`.  
4. SMTP for verification emails.  
5. Re-run journey steps 3–9 against staging ALB and attach results here.
