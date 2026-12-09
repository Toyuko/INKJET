# INKJETPRINT app — start here

**Controlling specification: App Plan v3.1** (4 December 2026). It replaces v3.0 in full. Where this codebase and the plan disagree, **v3.1 wins**.

The monorepo is the v3.0 handover build (substantial Stage 1 code, not yet installed/run end-to-end), plus coordination docs for parallel development. v3.1 agent features (§14.7–14.13) are **not** in the code yet — extend existing agent tables; do not rebuild.

**Read first (PROMPT 00 / parallel agents):**

1. `docs/TECHNICAL-AUDIT.md` — what exists, what’s unfinished, what’s missing in v3.1  
2. `docs/PROJECT-ARCHITECTURE.md` — system boundaries  
3. `docs/DEVELOPMENT-OWNERSHIP.md` — Agents 01–09  
4. `docs/API-INTEGRATION-STANDARDS.md` + `docs/SHARED-DATA-CONTRACTS.md`  
5. `docs/MASTER-IMPLEMENTATION-TRACKER.md` + `docs/IMPLEMENTATION-ROADMAP.md`  
6. `docs/OUTSTANDING-DECISIONS.md` — do not silently assume  
7. `docs/AGENT-INTEGRATION-TRACKER.md` — live branches, worktrees, Phase 2 focus, PRs, blockers  

`docs/BUILD-STATUS.md` remains the v3.0 module handover (done / stubbed / later). Update the tracker when status changes.

| Part | Folder | Stack |
|---|---|---|
| iPhone and Android app | `apps/mobile` | Expo SDK 58, React Native 0.88, TypeScript, expo-router, EAS Build |
| Website and admin | `apps/web` | Next.js 16 (App Router, `proxy.ts`), TypeScript |
| Desktop app (Windows, macOS) | `apps/desktop` | Tauri 2.13 (Rust) + React 19 + Vite |
| API and background jobs | `apps/api` | Node.js 26 LTS, Hono, BullMQ (Valkey/Redis) locally; Cloudflare Workers + Queues on staging |
| Database and login | `packages/db`, `apps/api/src/auth.ts` | PostgreSQL 16, Drizzle ORM, Better Auth |
| Business rules (shared) | `packages/shared` | pricing order, rewards, commission, roles, warranty, MAC/IP, Xonnect/NexLink checks |
| ANSER printer protocol | `packages/protocol` | NexGen Communication Protocol V2.3.1 (TCP 25001 / UDP 25002) |
| Typed API client | `packages/api-client` | used by mobile, desktop and web |

## Ground rules (non-negotiable)

1. **Prices never reach the public.** Prices are worked out on the server only (`apps/api/src/services/pricing.ts`) and only returned by `POST /v1/prices` to people allowed to see them. Catalogue, share links, product pages, the agent showcase and push messages never carry a price.
2. **Card numbers are never stored.** Stripe holds them. No bank account numbers in the app.
3. **Xonnect and Net Commander licence keys are never stored in the app.**
4. **Never state a warranty period for ANSER cartridges.** Only: mishandled, damaged, dropped or dried-out (unclipped) cartridges are out of warranty immediately. `FORBIDDEN_CARTRIDGE_PHRASES` in `packages/shared/src/brand.ts` and the admin product editor enforce it.
5. **Printer warranty (decision 50):** 7 years on ANSER SPH and NexGen printers (X1, X1 Lite, A1). An older ANSER printer (e.g. U2 series) that's already out of warranty and is registered in the app, fully working, gets **12 months from the day we approve it, once per printer**. Serial number typed in **and** a photo of the serial label, every time. Rules in `packages/shared/src/warranty.ts`, with tests.
6. **Nothing in the cloud can start or stop a printer.** The Site Gateway and the admin fleet view read status only.
7. **Team chats are never visible to INKJETPRINT staff.** Printer status is visible to staff only if the customer turns on sharing.
8. **Unbranded agent videos never go on YouTube.**
9. **No reward for Google reviews, no "5-star" wording, no review gating.** Everyone is asked the same way.
10. Customer-facing wording: short, plain, Australian English. Support number is **0402 028 140** everywhere (not the landline).

## Run it on your PC

You need: Node.js 26, pnpm 10, Docker Desktop, Rust 1.90+ (for the desktop app), Android Studio and/or Xcode (for device builds).

```bash
pnpm install
cp .env.example .env            # then fill in BETTER_AUTH_SECRET and DATA_KEY at least (no inline comments on values)
pnpm db:up                      # Postgres 16 (host :5433), Valkey, S3-compatible storage (pgsty/silo), Mailpit in Docker
pnpm db:generate && pnpm db:migrate
pnpm db:seed                    # 55 products, 50 notification templates, documents, videos, spare parts, error codes
pnpm assets:upload              # uploads the pack folders 03–07 (PACK_DIR in .env) to local S3

pnpm dev:api                    # http://localhost:8787  (health: /health)
pnpm dev:worker                 # BullMQ workers + scheduled jobs
pnpm dev:web                    # http://localhost:3000  (admin: /admin)
pnpm dev:desktop                # Tauri window
pnpm dev:mobile                 # Expo dev client (needs a development build — see below)
```

Make yourself staff: sign up on the website, then in `psql`:
`insert into staff (user_id, role) select id, 'admin' from "user" where email = 'you@…';`

### Mobile — first build

The app uses a **local Expo module** (`apps/mobile/modules/printer-net`, Kotlin + Swift) to join a printer's own Wi-Fi (`NEX-<MAC>`), send UDP broadcasts and talk TCP to the printer. Expo Go can't load it, so:

```bash
cd apps/mobile
npx expo install --fix          # aligns every expo-* version with SDK 58 — run this first
npx expo prebuild --clean
eas build --profile development --platform android   # and/or ios
```

If `expo-module-scripts` complains about the module, run `npx create-expo-module@latest --local printer-net` in a scratch folder and copy its `expo-module.config.json` and Gradle/Podspec files over ours — the Kotlin and Swift sources stay as they are.

iOS needs these capabilities on the App ID: **Hotspot Configuration**, **Access Wi-Fi Information**, and **Multicast Networking** (the multicast one needs Apple's approval — request it early; until then the UDP scan doesn't work on iPhone, but direct IP and printer Wi-Fi do).

EAS profiles: `development` (dev client, staging API), `preview` (internal installs, staging API — use this for client demos), `production` (live API — not for demos). Run them with `pnpm build:dev`, `pnpm build:preview` or `pnpm build:prod` from `apps/mobile`.

### Mobile — Android APK on Windows

Native CMake/Ninja builds fail when the repo path is long or has spaces (like `...\GitHub\INKJET APP\...`). Build from a short path with no spaces:

```bash
# from a short clone or worktree, e.g. C:\ijp
pnpm install
cd apps/mobile
npx expo prebuild                                   # if android/ doesn't exist yet
node ./scripts/patch-android-windows-cmake.mjs      # path-length, ABI and Gradle-sync fixes
```

Then open `C:\ijp\apps\mobile\android` in Android Studio and build. The debug APK lands in `apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk`. Full steps and the post-build checklist: `docs/MOBILE-CLIENT-DEMO-BUILD-GUIDE.md`.

### Desktop

```bash
cd apps/desktop
pnpm tauri dev
pnpm tauri build                # NSIS + MSI on Windows, DMG + .app on macOS
```

Before release: Windows code-signing certificate (EV preferred, avoids SmartScreen warnings), Apple Developer ID + notarisation, and the Tauri updater keys (`pnpm tauri signer generate`).

Windows needs **Visual Studio Build Tools** with the *Desktop development with C++* workload (for `link.exe`). Set `VITE_API_URL` to point the app at an API other than `http://localhost:8787`. See `docs/DESKTOP-BUILD-GUIDE.md`.

## Staging (zero-cost)

Staging runs at **AUD $0/month** on free tiers — no AWS. Local development (Docker + BullMQ + node-postgres) stays the default; staging is an alternate runtime, not a rewrite.

| Layer | Service | Where in the code |
|---|---|---|
| Website | Vercel (`inkjetprint.vercel.app`, noindex) | `apps/web`; `/v1` rewrites to the API |
| API | Cloudflare Workers + Hono | `apps/api/wrangler.toml`, `src/cf-entry.ts` |
| Database | Neon Postgres (free) | `DB_DRIVER=neon-http` |
| Files | Cloudflare R2 | `apps/api/src/lib/storage.ts` (S3 SDK) |
| Jobs | Cloudflare Queues + KV rate limits | `QUEUE_BACKEND=cloudflare` |
| Email | Resend (HTTP) | SMTP / nodemailer can't run on Workers |

Worker secrets are set with `wrangler secret put` (`DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `API_URL`, `DATA_KEY`, `RESEND_API_KEY`). Never commit `.env`, `.env.local` or `.env.neon.staging`. Details: `infra/zero-cost/README.md`, `docs/ZERO-COST-ARCHITECTURE.md`, `docs/STAGING-API-DEPLOYMENT.md`, `docs/VERCEL-DEPLOYMENT.md`.

### Staging helper scripts (`scripts/`)

Run from the repo root with Node, e.g. `node --env-file=.env.neon.staging scripts/<name>.mjs`. None of them print `DATABASE_URL`.

| Script | What it does |
|---|---|
| `upload-catalogue-r2.mjs` | Uploads verified catalogue and brand images to R2 staging (safe to re-run) |
| `sync-neon-catalogue-image-keys.mjs` | Points product rows at their R2 image keys; never invents images |
| `check-neon-image-keys.mjs`, `validate-neon-seed.mjs` | Sanity checks on the staging database |
| `build-product-image-map.mjs`, `plan-s3-media-sync.mjs` | Dry runs: map local assets to storage keys, no uploads |
| `verify-e2e-user.mjs` | Staging only: marks the latest e2e test user as email-verified |

## Where things are

- Spec section numbers are in the comments (`// plan 09.5`, `// v3 decision 50`), so you can jump between the plan and the code.
- **Coordination (v3.1):** `TECHNICAL-AUDIT.md`, `PROJECT-ARCHITECTURE.md`, `DEVELOPMENT-OWNERSHIP.md`, `API-INTEGRATION-STANDARDS.md`, `SHARED-DATA-CONTRACTS.md`, `MASTER-IMPLEMENTATION-TRACKER.md`, `IMPLEMENTATION-ROADMAP.md`, `OUTSTANDING-DECISIONS.md`
- `docs/ARCHITECTURE.md` — how the parts talk to each other, auth, queues, storage (v3.0 notes; see also PROJECT-ARCHITECTURE).
- `docs/PRINTER-CONSOLE.md` — MAC-based printer list, Web Console, Site Gateway, NexLink and Xonnect in detail.
- `docs/WARRANTY-AND-GROWTH.md` — warranty registration, the 12-month extension, mailing list, push, agent website kit, Google reviews.
- `docs/BUILD-STATUS.md` — v3.0 done / stubbed / to do, by part.
- `docs/RUNBOOK.md` — deploying, backups, keys, what to watch. `docs/PRODUCTION-DEPLOYMENT-RUNBOOK.md` for go-live.
- `docs/DEVELOPMENT-ENVIRONMENT.md` — setting up a machine from scratch.
- Per-surface status and blockers: `docs/MOBILE-CLIENT-DEMO-*.md`, `docs/WEBSITE-*.md`, `docs/DESKTOP-*.md` (each has an audit, progress, known issues and an owner approval checklist).
- Setup for third-party services: `docs/STRIPE-SETUP.md`, `docs/XERO-SETUP.md`, `docs/EXPO-EAS-SETUP.md`.
- `docs/PROMPT-NN-*.md` — dated reports from each build prompt (history; the trackers above are the current state).

## Tests

```bash
pnpm test        # shared rules (pricing order, rewards, commission, roles, warranty) and the ANSER protocol (byte-exact frames, CRC)
pnpm typecheck
```

The mobile app also has a price-security contract test (`apps/mobile/test/price-security-contract.test.ts`) that fails if a price can reach a public screen.

CI (`.github/workflows/ci.yml`) runs `pnpm typecheck` and `pnpm test` on Node 26 for pushes to `agent/**` branches and PRs into `cursor/master-architecture-prompt-00`. It doesn't deploy anything.

Questions: Robin Lionstone, 0402 028 140, robin@inkjetprint.com.au
