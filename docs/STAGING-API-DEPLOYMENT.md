# Staging API deployment (approval-gated)

**Status:** Configuration ready in `infra/aws-staging/`. **Do not create paid AWS resources without explicit approval.**  
**Region:** `ap-southeast-2`  
**Web preview:** `https://inkjetprint.vercel.app` (noindex)

## Prerequisites

1. Dedicated AWS account / OU for INKJETPRINT (isolated from other products).  
2. ACM certificate for `staging-api.inkjetprint.com.au` (or interim ALB DNS).  
3. Secrets Manager secret `ijp/staging/app` populated from `infra/aws-staging/env.staging.example`.  
4. Explicit spend approval (see cost table in `AWS-STAGING-ARCHITECTURE.md` / section below).

## Build images (local / CI — free until push)

```bash
docker build -f infra/aws-staging/Dockerfile.api -t ijp-api:staging .
docker build -f infra/aws-staging/Dockerfile.worker -t ijp-worker:staging .
# Do not docker push / ECR create until approved.
```

Runtime: `tsx` (API production `tsc` emit remains blocked by NodeNext workspace exports).

## Deploy sequence (after approval)

1. VPC (2 AZs), security groups per `alb-service.template.json`.  
2. RDS PostgreSQL 16 (`db.t4g.micro`), ElastiCache Valkey (`cache.t4g.micro`), S3 `ijp-staging-files` (block public access).  
3. ECR repos `ijp-api`, `ijp-worker`; push `:staging` tags.  
4. Register task defs from `ecs-task-defs.template.json` (`api`, `worker`, one-off `migrate`).  
5. Run migrate task → `pnpm --filter @ijp/db migrate` (`0000`–`0002`).  
6. Optional seed **non-production** data: `pnpm --filter @ijp/db seed`.  
7. ECS services behind ALB; health `GET /health` → `{"ok":true,"version":"3.0.0"}`.  
8. Set API `WEB_URL` + `TRUSTED_ORIGINS` to include:
   - `https://inkjetprint.vercel.app`
   - `https://web-git-cursor-master-architecture-prompt-00-toyukos-projects.vercel.app`
9. Set Vercel Preview `API_URL` to staging HTTPS; keep `WEB_URL=https://inkjetprint.vercel.app`.  
10. Smoke: `/health`, `/api/staging-status` on web, E2E with `IJP_API_BASE_URL`.

## CORS / auth notes

- Browser calls go **same-origin** via Next rewrites (`/v1/*`, `/api/auth/*` → `API_URL`).  
- API CORS + Better Auth `trustedOrigins` must still list Vercel preview origins.  
- No production API endpoints in this pack.

## Rollback

- ECS previous task definition revision.  
- RDS snapshot restore (staging retention 7 days proposed).  
- Clear Vercel `API_URL` to return website to seed-catalogue mode.

## Explicit non-goals

- Production deploy  
- Live Stripe / live Xero  
- Paid resource creation before approval  
