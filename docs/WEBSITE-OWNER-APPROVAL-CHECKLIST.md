# WEBSITE OWNER APPROVAL CHECKLIST

**Date:** 6 December 2026  
**Branch:** `cursor/website-completion-stage-1a-1b`

Tick when decided or supplied. Do not invent answers.

## Credentials / infrastructure

- [ ] Supply Xero DEMO org credentials + OAuth for staging Worker
- [ ] Supply Stripe **test** keys + webhook signing secret
- [ ] Supply `ABR_GUID` for ABN Lookup
- [ ] Approve Resend Gate D inbox verification send/click
- [ ] Approve applying Neon migrations `0003` and `0004` on **staging**
- [ ] Confirm staging Vercel `API_URL` / `WEB_URL` values

## Legal / content (do not invent)

- [ ] Lawyer review of Privacy, Terms, warranty, trial, agent agreement (decisions 29, 52, 72)
- [ ] Confirm interim `/privacy` and `/terms` pages are acceptable until lawyer copy
- [ ] Cartridge Care Guide page 7 wording (decision 49)
- [ ] SDS documents from ANSER (decision 22)
- [ ] Missing product image assets (25)
- [ ] Real App Store / Play listing IDs (replace placeholders)
- [ ] YouTube channel handle / API key (decision 4)

## Product rules still Open

- [ ] Decisions 58–71 agent commercial rules confirmation (seeded defaults in code)
- [ ] Decision 60: show “Your agent” card to allocated customers
- [ ] Decision 8: auto quote limit confirmation
- [ ] Spare-parts end-customer policy (decision 31)

## Release gates

- [ ] Authenticated staging E2E signed off
- [ ] Xero demo quote lifecycle verified
- [ ] Stripe test accept path verified
- [ ] Price-leak scrape on staging green
- [ ] Explicit approval to push branch / open PR
- [ ] Explicit approval before any production deploy (not requested)
