# AWS staging architecture (Sydney)

**Status:** **Plan + infra pack ready** (`infra/aws-staging/`, PROMPT 18). Do **not** create paid AWS resources without explicit approval.  
**Region:** `ap-southeast-2` (Sydney).  
**Isolation:** All INKJETPRINT resources must be independent of any other product accounts/VPCs (including SiamEZ patterns used only as reference).  
**Web preview (live):** `https://inkjetprint.vercel.app` — set API `TRUSTED_ORIGINS` / Vercel `API_URL` only after staging API exists.  
**Runbooks:** `docs/STAGING-API-DEPLOYMENT.md`, `docs/STAGING-DATABASE-SETUP.md`, `docs/PROMPT-18-STAGING-INTEGRATION-REPORT.md`.

---

## Goals

Host a **staging** stack that mirrors production topology at smaller scale:

- Hono API + BullMQ worker (always-on)  
- PostgreSQL 16  
- Redis/Valkey for queues  
- S3 for files  
- Secrets in Secrets Manager  
- Logs/metrics in CloudWatch  

Web UI stays on **Vercel preview/staging** (see `VERCEL-DEPLOYMENT.md`). Mobile points `EXPO_PUBLIC_API_URL` at staging API.

---

## Architecture diagram

```mermaid
flowchart LR
  subgraph clients [Clients]
    Web[Vercel_web_staging]
    Mobile[Expo_EAS_preview]
    Desktop[Tauri_dev]
  end

  subgraph edge [Edge]
    ALB[ALB_HTTPS]
  end

  subgraph compute [ECS_Fargate_ap-southeast-2]
    API[Service_api]
    Worker[Service_worker]
  end

  subgraph data [Data]
    RDS[(RDS_Postgres_16)]
    Redis[(ElastiCache_Valkey)]
    S3[(S3_ijp_staging)]
  end

  subgraph ops [Ops]
    SM[Secrets_Manager]
    CW[CloudWatch]
  end

  Web --> ALB
  Mobile --> ALB
  Desktop --> ALB
  ALB --> API
  API --> RDS
  API --> Redis
  API --> S3
  Worker --> RDS
  Worker --> Redis
  Worker --> S3
  API --> SM
  Worker --> SM
  API --> CW
  Worker --> CW
```

---

## Recommended services

| Service | Purpose | Staging sizing (proposal) |
|---|---|---|
| VPC | Private subnets for ECS/RDS/Redis; public for ALB | 2 AZs |
| ALB + ACM | HTTPS termination; health `GET /health` | 1 ALB |
| ECS Fargate | `api` task (`pnpm start` / `node dist`) + `worker` task | 0.25–0.5 vCPU / 512–1024 MB each; desired 1 |
| ECR | Container images for api/worker | 1 repo |
| RDS PostgreSQL 16 | App DB | `db.t4g.micro` or `db.t4g.small`; single-AZ staging; 20–50 GB gp3 |
| ElastiCache | BullMQ (`noeviction`) | `cache.t4g.micro` Valkey/Redis 7 |
| S3 | Private bucket, versioning, Sydney | Block public access; presigned PUT/GET |
| Secrets Manager | Env secrets | One secret JSON blob or per-key |
| CloudWatch | Logs + alarms | API 5xx, queue depth, RDS CPU/storage, cert expiry |
| Route 53 | `staging-api.inkjetprint.com.au` | When DNS approved |

---

## Environment variable map (staging)

| Variable | Source |
|---|---|
| `APP_ENV` | `staging` |
| `DATABASE_URL` | RDS endpoint via Secrets Manager |
| `REDIS_URL` | ElastiCache primary |
| `BETTER_AUTH_SECRET` / `BETTER_AUTH_URL` | Secrets / `https://staging-api…` |
| `WEB_URL` / `TRUSTED_ORIGINS` | Staging/preview web origins |
| `S3_*` | Staging bucket + IAM task role |
| `XERO_*` | DEMO only |
| `STRIPE_*` | `sk_test_` / `pk_test_` only |
| `DATA_KEY` | Soft AP password encryption |
| `SMTP_URL` | Staging SES or Mailgun — TBD |

---

## IAM (task role — least privilege sketch)

- `s3:GetObject` / `PutObject` / `DeleteObject` on staging bucket prefix  
- `secretsmanager:GetSecretValue` on staging secret ARN  
- CloudWatch Logs create/put  
- **No** production bucket/secret ARNs  
- Deploy role (CI/CD later): ECR push, ECS update service — separate from runtime task role  

---

## Backup and recovery

| Asset | Staging policy (proposal) |
|---|---|
| RDS | Automated daily snapshots; 7-day retention; manual snapshot before migrate |
| S3 | Versioning on; lifecycle noncurrent → IA after 30 days |
| Secrets | Rotation optional in staging; document owners |
| Restore drill | Restore RDS snapshot to new instance quarterly; record in runbook |

---

## Estimated monthly cost (order-of-magnitude, AUD, Sydney)

Rough **staging-only** ballpark — verify in AWS Pricing Calculator before approval:

| Item | Est. AUD / month |
|---|---|
| ECS Fargate API + worker (light) | 25–60 |
| ALB | 25–40 |
| RDS `db.t4g.micro` + storage | 30–70 |
| ElastiCache `cache.t4g.micro` | 20–40 |
| S3 + transfer (low) | 5–20 |
| Secrets Manager + CloudWatch | 5–15 |
| **Total staging (prefer VPC endpoints)** | **~110–250** |
| NAT Gateway (if required) | +40–80 |
| **Total with NAT** | **~150–330** |

Excludes Vercel, Expo EAS, domains, Xero/Stripe fees. Prefer VPC endpoints / private link patterns to avoid NAT dominating cost.

---

## Implementation pack (repo)

| Path | Purpose |
|---|---|
| `infra/aws-staging/Dockerfile.api` | API container |
| `infra/aws-staging/Dockerfile.worker` | Worker container |
| `infra/aws-staging/ecs-task-defs.template.json` | Fargate task defs (api + worker + migrate) |
| `infra/aws-staging/alb-service.template.json` | ALB / ECS service / SG sketch |
| `infra/aws-staging/s3-media-layout.json` | Bucket prefixes for catalogue + private docs |
| `infra/aws-staging/env.staging.example` | Secrets / env map incl. Vercel origins |
| `infra/aws-staging/scripts/realias-preview.ps1` | Keep friendly Vercel alias on latest preview |
| `scripts/plan-s3-media-sync.mjs` | Dry-run local → S3 key plan |
| `infra/aws-staging/README.md` | Approval gate + local build notes |

## Deployment instructions (after approval to create resources)

1. Create VPC / subnets / security groups (ALB → ECS; ECS → RDS/Redis/S3).  
2. Create RDS, ElastiCache, S3, Secrets (from `env.staging.example`).  
3. Build Docker images (`Dockerfile.api` / `Dockerfile.worker`); push ECR.  
4. ECS services: `api` (port 8787 behind ALB), `worker` (no public port).  
5. Run `pnpm db:migrate` from a one-off task with network to RDS.  
6. Seed **non-production** data only.  
7. Set Vercel Preview `API_URL` to staging API HTTPS; keep `WEB_URL=https://inkjetprint.vercel.app`.  
8. Smoke: `/health`, E2E HTTP suite with `IJP_API_BASE_URL`.

**Stop here until Robin/IJP explicitly approves spend.**

### PROMPT 19 activation attempt (5 Dec 2026)

**Stopped.** No paid resources created. Missing: explicit owner approval + monthly AUD ceiling; AWS CLI not installed on the build agent. See `docs/PROMPT-19-AWS-STAGING-ACTIVATION-REPORT.md`.

### PROMPT 20 business pivot (5 Dec 2026)

INKJETPRINT will **not** use AWS for initial staging. Zero-cost path: Cloudflare Workers + Neon + R2 + Queues; keep Vercel Pro for web. See `docs/ZERO-COST-ARCHITECTURE.md` and `docs/PROMPT-20-ZERO-COST-MIGRATION-REPORT.md`. This AWS pack remains reference-only until a future paid-AWS decision.

---

## Outstanding decisions

- Exact domain names and ACM certs  
- SES vs external SMTP  
- Whether staging shares AWS org with other products (recommend dedicated account/OU)  
- CI deploy pipeline (GitHub Actions OIDC → AWS) vs manual first cut  
