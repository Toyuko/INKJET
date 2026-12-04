# Architecture

```
 iPhone / Android (Expo)      Desktop (Tauri, Windows/macOS)       Website + admin (Next.js 16)
   │  Better Auth (Expo cookie)   │  Bearer token in OS keychain        │  same-origin cookie (rewrites /v1, /api/auth)
   │  printer-net module ─┐       │  Rust sockets ─┐                     │
   ▼                      │       ▼                │                     ▼
 ┌──────────────────────────────── API (Hono, Node 26) ───────────────────────────────┐
 │ /api/auth/*  Better Auth (email+password, verification, 2FA, Expo, bearer)         │
 │ /v1/*        loadActor → routes: public, account, sales, printers, console,        │
 │              software, library, team, agents, growth, admin (/v1/admin, staff only)│
 │ /v1/gateway  Site Gateway token auth (status reports only)                          │
 │ /integrations/*  Xero + Stripe webhooks (signature checked)                         │
 └─────────┬───────────────────────┬──────────────────────┬────────────────────────────┘
           ▼                       ▼                      ▼
     PostgreSQL 16           Valkey / Redis          S3 (Sydney) — files, photos,
     (Drizzle schema)        BullMQ queues:          certificates, signed URLs only
                             xero, email, push,
                             documents, rewards,
                             schedule (cron-like)
           ▲
           │ local network only (never through the cloud)
   ANSER printers: TCP 25001 (status, commands), UDP 25002 (scan, set IP by MAC), Web Console http://<ip>/
```

## Who is calling: the actor

`apps/api/src/lib/context.ts` builds an `actor` for every request: public, awaiting approval, customer roles (owner, purchaser, operator), agent, distributor, staff, admin. Every route checks it with `requireBusiness`, `requireCan(actor, "<permission>")`, `requireStaff`, `requireAdmin`. Permissions live in `packages/shared/src/roles.ts` (`can()`), tested.

Users can belong to more than one business; the app sends `x-business-id` to pick one.

## Prices

`POST /v1/prices` → `services/pricing.ts` → `buildQuote()` in `packages/shared/src/pricing.ts`. Order on every quote: customer price → one % voucher per printer → trade-in → referral credit (never on consumables) → freight → GST. Price tables (`price_list`, `price_groups`, `contract_prices`, `quantity_breaks`, `freight_rules`, `block_list`) are admin-only and never joined into public queries.

## Quotes and Xero

Quote requests either auto-price (`route=auto`, standard items under the auto-quote limit) or go to the admin queue (`route=review`). Sending a quote enqueues `xero/send_quote`: create or update the Xero quote as SENT, fetch the PDF, email it, push "Your quote is ready". Accepting records name, position, PO and payment choice, then `xero/invoice` raises the invoice. Payments come back by Xero webhook or Stripe webhook.

## Files

Uploads: `POST /v1/uploads/presign` → the app PUTs straight to S3. Keys include the user id, and every route that accepts a key checks `ownsUploadKey`. Downloads are signed URLs (10 minutes by default). Agent PDFs are watermarked on the fly; unbranded brochures never are.

## Background jobs

`apps/api/src/workers/index.ts`: Xero sync, email, push (marketing capped per week), warranty certificates (pdf-lib), loyalty/commission/referral maths, and the scheduler — YouTube refresh, Xero items, gateway watch (offline alerts), quote follow-ups, trial reminders, warranty reminders (incl. extension ending → trade-in offer), voucher expiry, history pruning, campaigns (push to opted-in app users, email to confirmed mailing-list subscribers only).

## Notifications

One `notify(userIds, code, vars)` call → in-app inbox row + Expo push (phones) + email where the template says so. Templates come from the workbook's Notifications tab (`N001…`) plus v3 additions in `packages/db/src/seed/seed.ts` (`N042…N050`). The desktop app polls the inbox and shows Windows/macOS notifications. Marketing messages only go to people who opted in.

## Desktop specifics

Tauri commands in `apps/desktop/src-tauri/src`: `net.rs` (UDP broadcast, TCP request returning one full ADU, ARP table, port check), `wifi.rs` (join `NEX-<MAC>` and go back), `sys.rs` (PC specs for the Xonnect check, Xonnect/Net Commander detection), `download.rs` (resumable downloads with progress), `lib.rs` (keychain secrets, Site Gateway timer, Web Console windows — private IPs and localhost only, with no access to app commands).
