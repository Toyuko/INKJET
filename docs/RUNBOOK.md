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
