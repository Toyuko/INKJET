# Build status — v3.0 handover (9 November 2026)

**Legend:** ✅ written and checked (tests or syntax/type checks in the build environment) · 🟡 written, needs real accounts/devices to finish · ⬜ not started (Stage 2 or later)

The code was written without network access to npm/crates, so nothing has been installed or run end-to-end yet. First job: `pnpm install`, `npx expo install --fix`, `cargo check` in `apps/desktop/src-tauri`, `pnpm typecheck`, and fix whatever version drift shows up.

## packages
| Area | Status | Notes |
|---|---|---|
| `@ijp/shared` rules: roles/permissions, pricing order, rewards & loyalty, commission, MAC/IP helpers, printer status, NexLink/Xonnect checks, **warranty (7 years / 12-month extension)**, error-code lookup | ✅ | 22 tests pass |
| `@ijp/protocol` ANSER NexGen V2.3.1 frames, CRC-16/MODBUS, commands, `AnserClient` | ✅ | 13 byte-exact tests pass. Needs a test against a real SPH (decision 39) |
| `@ijp/db` Drizzle schema (auth, core, catalogue, sales, equipment, engage incl. mailing list), seed, asset upload | 🟡 | Run `db:generate` to create the first migration. Seed data from the v2.0 workbook |
| `@ijp/api-client` typed client + gateway client | ✅ | |

## apps/api
| Area | Status | Notes |
|---|---|---|
| Better Auth (email/password, verification, 2FA, Expo, bearer) | 🟡 | Needs SMTP for verification emails |
| Catalogue (no prices), ABN Lookup, error codes, share and referral links | 🟡 | ABR GUID needed |
| Prices, quotes (auto/review), get-my-price, accept with PO, decline, re-request, RFQs, trials, trade-ins | 🟡 | Test against the Xero demo company |
| Xero: contacts, quotes as SENT + PDF, invoices, attachments, payments, items sync, webhook | 🟡 | Xero app + demo company |
| Stripe: SetupIntent, saved methods, off-session charge, webhooks | 🟡 | Stripe test keys |
| Printers: register (serial + label photo, warranty preview, 12-month extension), QR, detail, firmware | ✅ code / 🟡 run | |
| Printer Console, Site Gateway (token auth, config, report, offline alerts) | ✅ code / 🟡 run | |
| Software: NexLink decision + signed link, Xonnect check + link, Net Commander, firmware | 🟡 | ANSER's OK to host files (decision 41) |
| Library: downloads with access rules + watermark, share, watch (YouTube), gallery, videos, rewards | 🟡 | YouTube key, `assets:upload` |
| Team requests + chat (private), support tickets | 🟡 | Chat is built in (Postgres + push). Swap for Stream/Sendbird if Toy prefers |
| Agents: apply, dashboard, leads with protection/conflicts, commissions, news | 🟡 | |
| Growth: mailing list (double opt-in), agent website kit + enquiries | ✅ code / 🟡 run | SMTP |
| Admin API: approvals, quotes, RFQs, customers, products/pricing, documents, videos, equipment/QR sheets, fleet, installed base, support, rewards, vouchers, commissions, campaigns, mailing list, staff, audit, integrations, reports | ✅ code / 🟡 run | |
| Workers: Xero, email, push, documents (warranty certificate), rewards, scheduler | 🟡 | |

## apps/mobile (Expo SDK 58)
| Area | Status | Notes |
|---|---|---|
| Navigation, sign-in/up with ABN, tabs (Home, Shop, My Printers, Support, Account) | 🟡 | Needs a dev build |
| Shop, product, get my price, quotes (accept with PO + payment), RFQ, trial, trade-in, spare parts | 🟡 | Stripe PaymentSheet wiring to finish with test keys |
| My Printers, **register (serial + label photo + test print for the extension)**, QR tags | ✅ code / 🟡 device | |
| Printer Console: saved list, connect (printer Wi-Fi or site), check all, Web Console, start/stop with permission, gateways | 🟡 | `printer-net` native module needs device testing, iOS entitlements |
| Support: care guide (native), error lookup, downloads, report, NexLink/Xonnect software screen | 🟡 | |
| Team, chat, inbox, rewards, video upload, watch | 🟡 | |
| Agent portal: dashboard, leads, **website kit** | 🟡 | |
| Account: business, team permissions, payments, share status, **email updates switch, rate us on Google, share the app**, delete account | 🟡 | |
| Push token registration | 🟡 | EAS project + `EXPO_ACCESS_TOKEN` |

## apps/desktop (Tauri 2.12)
| Area | Status | Notes |
|---|---|---|
| Rust: sockets, ARP, Wi-Fi join/restore (netsh / networksetup), PC specs, Xonnect/Net Commander detection, resumable download, keychain, gateway timer, Web Console windows | 🟡 | Parses cleanly (rustfmt); `cargo check` needs crates online |
| Sign-in (bearer token in keychain, 2FA) | 🟡 | |
| Printers: saved list, scan, check, Web Console, add by MAC/Wi-Fi name | 🟡 | |
| Site Gateway: set up, watch list, shift hours, start with Windows, activity log | 🟡 | |
| Xonnect auto PC check → download → install → open; Net Commander; NexLink QR; firmware | 🟡 | |
| Downloads; desktop notifications (inbox → Windows/macOS); email updates switch | 🟡 | |
| Code signing, notarisation, auto-updater | ⬜ | Decision 48 |

## apps/web (Next.js 16)
| Area | Status | Notes |
|---|---|---|
| Public: home (+ mailing list form), sign in/up, product page (no prices), referral, share, invite, QR fallback, NexLink, agent apply, mailing-list confirm/unsubscribe, **agent showcase `/embed/<code>`** | ✅ code / 🟡 run | |
| Customer `/account`: quotes, printers, gateways | 🟡 | Ordering stays in the app |
| Admin: all pages listed in the README | ✅ code / 🟡 run | |
| `proxy.ts` gate, rewrites to the API, security headers (framing allowed only for `/embed`) | 🟡 | |
| `.well-known` (AASA / assetlinks) | 🟡 | Fill Apple Team ID and the EAS signing SHA-256 |

## Not built (Stage 2+)
Subscriptions and memberships (INKJETPRINT Care), scheduled replenishment, in-app NPS feedback, application finder, CIJ/TTO calculator, partner marketplace, white-label brochure builder, distributor tools, RCTIs, NZ, ink-usage trends, firmware over Wi-Fi, assistant.
