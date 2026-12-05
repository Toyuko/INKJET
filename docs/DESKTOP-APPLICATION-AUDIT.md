# DESKTOP APPLICATION AUDIT — INKJETPRINT

**Date:** 5 December 2026  
**Branch:** `cursor/desktop-app-windows-macos`  
**Base commit:** `ce806b9` (verified; matches prior Prompt 27–29 tip)  
**Spec authority:** App Plan v3.1 (in-repo artefacts; full PDF not in repository)  
**Spend:** AUD $0 · no production deploy · no signing purchases · no fabricated installers

---

## Verdict

The desktop app at `apps/desktop` is a **genuine Tauri 2.12 + React + Rust** application with substantial Printer Console, Site Gateway, Xonnect/NexLink/Net Commander, downloads, auth (keychain), and notifications already implemented. It is **not** a website wrapper.

Completion is **PARTIAL**. Windows native compile is **BLOCKED** (`link.exe` / MSVC Build Tools missing). macOS compile is **NOT TESTED** on this Windows host. Physical printer and genuine installer bytes remain **BLOCKED**.

---

## Stack (verified)

| Layer | Path | Status |
|---|---|---|
| Tauri 2.12 | `apps/desktop/src-tauri` | Present (`tauri` 2.12, plugins: opener, autostart, notification, single-instance) |
| Rust | `src-tauri/src/{lib,net,wifi,sys,download,util}.rs` | Present; `cargo`/`rustc` 1.100.1 available; **MSVC linker missing** |
| React + Vite | `apps/desktop/src`, `vite.config.ts` | Present (port 1420) |
| Shared protocol | `@ijp/protocol` + desktop Transport | Wired via Rust UDP/TCP |
| Shared rules | `@ijp/shared` | MAC, status, Xonnect/NexLink checks |
| API | `@ijp/api-client` + Better Auth bearer | Keychain session token |

---

## Existing working components

| Area | Evidence | Notes |
|---|---|---|
| Sidebar nav (5 sections) | `App.tsx` | Printers, Site Gateway, Xonnect & software, Downloads, Account |
| Brand shell | `styles.css` | `#78BE20` / `#141414`, “More Than Ink.” |
| Sign-in + 2FA | `SignIn.tsx`, `api.ts` | Bearer token → OS keychain |
| Secure secrets | `secret_set/get/delete` + `keyring` | Windows Credential Manager / macOS Keychain |
| Printer list sync | `Console.tsx` + `/v1/console` | Same business list as mobile |
| Discovery | `transport.ts` ARP then ANSER UDP | Soft AP Soft-AP IP `192.168.83.1` |
| Status-only console | `AnserClient.snapshot` only | No `setPrinting` / 46h |
| Web Console window | `open_web_console` | Private IPv4 / localhost only |
| Site Gateway | `gateway.ts` + Rust timer | Config → snapshot → report |
| Autostart | `plugin-autostart` + `--gateway` | Present |
| Xonnect PC check | `sys.rs` + `checkXonnectPc` | Auto specs; server re-check |
| Resumable download | `download.rs` | Range resume + progress events |
| NexLink QR | `Software.tsx` | QR → web `/nexlink` |
| Net Commander | Windows registry detect + API | macOS correctly refused |
| Inbox notifications | `notifications.ts` | Native plugin + poll |
| Capabilities | `capabilities/default.json` | Main window only; console windows get none |
| Bundle targets | `tauri.conf.json` | nsis, msi, dmg, app |

---

## Missing / incomplete

| Item | Status | Priority |
|---|---|---|
| Polished design-system components (dialogs, empty states, connection badge) | Incomplete | P1 |
| Printer actions: manuals, firmware link, reorder ink, report problem | Incomplete | P1 |
| Download pause/cancel UI + checksum verify UX | Partial | P1 |
| Notification preference UI | Partial | P2 |
| Email verification / account polish | Partial | P2 |
| System tray / hide-to-background | Comment only — not implemented | P2 |
| Auto-update plugin + signed endpoints | Not configured | P2 |
| Code signing / notarization | Owner decision 48 | P0 release |
| Desktop unit/integration tests | None before this phase | P1 |
| Version string still `3.0.0` | Should track v3.1 product line | P3 |
| Soft AP password (decision 47) | Open | Hardware/docs |
| Genuine Xonnect / NexLink / Net Commander bytes | BLOCKED — not in repo | Owner / R2 |

---

## Architecture notes

**Strengths**

- Clear split: Rust for sockets, Wi-Fi, downloads, secrets; TypeScript for protocol framing (`@ijp/protocol`) and UI.
- Gateway hard rule documented and enforced in module comments (snapshot + report only).
- Web Console windows are capability-isolated.
- CSP and opener allowlists constrain external navigation.

**Risks / gaps addressed in this phase**

- `download_file` previously accepted any URL scheme → harden to HTTPS (+ localhost for dev).
- `sha256_file` previously accepted arbitrary paths → restrict under Downloads.
- Gateway interval had a floor (30s) but no ceiling → clamp to 900s.
- No frontend test harness for desktop-local helpers.

---

## Windows blockers

| Blocker | Detail |
|---|---|
| MSVC `link.exe` | Not on PATH; no VS Build Tools / `vswhere` |
| Required install | Build Tools 2022+ · “Desktop development with C++” · MSVC v143 · Windows 10/11 SDK |
| Outcome | `cargo check` / `tauri build` **cannot** pass until Build Tools installed |
| Prior report | `docs/DESKTOP-BUILD-SETUP.md`, Prompt 27 report |

Exact next owner action: install Build Tools per `docs/DESKTOP-BUILD-SETUP.md` / `docs/DESKTOP-BUILD-GUIDE.md`, restart shell, re-run `cargo check`.

---

## macOS blockers

| Blocker | Detail |
|---|---|
| Host | This environment is Windows — macOS compile/notarize **NOT TESTED** |
| Entitlements / local network | Need Mac runner + Local Network permission UX |
| Notarization | Decision 48 — Apple Developer ID (do not purchase here) |
| Xonnect / Net Commander | Windows-only product surfaces; macOS UI must say so |

---

## Hardware / API / signing dependencies

| Dependency | Status |
|---|---|
| Physical ANSER printer / Soft AP | BLOCKED — no lab printer |
| Staging API (`VITE_API_URL`) | Required for live auth/console |
| Gateway offline alerts (N043/N044) | API-side; desktop reports heartbeats |
| Installer objects in R2 | BLOCKED — filenames documented, bytes absent |
| Windows Authenticode + Apple notarization | NOT STARTED (decision 48) |

---

## Recommended implementation order (this branch)

1. Audit + design-system polish + reusable UI  
2. Auth/account polish + notification prefs  
3. Printer Console actions (status-only)  
4. Gateway/security clamps  
5. Downloads integrity UX + software blocked-state honesty  
6. Platform labels + update/release scaffolding (unsigned)  
7. Security review doc + tests that do not need `link.exe`  
8. Final reporting pack  

Do **not** rewrite working Console/Gateway/Xonnect cores unless fixing a defect.
