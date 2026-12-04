# AWS Sydney staging — implementation pack

**Status:** Configuration and scripts only. **Do not create paid AWS resources without explicit approval.**

Region: `ap-southeast-2`  
Isolation: dedicated INKJETPRINT account/OU — never share VPC, RDS, Redis, S3, or secrets with SiamEZ or other products.

Full architecture: `docs/AWS-STAGING-ARCHITECTURE.md`

## Contents

| Path | Purpose |
|---|---|
| `Dockerfile.api` | Hono API container (tsx runtime until prod `tsc` emit fixed) |
| `Dockerfile.worker` | BullMQ worker container |
| `ecs-task-defs.template.json` | Fargate task defs: api, worker, migrate |
| `alb-service.template.json` | ALB + ECS service + security group sketch |
| `s3-media-layout.json` | Staging bucket prefixes (catalogue + private) |
| `env.staging.example` | Secrets Manager / env map (placeholders only) |
| `scripts/realias-preview.ps1` | Keep `inkjetprint.vercel.app` on latest web preview |

## Approval gate

Before spend, confirm decisions I1–I5 in `docs/OUTSTANDING-DECISIONS.md`, then:

1. Create dedicated AWS account / VPC (2 AZs).  
2. RDS PostgreSQL 16, ElastiCache Valkey, S3, Secrets Manager, CloudWatch.  
3. ECR push of api + worker images.  
4. ECS services behind ALB (`GET /health`).  
5. Run migrations from a one-off task.  
6. Set Vercel Preview `API_URL` to the staging ALB/API URL.  
7. Ensure API `TRUSTED_ORIGINS` includes `https://inkjetprint.vercel.app`.

## Local image smoke (optional, free on your machine)

```bash
docker build -f infra/aws-staging/Dockerfile.api -t ijp-api:staging .
# Do not push to ECR until approved.
```
