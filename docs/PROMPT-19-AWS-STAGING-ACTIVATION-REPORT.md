# PROMPT 19 — AWS staging provisioning and activation

**Date:** 5 December 2026  
**Branch:** `cursor/master-architecture-prompt-00`  
**Region target:** `ap-southeast-2` (Sydney)  
**Result:** **STOPPED at approval / tooling gate — no paid AWS resources created.**

---

## 1. Approval and cost control (gate)

| Gate | Status |
| --- | --- |
| Explicit owner approval to create paid AWS resources | **Not provided** in this prompt turn |
| Approved monthly spending ceiling (AUD) | **Not provided** |
| Isolation from SiamEZ | Confirmed requirement — no shared VPC/DB/secrets |
| Cost estimate reviewed | Yes — see § Monthly cost |

Prompt 19 §1 and prior runbooks (`AWS-STAGING-ARCHITECTURE.md`, Prompt 18) require **both** owner approval **and** a spending ceiling **before** provisioning. This agent did **not** create ECS, RDS, ElastiCache, ALB, NAT, Secrets Manager secrets, or S3 buckets.

### To unblock provisioning, reply with both of:

1. Explicit approval, e.g. **“Approve INKJETPRINT AWS staging spend in ap-southeast-2.”**  
2. Ceiling, e.g. **“Monthly ceiling AUD 250”** (or another figure). Prefer avoiding NAT; estimate rises ~AUD 40–80/mo if NAT is required.

Also confirm which AWS account / profile to use (dedicated INKJETPRINT account — not SiamEZ).

---

## 2. Tooling check (this machine)

| Tool | Status |
| --- | --- |
| AWS CLI (`aws`) | **Not installed** / not on PATH |
| AWS caller identity | Not available |
| Vercel CLI | Signed in as `toyuko` |
| Infra pack | Ready under `infra/aws-staging/` |

Even with approval, AWS CLI (or CloudFormation/Terraform + credentials) must be installed and authenticated to the **INKJETPRINT** account before create calls.

---

## 3. AWS resource inventory (planned — not created)

| Resource | Planned name / size | Created? |
| --- | --- | --- |
| VPC + 2 AZ subnets | `ijp-staging` | No |
| ALB + ACM | `ijp-staging-alb` | No |
| ECS cluster | `ijp-staging` | No |
| Fargate API | 0.5 vCPU / 1 GB | No |
| Fargate worker | 0.25 vCPU / 0.5 GB | No |
| ECR `ijp-api` / `ijp-worker` | `:staging` tags | No |
| RDS PostgreSQL 16 | `db.t4g.micro`, 20–50 GB gp3 | No |
| ElastiCache Valkey | `cache.t4g.micro` | No |
| S3 | `ijp-staging-files` (private) | No |
| Secrets Manager | `ijp/staging/app` | No |
| CloudWatch log groups | `/ecs/ijp-staging-*` | No |
| NAT Gateway | Optional cost risk | No |

Templates remain: `ecs-task-defs.template.json`, `alb-service.template.json`, `s3-media-layout.json`, Dockerfiles, `env.staging.example`.

---

## 4. Monthly cost estimate (AUD, Sydney, staging-only)

| Item | Est. / month | Cost risk notes |
| --- | ---: | --- |
| ECS Fargate API + worker | 25–60 | Always-on desired count 1 |
| ALB | 25–40 | LCU + hours |
| RDS `db.t4g.micro` + storage + backup | 30–70 | Snapshots / retention |
| ElastiCache `cache.t4g.micro` | 20–40 | |
| S3 + transfer | 5–20 | Signed URL egress; media sync can raise transfer |
| Secrets Manager + CloudWatch | 5–15 | Log retention / high cardinality can grow |
| **Subtotal (no NAT)** | **~110–250** | Preferred design |
| NAT Gateway (if used) | +40–80+ | Dominant surprise cost — avoid if possible |
| **With NAT** | **~150–330** | |

Data-transfer and verbose logging can push above the low end. Do not exceed the owner ceiling once set.

---

## 5. Staging API URL

**Not available** — API not deployed.

Placeholder after approval: `https://staging-api.inkjetprint.com.au` (needs ACM/DNS approval) or interim ALB DNS name.

---

## 6. Database status

| Item | Status |
| --- | --- |
| Independent staging RDS | Not created |
| Migrations 0000–0002 | Ready in repo; not applied to staging |
| Catalogue + 48 spare-parts upsert seed | Ready in repo; not run on staging |
| SiamEZ DB | Not contacted (correct) |

---

## 7. Vercel connection status

| Item | Status |
| --- | --- |
| Friendly preview | `https://inkjetprint.vercel.app` preserved |
| Preview noindex | Retained |
| `API_URL` on Preview | **Still unset** (correct until staging API exists) |
| `/api/staging-status` | Available to report connection once `API_URL` is set |
| Browser secrets | None added |

---

## 8. Test results against deployed staging

| Suite | Result |
| --- | --- |
| Live staging health / auth / catalogue / quotes / signed downloads | **Not run** — no staging services |
| Prior local/API suites (Prompt 18) | Still valid for code readiness only |

**No successful staging integration is claimed.**

---

## 9. Remaining blockers

1. Explicit owner approval to create paid resources  
2. Approved monthly AUD ceiling  
3. AWS CLI + credentials for dedicated INKJETPRINT account  
4. ACM / hostname decision for staging API  
5. SMTP for verification emails  
6. Stripe **test** / Xero **DEMO** only (not live) — still separate  
7. Then: provision → migrate/seed → deploy API/worker → set Vercel `API_URL` → re-run live tests  

---

## 10. Restrictions observed

- No production deployment  
- No production database  
- No live Stripe/Xero  
- No external domain purchase  
- No merge to `main`  
- No SiamEZ credentials or infrastructure reuse  
- No paid AWS resources created in this turn  
