# Xero DEMO setup

**Status:** **BLOCKED** — `XERO_CLIENT_ID`, `XERO_CLIENT_SECRET`, and `XERO_TENANT_ID` are empty in local `.env`.  
Code paths exist in `apps/api/src/services/xero.ts`, OAuth callback state verification in `apps/api/src/routes/webhooks.ts`, admin connect URL in `apps/api/src/routes/admin.ts`.

Use the **Xero Demo Company only**. Never connect a live production org from local/staging until Stage gate.

---

## Required environment variables

| Variable | Required | Notes |
|---|---|---|
| `XERO_CLIENT_ID` | Yes | OAuth app client id |
| `XERO_CLIENT_SECRET` | Yes | OAuth secret |
| `XERO_TENANT_ID` | Yes | Demo company tenant GUID |
| `XERO_WEBHOOK_KEY` | Recommended | Intent-to-receive verification |
| `XERO_REDIRECT_URI` | Yes | Default local: `http://localhost:8787/integrations/xero/callback` |
| `XERO_TRACKING_CATEGORY` | Optional | Default `Channel` |
| `XERO_TRACKING_OPTION` | Optional | Default `App` |

Do **not** commit real values. Put them only in `.env` / secret stores.

---

## Configuration steps (when credentials are available)

1. In [Xero Developer](https://developer.xero.com/) create an app for **INKJETPRINT Pty Ltd**.
2. Add redirect URI exactly matching `XERO_REDIRECT_URI`.
3. Scopes used by the app (`XERO_SCOPES` in code):  
   `offline_access accounting.transactions accounting.contacts accounting.settings.read accounting.attachments`
4. Sign into Xero UI → switch to **Demo Company** → note tenant id (Connections / API or after first OAuth).
5. Set env vars locally; restart API (`pnpm --filter @ijp/api dev`).
6. Sign in as **admin** → Admin → Integrations → Connect Xero.  
   - Connect URL must include CSRF `state` stored as `xero_oauth_state`.  
   - Callback must reject missing/expired/mismatched state.
7. Confirm `xeroDemoReadiness()` reports `mode: "demo_ready"` (tokens in `settings.xero_tokens`).

---

## Validation checklist (after credentials)

| Check | How |
|---|---|
| OAuth + state | Connect flow; tamper `state` → 400 |
| Token refresh | Wait for expiry or force refresh path in `accessToken()` |
| Tenant | Requests send `xero-tenant-id: $XERO_TENANT_ID` |
| Product sync | Admin sync items / worker `sync_items` |
| Draft quote | Review-route quote → DRAFT |
| Quote retrieve / PDF | Worker fetch; app emails PDF (Xero has no “email quote” API) |
| Webhook | `XERO_WEBHOOK_KEY` HMAC verification |
| Errors | Rate limit 429 surfaced; missing tokens clear admin message |

Until env is filled, `xeroAppConfigured()` is false and quote Xero workers should no-op / report blockers — leave status **BLOCKED**.

---

## Related code (do not rewrite blindly)

- `apps/api/src/services/xero.ts` — OAuth, API client, readiness  
- `apps/api/src/routes/webhooks.ts` — OAuth callback + webhook  
- `apps/api/src/routes/admin.ts` — `/integrations` connect URL + state persist  
- `apps/api/src/workers/index.ts` — quote / sync jobs gated on readiness  
