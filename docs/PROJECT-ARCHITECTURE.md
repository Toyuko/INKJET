# Project architecture — INKJETPRINT

**Controlling specification:** App Plan v3.1 (4 December 2026)  
**Related:** `docs/ARCHITECTURE.md` (v3.0 system notes — retained), `docs/TECHNICAL-AUDIT.md`

This document is the coordination architecture for parallel development. Where it conflicts with older docs, **v3.1 wins**.

---

## 1. Product shape

One platform, four client surfaces, one backend, one database:

| Surface | Path | Stack |
|---|---|---|
| Customer + agent mobile | `apps/mobile` | Expo SDK 58, RN 0.88, Expo Router, EAS |
| Public web + customer portal + admin | `apps/web` | Next.js 16 App Router |
| Desktop (Printer Console, Site Gateway, software) | `apps/desktop` | Tauri 2.12, Rust, React, Vite |
| API + workers | `apps/api` | Node 26, Hono, BullMQ |
| Schema / seed | `packages/db` | PostgreSQL 16, Drizzle |
| Shared business rules | `packages/shared` | TypeScript |
| ANSER protocol | `packages/protocol` | NexGen V2.3.1 |
| Typed HTTP client | `packages/api-client` | Used by all clients |

---

## 2. System context

```
 iPhone / Android (Expo)      Desktop (Tauri)              Website + admin (Next.js 16)
   Better Auth (Expo)           Bearer in OS keychain        Same-origin cookie (/v1, /api/auth)
   printer-net (local)          Rust sockets (local)         proxy.ts rewrites
                \                     |                        /
                 \                    |                       /
                  v                   v                      v
            ┌──────────── API (Hono) — /api/auth, /v1/*, /v1/gateway, /integrations/* ────────────┐
            │  loadActor → requireUser / requireBusiness / requireCan / requireStaff / requireAdmin │
            └─────────┬───────────────────────┬──────────────────────┬────────────────────────────┘
                      v                       v                      v
                PostgreSQL 16            Valkey / Redis           S3 (Sydney / MinIO)
                Drizzle schema           BullMQ queues            Signed URLs only
                                         xero, email, push,
                                         documents, rewards,
                                         schedule
                      ^
                      │ local network ONLY — never through the cloud
               ANSER printers: TCP 25001, UDP 25002, Web Console http://<ip>/
```

---

## 3. Authentication and actor model

- **Auth provider:** Better Auth (`apps/api/src/auth.ts`) — email/password, verification, reset, 2FA, Expo cookie, bearer for desktop.
- **Actor:** `apps/api/src/lib/context.ts` builds `Caller` on every `/v1/*` request.
- **Multi-business:** clients send `x-business-id` to select membership.
- **Roles:** `public`, `awaiting_approval`, `operator`, `owner`, `purchaser`, `agent`, `distributor`, `staff`, `admin` (`packages/shared/src/roles.ts`).
- **Capabilities:** `can(actor, capability)` — apps hide UI only; server enforces.

Gateway devices authenticate with a gateway token on `/v1/gateway/*`, not a user session. Webhooks verify their own signatures.

---

## 4. Pricing and commerce

1. Catalogue endpoints return products **without prices**.  
2. `POST /v1/prices` → `services/pricing.ts` → `buildQuote()` in `@ijp/shared`.  
3. Order of adjustments: customer price → one % voucher → trade-in → referral credit (never on consumables) → freight → GST.  
4. Consumables discounts blocked except: video ink voucher, **approved allocated-company discount** (v3.1), **agent campaign free-cartridge voucher** (v3.1).  
5. Quotes route `auto` or `review`. Xero holds money-side documents; app holds attribution, rewards, chat.  
6. **v3.1:** before creating any quote (auto or review), run **area check** (§14.12). Allocated hardware/machine/service quotes are never automatic; consumables reorders for allocated companies proceed and credit the agent.

Stripe holds cards; PostgreSQL stores payment method metadata only.

---

## 5. Printer ecosystem

| Concern | Rule |
|---|---|
| Identity | Wi-Fi MAC unique per business; synced list on all devices |
| Soft AP | `NEX-<MAC>`; Web Console often `http://192.168.83.1` |
| Protocol | `@ijp/protocol` — reuse; validate on hardware |
| Start/Stop | Local device only; `canControlPrinters`; every command logged |
| Site Gateway | Status upload only; never issues control commands |
| Cloud | Never start/stop a printer |

---

## 6. Agent commercial system (v3.1)

Priority for attribution when a new enquiry arrives:

1. Approved allocated company  
2. Registered lead  
3. Existing INKJETPRINT customer  
4. Active enquiry pin  
5. Active campaign area  
6. House enquiry  

Allocated company takes precedence over referral links, pins and campaigns. Pins/campaigns **never** take an existing customer (decision 69). Only an approved allocation moves an existing customer to an agent.

Private **Area Map** is admin-only. Agents see only their own protected areas.

---

## 7. Background processing

Queues (Valkey/Redis + BullMQ): `xero`, `email`, `push`, `documents`, `rewards`, `schedule`.

Jobs must be retryable, idempotent and observable. Marketing push capped (default 2/user/week). Campaign emails only to confirmed mailing-list subscribers.

---

## 8. Files and downloads

- Upload: `POST /v1/uploads/presign` → client PUT to S3; keys include user id; `ownsUploadKey` enforced.  
- Download: short-lived signed URLs; audience/tier/model checks on server.  
- Agent confidential PDFs watermarked; unbranded brochures stay clean.

---

## 9. Integration contracts (summary)

Full detail: `docs/API-INTEGRATION-STANDARDS.md` and `docs/SHARED-DATA-CONTRACTS.md`.

Non-negotiable:

- Shared types from `@ijp/shared` / `@ijp/api-client`  
- Shared schema from `@ijp/db` — Agent 01 merges migrations  
- No alternate auth, pricing, or commission engines  
- Error JSON: `{ message, code? }` via Hono `HTTPException` / `PricingRuleError`  
- OpenAPI to be maintained alongside Hono routes (Agent 01)

---

## 10. Environments

| Env | Purpose |
|---|---|
| Local | Docker Compose: Postgres 16, Valkey, MinIO, Mailpit |
| Staging | Full stack; Xero **demo** company; Stripe **test** mode |
| Production | INKJETPRINT Pty Ltd–owned accounts only; never test against live Xero |

---

## 11. Conflict resolution

1. App Plan **v3.1**  
2. This architecture + ownership docs  
3. Existing working code (prefer reuse)  
4. Open items → `docs/OUTSTANDING-DECISIONS.md` (never silent assumption)
