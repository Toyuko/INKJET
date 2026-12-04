# PROMPT 18 — Staging backend and website API integration

**Date:** 5 December 2026  
**Branch:** `cursor/master-architecture-prompt-00`  
**Constraints met:** no main merge, no production deploy, no paid AWS, no live Stripe/Xero.

## 1. API readiness

Hono API (`apps/api`) is feature-complete for staging wiring: health, Better Auth, public catalogue, account onboarding, sales/quotes, support, library signed downloads, admin.  
Containers: `Dockerfile.api` / `Dockerfile.worker` (tsx runtime).  
ECS templates expanded (api + worker + migrate); CORS allows missing Origin for rewrite proxies and requires Vercel origins in `TRUSTED_ORIGINS`.

**Status:** Ready to deploy **after** AWS approval. Not live.

## 2. Database readiness

Migrations `0000`–`0002` cover auth, businesses/members, catalogue, spare_parts, quotes/orders, support, agents/commission, pricing tables.  
See `docs/STAGING-DATABASE-SETUP.md`.

**Status:** Schema ready; staging RDS not created.

## 3. AWS deployment readiness

Pack under `infra/aws-staging/`: Dockerfiles, env example, ECS/ALB templates, S3 layout, realias script.  
Runbook: `docs/STAGING-API-DEPLOYMENT.md`.

**Status:** Plan + templates ready. **No resources provisioned.**

## 4. Vercel integration readiness

`API_URL` / rewrite pattern already in `next.config.ts`. Added:

- `apps/web/.env.preview.example`  
- `apps/web/src/lib/api-config.ts`  
- `GET /api/staging-status`  
- Docs updates for friendly + branch preview origins  

Keep `WEB_URL=https://inkjetprint.vercel.app` and noindex.

**Status:** Ready to point at staging API when URL exists.

## 5. Catalogue API status

`GET /v1/catalogue/categories|products|:slug` implemented with signed `imageUrl`, no prices.  
Web uses API-first + seed fallback + local verified images.

**Status:** Code ready; live staging feed blocked on AWS.

## 6. Customer registration status

Better Auth + `POST /v1/onboarding/business` ready. Email verification needs SMTP.

**Status:** Code ready; end-to-end blocked on API_URL + SMTP.

## 7. Quote workflow status

Customer create/list/get + admin review/send paths exist; `/account` UI wired. Prices only via `/v1/prices`.

**Status:** Code ready; live journey blocked on staging API.

## 8. Product image delivery status

26 verified images on Vercel public path; S3 key plan + dry-run `scripts/plan-s3-media-sync.mjs`. API continues to serve via signed URLs from `imageKey`.

**Status:** Preview OK; S3 sync awaits approval.

## 9. Signed download status

Library/software routes use audience checks + `signedGet`. Public downloads page lists titles only.

**Status:** Code ready; needs staging S3 + auth sessions.

## 10. Spare-parts import proposal

Keep `spare_parts` seed upsert (48). Do not duplicate into `products`. Details: `docs/SPARE-PARTS-IMPORT-PLAN.md`.

## 11. Estimated AWS monthly costs (AUD, Sydney, staging-only)

| Item | Est. / month |
| --- | ---: |
| ECS Fargate API + worker | 25–60 |
| ALB | 25–40 |
| RDS `db.t4g.micro` + storage | 30–70 |
| ElastiCache `cache.t4g.micro` | 20–40 |
| S3 + transfer (low) | 5–20 |
| Secrets Manager + CloudWatch | 5–15 |
| NAT Gateway (if used) | 40–80+ |
| **Total (prefer VPC endpoints, avoid NAT)** | **~110–250** |
| **Total with NAT** | **~150–330** |

Verify in AWS Pricing Calculator before approval.

## 12. Required approvals

1. AWS spend / account creation  
2. Domain/ACM for staging API  
3. SMTP provider for staging mail  
4. S3 media upload of catalogue assets  
5. Optional: spare-parts product-card expansion  
6. Stripe **test** + Xero **DEMO** credentials (not live)  
7. Setting Vercel Preview `API_URL`

## 13. Remaining blockers

- Paid AWS not approved  
- No staging `API_URL` yet  
- SMTP / ABR / YouTube / Expo tokens  
- API production `tsc` emit (tsx workaround)  
- MSVC desktop (unrelated)  
- Production index/domain  
