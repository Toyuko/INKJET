# Staging database setup

**Engine:** PostgreSQL 16 (RDS staging proposal: `db.t4g.micro`, single-AZ, 20–50 GB gp3, SSL required).  
**ORM:** Drizzle. **Migrations:** `packages/db/drizzle/0000` → `0001` → `0002`.

## Schema readiness (verified in repo)

| Domain | Tables / artefacts | Status |
| --- | --- | --- |
| Auth / customers | `user`, sessions, accounts, `two_factor` (0002) | Ready |
| Business accounts | `businesses`, `members`, `sites`, invites | Ready |
| Staff / permissions | `staff`, member roles + `can()` in shared | Ready |
| Catalogue | `categories`, `products`, `product_media`, `compatibility` | Ready |
| Spare parts | `spare_parts` (unique `part_number`) | Ready — seeded from JSON |
| Printer registrations | equipment / registration tables | Ready |
| Quotes / orders | `quotes`, quote lines, `orders`, `rfqs` | Ready |
| Support | `support_tickets` (+ messages) | Ready |
| Agents / commission | `agent_profiles`, `commission_entries`, referral links | Ready |
| Pricing (admin-only) | `price_list`, `price_groups`, business price overrides | Ready — never on public catalogue routes |

Migrations journal: `packages/db/drizzle/meta/_journal.json` (3 entries).

## Staging bootstrap (after RDS exists)

```bash
# From one-off ECS migrate task or bastion with VPC access:
export DATABASE_URL='postgresql://…?sslmode=require'
pnpm --filter @ijp/db migrate
pnpm --filter @ijp/db seed   # staging/demo data only — never production customers
```

Seed already upserts **48 spare parts** into `spare_parts` via `onConflictDoUpdate(partNumber)` — see `packages/db/src/seed/seed.ts`. Do **not** also insert them as `products` rows without review (`docs/SPARE-PARTS-IMPORT-PLAN.md`).

## Backups (proposed)

- Automated daily snapshots, 7-day retention.  
- Manual snapshot before every migrate.  
- Quarterly restore drill to a disposable instance.

## Price privacy

Public catalogue SQL paths must not join `price_list`. Prices only via `POST /v1/prices` after actor checks. Staging seed may contain RRP rows for staff testing; they must never leak on `GET /v1/catalogue/*`.
