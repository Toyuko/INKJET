# PROMPT 27 — Printer, support and desktop report

**Date:** 5 December 2026  
**Branch:** `cursor/autonomous-prompts-27-29`  
**Spend:** AUD $0 · no AWS · no production deploy · no fabricated printer data or installers

### Verdict

Printer Console, NexLink selection, Xonnect checks, Site Gateway status, and support tickets **already existed**. This phase confirmed cloud control stays local-only, wired the **documents queue** so warranty PDFs can be generated on Cloudflare (not only BullMQ), and added hardware-independent tests.

Physical printer tests, signed installer files, and the Windows desktop linker are **BLOCKED**.

---

## Completed (code already present, verified)

| Area | Evidence |
| --- | --- |
| Printer registration, serial, business ownership, warranty rules | `routes/printers.ts`, `warrantyFor` tests |
| Console save by MAC, status snapshots, alarm → team context | `routes/console.ts`, `packages/protocol` |
| Local start/stop authorisation only | `POST /console/printers/:id/authorize` returns a ticket to the **device**. API never opens `192.168.83.1` and never sends protocol bytes. |
| Web Console URL | Shared `SOFT_AP_IP` = `192.168.83.1` for the phone/desktop WebView, not the Worker |
| NexLink 64-bit V2 / 32-bit V1 / unsupported | `nexLinkFor()` + `POST /v1/software/nexlink` re-checks before any download record |
| Xonnect Windows check + port 25100 | `xonnectCheck` + desktop `xonnect_status` |
| Site Gateway status-only | `GATEWAY_REPORT_SECONDS` default 60 (allowed 30s–15m in product docs); offline after 300s |
| Support tickets + attachments | Existing support routes (private keys) |

## Added this phase

| Change | Where |
| --- | --- |
| Documents queue consumer | `workers/document-jobs.ts`, `cf-entry.ts` `processDocumentJob`, `wrangler.toml` consumer `ijp-inkjetprint-documents` |
| Static tests | `apps/api/test/prompts-27-29.test.ts` |

## Not done (honest)

| Item | Status |
| --- | --- |
| Physical ANSER discovery, start/stop, alarms | **BLOCKED** — no printer in this environment. Not simulated as pass. |
| NexLink / Xonnect / Net Commander installer bytes and checksums | **BLOCKED** — filenames are documented; files are not in the repo and were not invented |
| Tauri Windows build | **BLOCKED** — `link.exe` (MSVC) not on this machine. No paid build service. |
| Tauri Mac build | **BLOCKED** — not a Mac host |
| Push / rewards / schedule queue consumers | Still log-and-ack except xero, email, documents |
| Staging deploy of the documents consumer | **Not deployed** this run (see Prompt 29). Code is local on the branch. |

## Security

Cloud routes cannot start or stop a printer. Command uploads are an audit log from an authorised device after the fact. Gateway tokens stay separate from user sessions.

## Tests

- `@ijp/shared` **39/39** pass (includes NexLink, Xonnect, MAC, console permission).
- API suite **64/64** pass, including the new printer/cloud-control cases.
- Protocol byte tests remain in `packages/protocol` (not re-run against hardware).
