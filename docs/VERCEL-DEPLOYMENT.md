# Vercel deployment (Next.js web + admin)

**Status:** Preview **live** on **Vercel Pro** (PROMPT 14–17). Staging API will use **zero-cost Cloudflare Workers** (PROMPT 20) — **`API_URL` still unset** until Worker + Neon are deployed.  
**No production domain purchase**; **no production deploy**. Website remains on Vercel (commercial plan confirmed).  
App: `apps/web` (Next.js 16). Monorepo: pnpm + Turborepo.  
Vercel project: `toyukos-projects/web` · Root Directory `apps/web` · Node `26.x` · GitHub `Toyuko/INKJET` · Production branch **`main`** (unchanged).

## Friendly preview address

| Address | Role |
|---|---|
| **https://inkjetprint.vercel.app** | Friendly Vercel-hosted alias → latest Ready **Preview** deployment (PROMPT 15) |
| https://web-git-cursor-master-architecture-prompt-00-toyukos-projects.vercel.app | Stable Git branch preview URL (still active) |
| `web-*-toyukos-projects.vercel.app` | Per-deployment URLs |

Re-point the friendly alias after a new preview ships:

```powershell
pwsh infra/aws-staging/scripts/realias-preview.ps1
# or:
vercel alias set <latest-preview-host> inkjetprint.vercel.app
```

SSO deployment protection is **disabled** so preview URLs are shareable. SEO remains **noindex** (`robots.ts`, layout `robots`, `X-Robots-Tag`) unless `VERCEL_ENV=production`.

---

## Project layout relevant to Vercel

| Path | Role |
|---|---|
| `apps/web` | Next.js app (public site, `/account`, `/admin`, `/embed`) |
| `packages/shared`, `packages/api-client` | Workspace deps — must be built/resolved in install |
| `turbo.json` | `build` outputs `.next/**` |
| `apps/web/vercel.json` | Framework settings for this app |

API (`apps/api`) is **not** intended to run on Vercel — see `docs/AWS-STAGING-ARCHITECTURE.md` + `infra/aws-staging/`.

---

## Project settings (applied)

| Setting | Value |
|---|---|
| Root Directory | `apps/web` |
| Install Command | `cd ../.. && pnpm install --frozen-lockfile` |
| Build Command | `cd ../.. && pnpm --filter @ijp/web build` |
| Node.js | **26.x** |
| Source files outside root | enabled |
| Production Git branch | `main` |

### Environment matrix

| Variable | Preview | Staging | Production |
|---|---|---|---|
| `WEB_URL` | **`https://inkjetprint.vercel.app`** (set) | TBD staging web | `https://app.inkjetprint.com.au` (not attached) |
| `API_URL` | **Unset** until AWS staging API approved | Staging ALB HTTPS | Prod API |
| Auth origins on API | Must include friendly + branch preview URLs in `TRUSTED_ORIGINS` | Staging origin | Prod origin |

Template: `apps/web/.env.preview.example`. Operator probe: `GET /api/staging-status` (no secrets; reports whether `API_URL` is configured and `/health` is reachable).

Never put `STRIPE_SECRET_KEY`, `XERO_CLIENT_SECRET`, `BETTER_AUTH_SECRET`, or `DATA_KEY` in the **web** project.

Canonical / `metadataBase` use `resolveSiteUrl()` — preview never falls back to the production app URL when `WEB_URL` / `VERCEL_URL` are present.

---

## Environments (do not promote without approval)

1. **Development** — `pnpm --filter @ijp/web dev` → `http://localhost:3000` with local API.  
2. **Preview** — branch deploys from `cursor/master-architecture-prompt-00`; friendly alias `inkjetprint.vercel.app`.  
3. **Staging** — after AWS API exists; point `API_URL` at staging.  
4. **Production** — **blocked**; do not attach `app.inkjetprint.com.au` yet.

---

## CORS / cookies checklist with API

When the staging API is live, set on the **API**:

- `WEB_URL=https://inkjetprint.vercel.app`  
- `TRUSTED_ORIGINS` including:
  - `https://inkjetprint.vercel.app`
  - `https://web-git-cursor-master-architecture-prompt-00-toyukos-projects.vercel.app`
- `BETTER_AUTH_URL` = staging API origin  
- Vercel Preview `API_URL` = staging API HTTPS origin  

See `infra/aws-staging/env.staging.example`.
