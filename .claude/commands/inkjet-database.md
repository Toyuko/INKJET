---
description: Inspect or change the Drizzle schema and migrations safely (local Docker DB only)
argument-hint: "[inspect | plan <change> | validate]"
---
Mode/task: $ARGUMENTS (default: inspect + validate)

Ground truth: `packages/db/src/schema/*.ts` (snake_case casing), migrations in `packages/db/drizzle/` (journal `meta/_journal.json`, currently 0000–0004), `drizzle.config.ts`.

**inspect**: summarise tables per schema file, FKs, unique constraints and indexes relevant to the user's question. Use `psql` only against `postgres://ijp:ijp@localhost:5433/ijp` (Docker). Read-only queries.

**plan <change>**: edit the schema, then `DATABASE_URL=postgres://ijp:ijp@localhost:5433/ijp pnpm db:generate`. Read the generated SQL and flag any `DROP`, `TRUNCATE`, `ALTER ... TYPE`, `SET NOT NULL` on existing data, or renamed columns (drizzle may emit drop+add). Migrations must be additive; anything destructive needs written owner approval — stop and ask. Update Better Auth tables only in line with the `better-auth` version.

**validate**:
1. Journal entries match the `.sql` files, in order, no gaps.
2. `pnpm --filter @ijp/db typecheck`.
3. If Docker is up (`docker info`), migrate a throwaway DB: `createdb -h localhost -p 5433 -U ijp ijp_validate`, run `DATABASE_URL=.../ijp_validate pnpm db:migrate`, then `drizzle-kit generate` should report no pending changes; drop `ijp_validate` afterwards (it is a scratch DB you created — confirm before dropping anything else).
4. `node scripts/validate-neon-seed.mjs` only if the user confirms which DATABASE_URL it will hit.

Never: run migrate/seed/push/studio against Neon staging, read `.env*` files, or print connection strings.
