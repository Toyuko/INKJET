# Known issues and blockers

**Date:** 5 December 2026  
**Branch:** `cursor/autonomous-prompts-27-29`  
**Release call:** NOT READY — CRITICAL BLOCKERS

## Critical (owner or external)

| ID | Blocker | Why it blocks a pilot |
| --- | --- | --- |
| B1 | Xero DEMO secrets + OAuth | Quotes/invoices are not proven against a ledger |
| B2 | Stripe test keys + webhook secret | No payment proof; live keys must stay off |
| B3 | `ABR_GUID` | ABN lookup is checksum-only |
| B4 | Resend Gate D inbox verification | Accounts can remain unverified |
| B5 | Neon migrations `0003` (orders unique) and `0004` (agent v3.1) not applied | Deploying this branch before migrate will break quote pricing (`agent_allocations` query) and unique-index assumptions |
| B6 | No physical ANSER printer | Console discovery and local start/stop unproven |
| B7 | NexLink/Xonnect/Net Commander binaries not in repo | Download URLs must not be invented |
| B8 | MSVC `link.exe` missing; no Mac host | Desktop installers not built |
| B9 | ABS postcode boundaries not supplied | Area Map has no polygons |
| B10 | EAS device builds not run | Mobile store submission not ready |

## Product / legal (do not invent)

- Warranty wording, agent agreement, care-guide PDF page 7, Google review URL, spare-parts policy (existing decision log).
- Campaign “registered state” needs an official postcode-to-state table.
- Qualifying machine sale before any campaign cartridge voucher.

## Engineering debt (non-blocking for the call above, still open)

- Push, rewards, and schedule Cloudflare queues still ack without full handlers.
- Staff 2FA enforcement flag default off.
- Some admin routes are not area-gated (see Stage 1A inventory).
- `tsc` reports existing errors in `apps/api/src/services/youtube.ts` and `src/shims/empty-module.ts`.
- Web responsive 360/390 not rechecked in a browser this run.

## Explicitly not done

- No merge to `main`.
- No production Worker, DNS, domain purchase, or AWS.
- No live charges, no marketing sends, no bank-detail storage, no automatic payouts.
