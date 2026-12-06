# Mobile client demo — progress

**Branch:** `cursor/mobile-client-demo-ready`  
**Base:** `cursor/website-completion-stage-1a-1b`  
**Updated:** 6 December 2026  
**Overall status:** READY WITH DOCUMENTED LIMITATIONS

## Objective

Bring `apps/mobile` to a polished, client-demonstrable companion of https://inkjetprint.vercel.app/ using the staging API, real catalogue data, and honest handling of blocked integrations.

## Phase checklist

| Phase | Focus | Status |
|------:|-------|--------|
| 1 | Audit + inventories | Done |
| 2 | Design system polish | Done (Banner, Skeleton, Toast, keyboard-safe Screen, pull-to-refresh) |
| 3 | Home + five tabs | Done |
| 4 | Shop + price security | Done (contract tests + existing API privacy suite) |
| 5 | Auth + onboarding | Done (existing Better Auth; pending-approval clarity) |
| 6 | Quote cart | Done (AsyncStorage persistence + remove + honest status) |
| 7 | My Printers | Done (empty state + registration path; Console native caveat) |
| 8 | Support | Done (empty ticket state + offline guides) |
| 9 | Downloads / video | Implemented untested (existing screens) |
| 10 | Account / team | Done (permissions + pending approval) |
| 11 | Notifications | Partial — UI + token register; blocked without EAS project ID |
| 12 | Agent experience | Done for Stage 1A; Stage 1B labelled Coming soon |
| 13 | Demo environment docs | Done |
| 14 | Native (camera/QR/deep links) | Partial — App Link paths expanded; AASA/assetlinks not verified |
| 15 | Testing | Partial — contract tests + typecheck; device E2E still owner-run |
| 16 | Build / handover docs | Done — config ready; store IDs / EAS project still owner actions |

## Critical journeys

| Journey | Ready? | Notes |
|---------|--------|-------|
| A New customer | Yes* | Needs staging API + email delivery |
| B Quote request | Yes* | Cart persists; Xero draft needs staging Xero |
| C Printer registration | Yes* | Needs auth + upload storage |
| D Support | Yes | Error lookup + Care Guide offline |
| E Account | Yes | Sign-out, permissions, mailing list |

\*Verified in code against API contracts; device dry-run against staging still required before client day.

## This branch’s code changes (summary)

- Persist quote cart in AsyncStorage (`src/lib/cart.ts`)
- Home: logo, printers/quotes summaries, contact, cart quick action, skeletons
- UI kit: RefreshControl, KeyboardAvoiding, Banner, Skeleton, Toast, price copy
- Account pending-approval + permission cards
- Support empty ticket state
- Android App Link path prefixes for `/join/`, `/r/`, `/s/`
- Price-security contract tests under `apps/mobile/test`
- Agent Stage 1B “Coming soon” section
- Full demo documentation set under `docs/`

## Do not claim

- Full Stage 1A/1B completion
- Production push, payments, or real customer transactions
- Working Expo push without `EAS_PROJECT_ID`
- SoftAP Printer Console inside Expo Go
