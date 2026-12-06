# WEBSITE KNOWN ISSUES AND BLOCKERS

**Date:** 6 December 2026  
**Branch:** `cursor/website-completion-stage-1a-1b`

## Critical external blockers

| ID | Issue | Impact |
| --- | --- | --- |
| B1 | Xero DEMO secrets missing | Cannot verify draft quotes / invoices / paid sync |
| B2 | Stripe test keys + webhook missing | Cannot verify card/BECS accept path |
| B3 | `ABR_GUID` missing | ABN Lookup soft-fails; checksum-only |
| B4 | Resend Gate D pending | Email verification inbox unproven |
| B5 | Neon `0003`/`0004` not applied | Staging deploy of agent-v31/orders uniqueness unsafe |

## Website-specific open items

| ID | Issue | Notes |
| --- | --- | --- |
| W1 | Stripe.js not on web | Cannot add new cards in browser; use app or saved methods |
| W2 | Invite emails not sent | Team invite returns shareable link only |
| W3 | Printer register camera flow | Web lists printers; full register remains app-first |
| W4 | Pin delete / discount-request list APIs | Not implemented |
| W5 | 25 catalogue images missing | Content |
| W6 | SDS / some download binaries missing | Do not invent URLs |
| W7 | App Store / Play placeholder IDs | Home store badges |
| W8 | Staff 2FA enforcement default off | Owner enables after enrol |
| W9 | ABS postcode polygons | Area Map postcode table only |
| W10 | Spec PDF not in repo | Work from encoded v3.1 artefacts |
| W11 | Changes uncommitted | Awaiting owner commit/push authorization |

## Explicit non-actions this run

- No merge to `main`
- No production deploy / DNS / paid services
- No real customer charges or marketing campaigns
- No mobile/desktop feature branches merged
