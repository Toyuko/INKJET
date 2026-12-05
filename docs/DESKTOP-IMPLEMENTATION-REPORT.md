# DESKTOP IMPLEMENTATION REPORT — INKJETPRINT v3.1

**Date:** 5 December 2026  
**Branch:** `cursor/desktop-app-windows-macos`  
**Base:** `ce806b9`  
**App version:** 3.1.0

---

## Objective status

Deliver a secure, professional Windows/macOS desktop app integrated with the shared printer ecosystem, ready for **controlled staging and physical-device testing** — **PARTIAL**. Native Windows linking and signing remain owner/hardware blocked.

---

## Features completed (PASS)

| Feature | Notes |
|---|---|
| Tauri 2.12 + React shell | Native desktop, not a web wrapper |
| Sidebar navigation + keyboard shortcuts | 5 primary sections |
| Design tokens + reusable UI | Confirm dialogs, empty states, connection, progress |
| Better Auth sign-in / 2FA / sign-out | Bearer → OS keychain |
| Printer Console list sync | Same `/v1/console` business list |
| Discovery (ARP → ANSER UDP) | Shared protocol |
| Status check + Web Console window | Private IP only |
| Printer detail actions | Manuals, firmware link, reorder ink, report problem |
| Site Gateway setup / pause / check now / log | Token in keychain; interval 30s–15m |
| Autostart (`--gateway`) | Windows + macOS Login Item plugin |
| Xonnect PC auto-check + resume download UX | Windows-only gating on macOS |
| NexLink QR for Android tablets | iOS not offered as install |
| Net Commander eligibility UX | Windows-only; honest errors |
| Downloads library + resume + SHA-256 display | HTTPS policy |
| Native notification polling + prefs | Marketing gated |
| Account / mailing-list double opt-in | Service messages remain on |
| Download URL / hash path hardening | Rust + TS |
| Desktop unit tests | 7/7 PASS |

---

## Features partially completed (PARTIAL)

| Feature | Gap |
|---|---|
| Background tray hide | Comment only; no tray menu yet |
| Download pause/cancel mid-stream | Resume on retry works; no live cancel IPC |
| Checksum verify against server manifest | Hash computed locally; trusted manifest compare when API supplies digests |
| Business switcher | Single `me.business` today |
| Deep-link notification routing | Inbox poll only; click → focus app |
| Platform adapters | Wi-Fi/sys differ by OS; tray/updater still shared stubs |
| Auto-update framework | Documented; plugin not enabled without keys |
| Installer packaging config | NSIS/MSI/DMG targets declared; unsigned |

---

## Features not implemented / blocked (BLOCKED / NOT STARTED)

| Feature | Status |
|---|---|
| Physical printer validation | BLOCKED — no hardware |
| Genuine Xonnect ~767 MB installer bytes | BLOCKED — server/R2 |
| Genuine NexLink / Net Commander packages | BLOCKED |
| Windows `cargo` / `tauri build` | BLOCKED — MSVC `link.exe` |
| macOS compile / notarization | NOT TESTED / NOT STARTED |
| Code signing | NOT STARTED (decision 48) |
| Soft AP password factory default (47) | Open |
| Cloud start/stop | Intentionally never — PASS for safety |

---

## Platform status

| Platform | Status |
|---|---|
| Windows development UI/TS | PASS |
| Windows native link | BLOCKED |
| macOS UI paths (labels, Xonnect refusal) | PARTIAL (code present) |
| macOS native build | NOT TESTED |

---

## Safety confirmation

Desktop and Site Gateway remain **status-only**. No desktop IPC sends print start/stop. Cloud cannot command printers through this app.

---

## Exact next steps

1. Install VS Build Tools (C++ workload) → `cargo check` → `tauri build` on Windows.  
2. Run Mac CI/runner for DMG + local network entitlement smoke.  
3. Host genuine ANSER installers + checksums in private R2; wire software routes.  
4. Owner: Authenticode + Apple notarization + updater pubkey (decision 48).  
5. Physical Soft AP / Ethernet printer lab (decision 39).  
6. Optional: system tray for gateway PCs.
