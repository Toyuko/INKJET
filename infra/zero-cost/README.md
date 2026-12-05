# Zero-cost staging architecture (PROMPT 20)

**Target:** AUD **$0**/month recurring infrastructure.  
**Do not** create AWS paid resources. **Do not** upgrade to paid plans silently.

## Recommended stack

| Role | Service | Notes |
| --- | --- | --- |
| Website | **Vercel Pro** (existing `toyukos-projects`) | Commercial use OK — keep `inkjetprint.vercel.app` |
| API | Cloudflare Workers + Hono | `apps/api/wrangler.toml` + `src/cf-entry.ts` |
| Database | Neon free PostgreSQL | `DB_DRIVER=neon-http`; migrations 0000–0002 unchanged |
| Files | Cloudflare R2 | S3-compatible via existing `storage.ts` |
| Jobs | Cloudflare Queues + KV rate limits | `QUEUE_BACKEND=cloudflare`; BullMQ kept for local Node |
| Email | TBD free HTTP provider | nodemailer SMTP **blocked** on Workers pure edge |

## Local Node remains default

`QUEUE_BACKEND=bullmq` + `DB_DRIVER=node-postgres` + Docker Postgres/Valkey/MinIO for development. Zero-cost cloud is an alternate runtime, not a rewrite.

## Activation order (after account logins)

1. `wrangler login` (Cloudflare free)  
2. Create Neon free project + run `pnpm --filter @ijp/db migrate` + seed  
3. Create R2 bucket + API token; sync 26 product images  
4. Create Queues + KV on free allowances  
5. `wrangler secret put …` then deploy Worker  
6. Set Vercel Preview `API_URL` to workers.dev URL  
7. Live E2E tests  

Until those accounts exist, **no cloud deploy** is performed.
