# DESKTOP TEST RESULTS

**Date:** 5 December 2026  
**Branch:** `cursor/desktop-app-windows-macos`  
**Host:** Windows 10.0.26300 (PowerShell)

Legend: **PASS** · **PARTIAL** · **BLOCKED** · **NOT STARTED** · **NOT TESTED**

---

## Automated

| Suite | Result | Detail |
|---|---|---|
| `@ijp/desktop` TypeScript (`tsc --noEmit`) | PASS | |
| `@ijp/desktop` unit tests | PASS | 7/7 (`test/desktop-helpers.test.ts`) |
| `@ijp/shared` tests | PASS | 39/39 (incl. MAC, Xonnect, NexLink, console permission) |
| Rust `cargo check` (desktop) | BLOCKED | `linker link.exe not found` |
| Rust unit tests | NOT TESTED | Blocked by linker |
| Tauri build Windows | BLOCKED | Same linker |
| Tauri build macOS | NOT TESTED | No Mac runner |
| API integration (live) | NOT TESTED | No staging session in this run |
| Lint (dedicated desktop eslint) | NOT STARTED | Repo uses tsc; no separate desktop eslint config |

### Desktop unit coverage this phase

- MAC / NEX SSID / ARP parse / Web Console URL  
- Gateway interval clamp + shift hours  
- Download URL allowlist + name sanitise  

---

## Feature matrix (honest)

| Area | Result |
|---|---|
| Authentication UI | PASS (code) / NOT TESTED (live API) |
| Session persistence (keychain) | PARTIAL — code path present; NOT TESTED on device keychain |
| Printer discovery | PASS (logic/tests) / BLOCKED (hardware) |
| MAC parsing | PASS |
| IP resolution helpers | PASS |
| Printer list sync | PASS (client) / NOT TESTED (live) |
| Printer status display | PASS (UI) / BLOCKED (live hardware) |
| Web Console launch | PASS (guards) / NOT TESTED (device) |
| Site Gateway registration | PASS (client) / NOT TESTED (live) |
| Gateway polling | PASS (code) / NOT TESTED (always-on PC) |
| Offline detection (5 min) | PASS (API contract) / NOT TESTED end-to-end |
| Gateway recovery notify | NOT TESTED |
| Xonnect system checks | PASS (shared + UI) / NOT TESTED (install) |
| Xonnect download workflow | PARTIAL — UX ready; installer **BLOCKED** |
| Net Commander eligibility | PARTIAL — UX; file **BLOCKED** |
| NexLink QR selection | PASS (QR UX) / package **BLOCKED** if server empty |
| Download resume | PASS (Rust Range) / NOT TESTED large file |
| Download integrity | PARTIAL — local SHA-256; trusted digests when supplied |
| Notifications | PARTIAL — code + prefs; NOT TESTED OS permission UX |
| Account settings | PASS (UI) |
| Permission enforcement (manage gateway) | PASS (UI gates) / NOT TESTED live roles |
| IPC security hardening | PASS (review + code) |
| Windows configuration | PARTIAL |
| macOS configuration | PARTIAL / NOT TESTED |

---

## Hardware / installers

| Item | Result |
|---|---|
| Physical ANSER printer | BLOCKED |
| Simulated hardware marked as real | Not done (correct) |
| Xonnect installer bytes | BLOCKED |
| NexLink packages | BLOCKED |
| Net Commander exe | BLOCKED |
| Signing / notarization | NOT STARTED |

---

## Commands re-run

```powershell
$env:Path = "$env:USERPROFILE\.cargo\bin;" + $env:Path
pnpm --filter @ijp/desktop typecheck   # PASS
pnpm --filter @ijp/desktop test        # PASS 7/7
pnpm --filter @ijp/shared test         # PASS 39/39
cargo check --manifest-path apps/desktop/src-tauri/Cargo.toml
# BLOCKED: linker `link.exe` not found
```
