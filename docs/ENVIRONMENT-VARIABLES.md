# Environment variables: full matrix

The source of truth is `apps/api/src/env.ts`, a zod schema. Workers copy bindings into `process.env` in `apps/api/src/cf-entry.ts` (`applyEnv`).
Templates: `.env.example` (local), `apps/api/.dev.vars.example` (`wrangler dev`), and `infra/zero-cost/env.zero-cost.example` (staging).
Real values live only in gitignored `.env*` files, Cloudflare Worker secrets, and Vercel project env. **Never commit or print them.**

Column legend:
- **Local**: `.env` at the repo root, read by `tsx --env-file`.
- **Worker var**: `[vars]` in `apps/api/wrangler.toml` (public, committed).
- **Worker secret**: set with `wrangler secret put <NAME>` (owner runs it).
- **Vercel**: Vercel project `web` → Settings → Environment Variables.

## Core / runtime

| Var | Local | Worker | Vercel | Notes |
|---|---|---|---|---|
| `NODE_ENV` | `development` | n/a | auto | |
| `APP_ENV` | `local` | var `staging` (forced in `applyEnv`) | n/a | `production` unlocks live-mode paths. Never set it on staging |
| `PORT` | 8787 | var | n/a | Node server only |
| `API_URL` | `http://localhost:8787` | secret | **required on Preview** | Web rewrites `/v1` and `/api/auth` to this URL. Empty on Vercel turns rewrites off |
| `WEB_URL` | `http://localhost:3000` | var | yes | Used in email verification links and CORS |
| `APP_SCHEME` | `inkjetprint` | default | n/a | Deep links |
| `TRUSTED_ORIGINS` | localhost + tauri | var | n/a | Comma list. Must include every Vercel alias in use |
| `TRUST_PROXY` | `false` | var `true` | n/a | Only behind an edge that overwrites XFF |
| `EDGE_PROXY_SECRET` | empty (off) | **secret** | **secret, same value** | ≥ 32 chars. The web proxy forwards the visitor IP in `x-ijp-client-ip` with this key in `x-ijp-edge-key`; the API trusts the IP only on a match, so rate limits are per visitor rather than per Vercel egress IP (audit O1). Empty on either side = off |

## Database (Neon / Postgres)

| Var | Local | Worker | Notes |
|---|---|---|---|
| `DATABASE_URL` | `postgres://ijp:ijp@localhost:5433/ijp` | **secret** (Neon *pooled* URL) | drizzle-kit reads it too. Always set it explicitly |
| `DB_DRIVER` | `node-postgres` | var `neon-http` | |
| `DB_POOL_MAX` | 10 | n/a | node-postgres pool |

## Queues / rate limiting

| Var / binding | Local | Worker |
|---|---|---|
| `QUEUE_BACKEND` | `bullmq` | var `cloudflare` |
| `REDIS_URL` | `redis://localhost:6379` (Valkey) | n/a |
| `QUEUE_EMAIL`, `QUEUE_XERO`, `QUEUE_DOCUMENTS`, `QUEUE_REWARDS`, `QUEUE_PUSH`, `QUEUE_CONSOLE`, `QUEUE_SCHEDULE` | n/a | Queue bindings (already created) |
| `RATE_LIMIT_KV` | n/a | KV binding (already created) |

## Storage (S3 / R2)

| Var | Local (silo/MinIO) | Worker (R2) |
|---|---|---|
| `S3_ENDPOINT` | `http://localhost:9000` | `https://<account>.r2.cloudflarestorage.com` (only for signed URLs) |
| `S3_REGION` | `ap-southeast-2` | var `auto` |
| `S3_BUCKET` | `ijp-files` | var `ijp-inkjetprint-staging-media` |
| `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | local compose creds | optional **secrets** (R2 API token, for private signed URLs) |
| `R2_ACCOUNT_ID` | empty | var |
| `R2_PUBLIC_BASE_URL` | empty | var (`…/media`) |
| `SIGNED_URL_SECONDS` | 600 | default |
| `MEDIA_BUCKET` | n/a | R2 binding |
| `PACK_DIR` | local path to the asset pack | n/a (used by `pnpm assets:upload` only) |

## Auth (Better Auth)

| Var | Local | Worker | Notes |
|---|---|---|---|
| `BETTER_AUTH_SECRET` | 32+ random chars | **secret** | |
| `BETTER_AUTH_URL` | `http://localhost:8787` | **secret** | |
| `REQUIRE_STAFF_2FA` | `false` | default `false` | Owner turns it on for the pilot |
| `DATA_KEY` | 32 bytes base64 | **secret** | Encrypts printer Wi-Fi passwords. Rotating it breaks existing ciphertext |

## Email (Resend / SMTP)

| Var | Local | Worker |
|---|---|---|
| `EMAIL_PROVIDER` | `smtp` | var `resend` |
| `SMTP_URL` | `smtp://localhost:1025` (Mailpit) | n/a (nodemailer is shimmed) |
| `RESEND_API_KEY` | empty | **secret** |
| `EMAIL_FROM` | `INKJETPRINT <sales@…>` | var `onboarding@resend.dev` until the domain is verified |
| `EMAIL_VERIFY_EXPIRES_HOURS` | 24 | var |
| `STAFF_ALERT_EMAIL` | default | default |

## Stripe (test mode only)

| Var | Where | Notes |
|---|---|---|
| `STRIPE_SECRET_KEY` | local `.env` / Worker **secret** | `sk_test_` only. `services/stripe.ts` blocks live keys outside production |
| `STRIPE_WEBHOOK_SECRET` | local / Worker **secret** | `whsec_…` from the test-mode endpoint or `stripe listen` |
| `STRIPE_PUBLISHABLE_KEY` | local | `pk_test_` |
| `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY` | `apps/mobile/.env` | `pk_test_` |

## Xero (DEMO company only)

`XERO_CLIENT_ID`, `XERO_CLIENT_SECRET`, `XERO_TENANT_ID` and `XERO_WEBHOOK_KEY` are Worker **secrets**. `XERO_REDIRECT_URI` is a secret on Workers, and defaults to localhost locally. `XERO_TRACKING_CATEGORY` (`Channel`) and `XERO_TRACKING_OPTION` (`App`) are defaults. An admin connects through Admin › Settings › Integrations, and tokens are stored in `xero_tokens`.

## Other integrations

| Var | Notes |
|---|---|
| `ABR_GUID` | Free ABN Lookup GUID |
| `YOUTUBE_API_KEY`, `YOUTUBE_CHANNEL_ID` | Video library sync |
| `EXPO_ACCESS_TOKEN` | Expo push security |
| `GATEWAY_REPORT_SECONDS`, `GATEWAY_OFFLINE_AFTER_SECONDS` | Site Gateway heartbeat |

## Front ends

| App | File | Vars |
|---|---|---|
| web | `apps/web/.env.local` / Vercel | `API_URL`, `WEB_URL`, `NEXT_PUBLIC_IOS_URL`, `NEXT_PUBLIC_ANDROID_URL`, `NEXT_PUBLIC_WINDOWS_URL`, `NEXT_PUBLIC_MAC_URL`. Vercel sets `VERCEL`, `VERCEL_ENV` and `VERCEL_URL` itself |
| desktop | `apps/desktop/.env` | `VITE_API_URL`, `VITE_WEB_URL` |
| mobile | `apps/mobile/.env` / EAS | `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_WEB_URL` (use the LAN IP, not localhost), `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `EAS_PROJECT_ID` |

## Tooling auth (not env vars, the owner runs these once)

| Tool | Command | Needed for |
|---|---|---|
| GitHub CLI | `gh auth login` | PRs, CI status |
| Wrangler | `cd apps/api; npx wrangler login` | `wrangler dev --remote`, tail, secrets, deploy |
| Vercel | `vercel login` (project already linked in `.vercel/`) | `vercel env pull`, preview inspection |
| Neon | `npx neonctl auth` | Branch creation for dev and test databases |
