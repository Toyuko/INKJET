# Development environment

**Audience:** Engineers and agents working on `cursor/master-architecture-prompt-00`.  
**Updated:** 4 December 2026 (PROMPT 12)

---

## Prerequisites

| Tool | Version / note |
|---|---|
| Node.js | **26.x** (engines field; CI uses 26) |
| pnpm | **10.18.0** |
| Docker Desktop | Compose for Postgres 16, Valkey, MinIO-compatible (`pgsty/silo`), Mailpit |
| Git | With HTTPS credentials for GitHub |
| Rust / Cargo | Installed via rustup for desktop; **also needs MSVC Build Tools** (`link.exe`) on Windows |
| Optional | Android Studio / Xcode / EAS CLI for mobile device builds |

---

## First-time setup

```bash
cp .env.example .env
# Edit .env — never commit it
pnpm install
pnpm db:up
# Load DATABASE_URL into the shell (Windows PowerShell: parse .env into process env)
pnpm db:migrate
pnpm db:seed
pnpm --filter @ijp/api dev          # http://localhost:8787/health
pnpm --filter @ijp/web dev          # http://localhost:3000
pnpm --filter @ijp/mobile start     # Expo
```

**Windows Postgres port:** compose maps host **5433** → container 5432 so a local Windows PostgreSQL on 5432 does not clash. `DATABASE_URL` must use port **5433**.

**Mailpit:** http://localhost:8025 catches all SMTP in development.

**MinIO console:** http://localhost:9001 (user/password from `.env` / compose).

---

## Environment variables (local)

Copy from `.env.example`. Critical local defaults:

| Key | Local expectation |
|---|---|
| `APP_ENV` | `local` |
| `DATABASE_URL` | `postgres://ijp:ijp@localhost:5433/ijp` |
| `REDIS_URL` | `redis://localhost:6379` |
| `API_URL` / `BETTER_AUTH_URL` | `http://localhost:8787` |
| `WEB_URL` | `http://localhost:3000` |
| `TRUST_PROXY` | `false` locally |
| `IJP_AGENT01_SECURITY_BATCH` | `1` (security-pack assertions on) |
| `IJP_API_BASE_URL` | Set to API URL to enable live HTTP cases in `apps/api/test` |

### Integrations — leave empty until real **test/demo** credentials exist

Do **not** invent or commit secrets:

- `XERO_CLIENT_ID`, `XERO_CLIENT_SECRET`, `XERO_TENANT_ID`, `XERO_WEBHOOK_KEY`
- `STRIPE_SECRET_KEY` (`sk_test_` only), `STRIPE_PUBLISHABLE_KEY` (`pk_test_`), `STRIPE_WEBHOOK_SECRET`
- `ABR_GUID`, `YOUTUBE_*`, `EXPO_ACCESS_TOKEN`

---

## Database isolation

| Database | Purpose |
|---|---|
| `ijp` on compose Postgres | Primary local development |
| `ijp_e2e` | Clean migrate proof (PROMPT 12 created/migrated separately) |
| Production / staging managed PG | **Never** pointed at from local `.env` |

Migrations live in `packages/db/drizzle/`:

- `0000_striped_maximus` — baseline 67 tables  
- `0001_warranty_claim_business` — claim squat `business_id`  
- `0002_better_auth_two_factor_fields` — Better Auth two-factor columns  

Only Agent 01 / coordinator should add migrations.

---

## Desktop (Tauri)

```bash
# After rustup + Visual Studio Build Tools (C++/MSVC) are installed:
cd apps/desktop/src-tauri
cargo check
cd ../..
pnpm --filter @ijp/desktop tauri dev
```

Without MSVC `link.exe`, Rust toolchain alone is insufficient on Windows.

---

## Production vs development

| Concern | Development | Production |
|---|---|---|
| Hosting | Docker compose + local `tsx` | Managed Sydney stack (see `RUNBOOK.md`) |
| Secrets | `.env` (gitignored) | Host secret store |
| Email | Mailpit | Real SMTP @inkjetprint.com.au |
| Payments | Stripe **test** keys only | Stripe live — **out of scope until Stage gate** |
| Xero | DEMO company only | Live org — **out of scope** |
| Deploys | None from this branch without approval | Explicit release process |

**Never** merge this branch to `main` or deploy production from PROMPT 12 work without a separate approved release prompt.
