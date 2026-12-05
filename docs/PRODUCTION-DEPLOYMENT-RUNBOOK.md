# Production deployment runbook

**Status:** Do not run this against production. Staging-only notes for a later, approved release.

`main` is not the deployment branch for Prompts 21–29. Production DNS and production Worker names are out of scope.

## Preconditions

1. Prompt 29 status is no longer “NOT READY — CRITICAL BLOCKERS”, or the owner accepts a named pilot exception in writing.
2. Migrations applied on the target database, in order, additive only:
   - `packages/db/drizzle/0000` … `0002` (already used by staging)
   - `0003_orders_quote_unique.sql` — dedupe `orders.quote_id` first if any duplicates exist
   - `0004_agent_v31.sql`
3. Secrets present on that environment: database URL, Better Auth secret, Resend, and only the integrations the pilot will use.
4. Stripe remains test mode until a separate live-key approval.
5. Xero points at DEMO until a bookkeeper approves the production tenant.

## Staging deploy (when approved)

From `apps/api`, with Wrangler logged into the existing account:

```text
npx wrangler deploy
```

Worker name stays `inkjetprint-api-staging`. Do not create a second paid Worker. Do not change DNS.

Vercel production alias is not updated from this runbook. Preview deploys stay on the existing project.

## Rollback

- Worker: `wrangler rollback` to the previous version.
- Database: do not drop the new tables in a panic. Application rollback to the pre-v3.1 Worker is safe if `0004` tables are simply unused. Do not delete customer rows.

## Backup

Neon point-in-time recovery is the backup. Do not run `DROP`, `TRUNCATE`, or seed wipes on staging or production.

## After deploy checks

- `GET /health` returns ok.
- Public catalogue has no cent fields.
- Anonymous `POST /v1/prices` returns none-views.
- A quote request still succeeds when allocation tables are empty (house enquiry).
- `/admin/orders` and `/admin/allocations` load for an admin session.

## Costs

Stay on current Cloudflare and Vercel plans. Map tiles, store accounts, and code signing are separate purchases and are not part of this runbook.
