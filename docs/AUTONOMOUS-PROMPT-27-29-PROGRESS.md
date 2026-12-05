# Autonomous Prompts 27–29 progress

**Status:** Safe work finished. Release call recorded. Not production-ready.

**Branch:** `cursor/autonomous-prompts-27-29`

## Done

- Phase 27: documents queue processor, cloud-control static tests, report.
- Phase 28: additive v3.1 schema/API/admin page, integer commission helpers, area-check resolver wired into pricing, report.
- Phase 29: API tests 64/64, shared tests 39/39, readiness report, runbook, blockers, owner checklist.

## Not done (by design)

- Neon migrate, Worker deploy, browser viewport pass, EAS, Tauri link, hardware, Xero/Stripe/ABR secrets.
- Commit/push only if the operator asks; this file records the tree state either way.

## Next task if resumed

Apply `0004` on staging Neon, then deploy the Worker, then rerun quote create to confirm empty area-check still returns house/proceed.
