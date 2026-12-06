# WEBSITE STAGE 1A REPORT

**Date:** 6 December 2026  
**Branch:** `cursor/website-completion-stage-1a-1b`  
**Base HEAD (pre-commit):** `7960af0a1b94d65693105656ce7785142f802ac1`  
**Deployed:** Nothing new deployed in this run. Live reference remains https://inkjetprint.vercel.app/

## Stage 1A website acceptance

| Criterion | Result |
| --- | --- |
| Public pages (home, catalogue, services, downloads, support, about, contact, agent) | **PASS (code + live preview for public)** |
| Registration / sign-in / verify email UX | **PASS (code)** — inbox Gate D **BLOCKED** |
| Business onboarding on web | **PASS (code)** — ABR live **BLOCKED** (soft-fail) |
| Customer portal quotes / RFQs / support | **PASS (code)** |
| Quote request → staff review path | **PASS (code)** — Xero draft **BLOCKED** without DEMO secrets |
| PO / RFQ uploads | **PASS (code)** — storage depends on R2/presign config |
| Staff quote queue (admin) | **PASS (existing + retained)** |
| Price privacy on public pages | **PASS (tests + live catalogue check)** |
| Downloads access controls | **PARTIAL** — portal + API present; SDS/assets incomplete |
| Agent apply / leads / referral kit | **PASS (code)** |

## Completed on this branch (1A-relevant)

- Customer portal depth (quotes accept UI, RFQs, team, sites, printers, downloads, settings, onboarding)
- Password reset pages
- Privacy/Terms interim + sitemap
- Product request-quote for approved accounts
- API tsc fixes (youtube redis set, empty-module exports)
- Earnings `baseCents` strip (also 1B-relevant)

## Blocked (1A)

- Xero DEMO quote creation proof (B1)
- ABR GUID live lookup (B3)
- Resend Gate D verification click (B4)
- Neon migrate before staging API deploy of order uniqueness (B5 — 0003)
