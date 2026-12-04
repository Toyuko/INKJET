# Runbook

## Hosting (Sydney)
- API + worker: two processes from `apps/api` (`start`, `start:worker`) on any Node 26 host (Render, Fly.io, AWS ECS — Sydney region). Health check `GET /health`.
- PostgreSQL 16 (managed, daily backups + point-in-time recovery, 30-day retention).
- Valkey/Redis with `maxmemory-policy noeviction` (BullMQ requirement).
- S3 bucket in ap-southeast-2, private, versioning on. CORS: PUT from the app/web origins for presigned uploads.
- Web: `apps/web` on Vercel or any Node host; set `API_URL` and `WEB_URL`.
- Email: SMTP from @inkjetprint.com.au with SPF, DKIM and DMARC.

## Secrets
All in the host's secret store, never in git: `BETTER_AUTH_SECRET`, `DATA_KEY`, `S3_*`, `XERO_*`, `STRIPE_*`, `ABR_GUID`, `YOUTUBE_*`, `EXPO_ACCESS_TOKEN`. Rotate `DATA_KEY` only with a re-encryption script (printer Wi-Fi passwords).

## Releases
- Mobile: `eas build --profile production` → `eas submit`. OTA updates for JS-only fixes with `eas update` (never for native module changes).
- Desktop: `pnpm tauri build` on Windows (signed NSIS/MSI) and macOS (signed + notarised DMG). Publish the updater JSON.
- DB: `pnpm db:generate` → review SQL → `pnpm db:migrate` before deploying the API.

## Watch
- Queue depth and failed jobs (BullMQ) — Xero failures retry with backoff; alert if a job fails 5 times.
- Xero token expiry (reconnect from Admin → Integrations).
- Gateways offline (Admin → Dashboard / Printer fleet).
- Mailing list bounces and unsubscribes; never email pending or unsubscribed addresses.
- Price privacy: run the sign-off test (no price in any public/operator response) after every release.

---

## Staging skeleton (Agent 09 — not production)

**Status:** scaffolding only. Do **not** treat as a live staging environment until accounts and secrets are provisioned by INKJETPRINT.

| Piece | Intended target | Gap |
|---|---|---|
| API + worker | Sydney Node host, `GET /health` | No IJP-owned staging host wired yet |
| Postgres 16 | Managed, daily backup + PITR | Local Docker on port **5433** only (bootstrap) |
| Valkey/Redis | `noeviction` for BullMQ | Local compose only |
| Object storage | S3 ap-southeast-2 (or MinIO-compatible) | Compose uses `pgsty/silo`; prod bucket TBD |
| Web | Preview deploy (Vercel or equivalent) with `API_URL` → staging API | No project link / env set documented here |
| Auth cookies / CORS | Staging web origin allow-list | Pending staging URLs |
| Xero | **Demo** company only | Credentials not in repo |
| Stripe | **Test** mode keys | PaymentSheet mobile wiring unfinished |
| SMTP / ABR / YouTube / EAS push | Staging credentials in secret store | Not provisioned |

**Local smoke (dev host):** `pnpm db:up` → `pnpm db:migrate` → `pnpm db:seed` → `pnpm dev:api` → `GET /health`.

**Automated gates today:** GitHub Actions workflow `.github/workflows/ci.yml` runs `pnpm typecheck` + `pnpm test` on PRs to `cursor/master-architecture-prompt-00`. It does **not** deploy.

**Optional live test hooks (not set in CI):**
- `IJP_API_BASE_URL` — enables HTTP price-privacy / permission cases in `apps/api/test`
- `IJP_AGENT01_SECURITY_BATCH=1` — unskips security-pack assertions after Agent 01 fixes land

## EAS notes (mobile)

Profiles live in `apps/mobile/eas.json`:

| Profile | Distribution | `EXPO_PUBLIC_API_URL` |
|---|---|---|
| `development` | internal + dev client | `https://staging-api.inkjetprint.com.au` |
| `preview` | internal, channel `preview` | staging API |
| `production` | store, channel `production`, autoIncrement | `https://api.inkjetprint.com.au` |

**Gaps before store/submit:** Apple Team ID + App Store Connect app id placeholders in `eas.json` submit block; Android Play service-account JSON path; `EXPO_ACCESS_TOKEN` in CI/secret store; iOS multicast entitlement for printer discovery; native `printer-net` requires a **development build** (OTA cannot ship native module changes).

## Release checklist gaps (do not declare production-ready)

Use this as the Stage 1 gate list. Items marked **blocked** wait on other agents.

### Always required before any “ready” claim
- [ ] `pnpm typecheck` green on release commit
- [ ] `pnpm test` green (shared + protocol + API contract suites)
- [ ] Price-privacy sign-off: public catalogue / share / embed / operator-without-permission show **no** cents
- [ ] Migrations reviewed and applied on staging before API deploy
- [ ] Backup / restore drill documented and executed once on staging DB
- [ ] Secrets only in host secret store (none in git)
- [ ] Outstanding defects listed (no silent deferrals)

### Security pack — code landed in PROMPT 11; staging proof still open
- [x] Quote accept atomicity + Stripe idempotency key (01 / 04) — code on coordination; need staging concurrency
- [x] Quote decline: status allow-list + capability check (01 / 04)
- [x] `GET /v1/admin/settings/:key` requires `requireAdmin` (01 / 08)
- [x] Xero OAuth callback `state` verification (01 / 04) — live DEMO OAuth still needs credentials
- [x] Mailing-list re-subscribe enforces double opt-in (01 / 06)
- [x] Preloaded printer claim cannot squat `businessId` before approval (01 / 05) + migration `0001`
- [x] Rate limits use trusted-proxy IP, not raw client `X-Forwarded-For` (01)
- [x] Better Auth `two_factor` columns match plugin (migration `0002`, PROMPT 12)
- [ ] Staff/admin 2FA enforced where promised (01)
- [ ] `staffAreas` enforced on admin routes (01 / 08)

### Staging / deploy plumbing still missing
- [ ] IJP-owned staging API + worker hosts + DNS
- [ ] Managed staging Postgres + Valkey + S3 with backup schedule
- [ ] Web preview → staging API env matrix
- [ ] Demo Xero + Stripe test keys in staging secrets
- [ ] CI deploy job (explicitly out of scope for current skeleton — typecheck/test only)
- [ ] Desktop code signing / notarisation / updater JSON (Agent 05; Rust toolchain required)
- [ ] EAS production submit credentials filled

### Financial / tenancy suites (later Agent 09 expansion)
- [ ] GST / voucher / commission / referral credit automated financial tests
- [ ] Area Map / agent isolation tests (after v3.1 schema — Phase 5)
- [ ] Cloud cannot start/stop printers (console authorize ticket verification — Agent 05)

**Gate rule:** Agent 09 will **not** declare production-ready until critical + security + financial suites are green and the checklist above is complete.
