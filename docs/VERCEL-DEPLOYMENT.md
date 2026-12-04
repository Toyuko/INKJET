# Vercel deployment (Next.js web + admin)

**Status:** Preview **live** on Vercel (PROMPT 14). **No production domain**; **no production deploy**.  
App: `apps/web` (Next.js 16). Monorepo: pnpm + Turborepo.  
Vercel project: `toyukos-projects/web` · Root Directory `apps/web` · Node `26.x` · GitHub `Toyuko/INKJET` · Production branch `main`.  
Stable preview alias (coordination branch):  
https://web-git-cursor-master-architecture-prompt-00-toyukos-projects.vercel.app  
Preview SEO: `robots.ts` + layout `robots` + `X-Robots-Tag` disallow indexing unless `VERCEL_ENV=production`.  
SSO deployment protection **disabled** so the preview URL is shareable (still noindex).

---

## Project layout relevant to Vercel

| Path | Role |
|---|---|
| `apps/web` | Next.js app (public site, `/account`, `/admin`, `/embed`) |
| `packages/shared`, `packages/api-client` | Workspace deps — must be built/resolved in install |
| `turbo.json` | `build` outputs `.next/**` |
| `apps/web/vercel.json` | Framework settings for this app (see repo) |

API (`apps/api`) is **not** intended to run on Vercel — it belongs on long-running Node (AWS ECS staging plan).

---

## Recommended Vercel project settings

Create a Vercel project linked to GitHub `Toyuko/INKJET` (approval to connect is separate from this doc).

| Setting | Value |
|---|---|
| Root Directory | `apps/web` |
| Install Command | `cd ../.. && pnpm install --frozen-lockfile` |
| Build Command | `cd ../.. && pnpm --filter @ijp/web build` |
| Output | Next.js default (`.next`) |
| Node.js | **26.x** |
| Ignored build step | Optional: skip if only `apps/api` / desktop change |

### Environment matrix

| Variable | Preview | Staging | Production |
|---|---|---|---|
| `WEB_URL` | Preview URL | `https://staging-app.inkjetprint.com.au` (TBD) | `https://app.inkjetprint.com.au` (TBD — not attach yet) |
| `API_URL` / public API base used by web | Staging API | Staging API | Prod API |
| `NEXT_PUBLIC_*` equivalents as used in `apps/web/src/lib` | Match API | Match API | Match API |
| Auth-related origins | Must include preview origin in API `TRUSTED_ORIGINS` | Staging origin | Prod origin |

Never put `STRIPE_SECRET_KEY`, `XERO_CLIENT_SECRET`, `BETTER_AUTH_SECRET`, or `DATA_KEY` in the **web** project unless a server route truly needs them — prefer API-only secrets.

---

## Environments (do not promote without approval)

1. **Development** — `pnpm --filter @ijp/web dev` → `http://localhost:3000` with local API.  
2. **Preview** — PR / branch deploys from `cursor/master-architecture-prompt-00` (or feature branches). Point `API_URL` at staging API when it exists.  
3. **Staging** — stable alias; Sydney-friendly users; demo Xero / Stripe test only.  
4. **Production** — **blocked** until Stage gate; do not attach `app.inkjetprint.com.au` in this phase.

---

## Build smoke (local parity)

```bash
# Unset NODE_ENV=development if present — Next build rejects it
pnpm --filter @ijp/web build
pnpm --filter @ijp/web start
```

---

## CORS / cookies checklist with API

When preview URL changes, update API:

- `WEB_URL`  
- `TRUSTED_ORIGINS` (comma-separated)  
- Better Auth `trustedOrigins` (derived from env)

Otherwise browser sessions from Vercel preview will fail CORS/credential checks.
