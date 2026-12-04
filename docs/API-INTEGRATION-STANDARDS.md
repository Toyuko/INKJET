# API integration standards

**Owner:** Agent 01 (maintenance) · **Consumers:** Agents 02–08  
**Base URL (local):** `http://localhost:8787`  
**Version prefix:** `/v1`

---

## 1. Route map

| Mount | Purpose | Auth |
|---|---|---|
| `GET /health` | Liveness | None |
| `/api/auth/*` | Better Auth | Auth handlers |
| `/v1/*` | Application API | `loadActor` on every request |
| `/v1/gateway/*` | Site Gateway | Gateway token (not user session) |
| `/v1/admin/*` | Staff/admin | Staff/admin actor |
| `/integrations/*` | Xero + Stripe webhooks | Signature verification |

Current route modules: `public`, `account`, `sales`, `printers`, `console`, `software`, `library`, `team`, `agents`, `growth`, `admin`, `webhooks`.

---

## 2. Actor and headers

Clients must send:

| Header | When |
|---|---|
| `Cookie` / Better Auth session | Web + mobile Expo session |
| `Authorization: Bearer <token>` | Desktop (and any bearer clients) |
| `x-business-id` | User belongs to multiple businesses |
| `Content-Type: application/json` | JSON bodies |

Server builds `Caller` (`apps/api/src/lib/context.ts`). Routes use:

- `requireUser`  
- `requireBusiness`  
- `requireApproved`  
- `requireCan(actor, capability)`  
- `requireStaff` / `requireAdmin`  

Frontend permission checks are UX only.

---

## 3. Error shape

```json
{ "message": "Human-readable Australian English.", "code": "OPTIONAL_CODE" }
```

- `HTTPException` → status + message (+ `code` when `cause` is a string)  
- `PricingRuleError` → `400` with `code`  
- Unknown → `500` with support phone copy  
- `404` → `{ "message": "Not found" }`

Do not return stack traces or SQL errors to clients.

---

## 4. Price privacy

| Allowed | Forbidden |
|---|---|
| `POST /v1/prices` for permitted actors | Prices on catalogue, share, embed, gallery, push payloads, public HTML/JSON/metadata |
| Admin pricing CRUD under `/v1/admin` | Joining `price_list` / contract tables into public queries |

Rate-limit get-my-price and quote requests (default 10/day/account — configurable). First quote for a new account always reviewed.

---

## 5. Idempotency and webhooks

| Event | Requirement |
|---|---|
| Quote accept + Stripe charge | Idempotency key; atomic status transition (pending → accepted) |
| Stripe / Xero webhooks | Verify signature; dedupe by event id; safe retries |
| BullMQ jobs | Idempotent handlers; include business/resource ids in job payloads |
| Gateway reports | Token-scoped; upsert status by printer/MAC |

---

## 6. Uploads and downloads

1. `POST /v1/uploads/presign` → temporary PUT URL  
2. Object key must include user id; mutating routes call `ownsUploadKey`  
3. Downloads: signed GET URLs (short TTL); re-check audience/model on every issue  

Private files must not be permanently guessable or indefinitely reusable via forwarded URLs.

---

## 7. Area check hook (v3.1 — required before quote create)

Every quote/get-my-price/RFQ path that can create commercial documents must call the area-check service:

**Priority:** allocation → lead → existing customer → pin → campaign → house.

| Match | Behaviour |
|---|---|
| Allocated company + hardware/machine/service | Block auto quote; queue for agent; show do-not-quote |
| Allocated + consumables reorder | Proceed; credit agent |
| Pin/campaign match | Staff contact agent (1 business day, decision 68) before quoting |
| Existing customer vs pin/campaign | Never transfer (decision 69) |

Log every decision in `area_checks`.

---

## 8. Agent data isolation (v3.1)

| Actor | May access |
|---|---|
| Agent | Own leads, pins, campaigns, allocations, earnings |
| Customer | Never agent activity endpoints |
| Staff | Assigned work + allocation flags |
| Admin | Area Map, payouts, overrides (logged) |

No customer or agent endpoint may return another agent’s pins, campaign areas, or Area Map data.

---

## 9. OpenAPI

- Maintain OpenAPI alongside Hono routes (Agent 01).  
- Shared request/response types live in `@ijp/shared` or generated client types in `@ijp/api-client`.  
- Breaking changes require tracker note + coordinated client updates (02/03/05/07/08).

---

## 10. CORS and trusted origins

Allowed origins: `WEB_URL`, Tauri localhost variants, `TRUSTED_ORIGINS`. Credentials enabled. Allowed headers include `authorization` and `x-business-id`.

Embed framing allowed only for `/embed` (web `proxy.ts` / security headers).

---

## 11. Versioning

- Current: `/v1`  
- Additive fields preferred  
- Removals require a new version or coordinated release note in the tracker
