# DESKTOP KNOWN ISSUES AND BLOCKERS

**Updated:** 5 December 2026 · branch `cursor/desktop-app-windows-macos`

---

## P0 blockers

| ID | Issue | Impact | Owner action |
|---|---|---|---|
| D-WIN-LINK | MSVC `link.exe` missing | Cannot `cargo check` / `tauri build` on this host | Install VS Build Tools C++ workload — see `DESKTOP-BUILD-GUIDE.md` |
| D-SIGN | No Authenticode / Apple notarization | Cannot claim release-ready signed artefacts | Decision 48 — IJP Pty Ltd certs |
| D-INSTALLERS | Xonnect / NexLink / Net Commander bytes absent | Download UX shows BLOCKED; no fake files | Host official packages + checksums in private R2 |
| D-HW | No physical ANSER printer | Hardware paths NOT TESTED | Lab SPH (decision 39) |

---

## P1 issues

| ID | Issue | Notes |
|---|---|---|
| D-TRAY | No system tray / hide-to-tray | Gateway can autostart; window management still basic |
| D-CANCEL | No mid-download cancel IPC | Retry resumes via `.part`; add cancel token later |
| D-DIGEST | Server digests not compared | Local SHA-256 shown; wire when API returns checksums |
| D-SSID | SSID form uses colonated MAC in shared helper | `ssidForMac` → `NEX-AA:BB:…`; validate against real dongle naming in lab |
| D-MACOS | macOS build/network entitlements unproven | Need Mac runner |

---

## P2 / open decisions

| Decision | Topic |
|---|---|
| 47 | Soft AP Wi-Fi password factory default |
| 48 | Signing / notarization |
| 39 | SPH lab validation |
| 46 | Wi-Fi dongle catalogue naming (D-Link vs Edimax) — guide accuracy |

---

## Non-issues (by design)

- Desktop cannot start/stop printers.  
- Xonnect / Net Commander not offered as native macOS apps.  
- NexLink not offered to iOS.  
- Licence keys never stored in the desktop app.  
- Tokens not stored in plain-text files.
