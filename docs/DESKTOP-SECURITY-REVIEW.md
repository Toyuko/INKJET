# DESKTOP SECURITY REVIEW — INKJETPRINT

**Date:** 5 December 2026  
**Branch:** `cursor/desktop-app-windows-macos`  
**Scope:** Tauri 2.12 desktop app (`apps/desktop`) + IPC surface

---

## Summary

| Area | Result |
|---|---|
| Capabilities / CSP | PASS (main window only; remote console windows get no caps) |
| Session secrets | PASS (OS keychain via `keyring`) |
| Printer control safety | PASS (no start/stop IPC; snapshot-only) |
| Download URL / path hardening | PASS (HTTPS + Downloads folder) after this phase |
| Gateway token handling | PASS (keychain; not logged) |
| Shell execution | PARTIAL — fixed OS tools only (`arp`, `netsh`, `reg`, `networksetup`); not exposed as generic shell IPC |
| Auto-update signatures | NOT STARTED (decision 48) |
| Signed installer / notarization | NOT STARTED |

---

## Tauri capabilities

`capabilities/default.json` applies only to window label `main`.

Allowed: core defaults, opener (https / localhost:25100 / tel / mailto; paths under `$DOWNLOAD` / `$APPDATA`), autostart, notifications.

Printer Web Console windows are created without attaching this capability set — they load local-network HTTP pages only.

CSP (`tauri.conf.json`) limits `connect-src` to self, IPC, localhost API, and known staging/production API hosts.

---

## IPC command authorization

| Command | Guard |
|---|---|
| `tcp_request` / `udp_broadcast` | Private IPv4 for TCP hosts |
| `open_web_console` | Private IPv4 or `localhost` only |
| `download_file` | HTTPS (or localhost HTTP); sanitized file name; writes under Downloads |
| `sha256_file` | Path must canonicalize under Downloads |
| `secret_*` | OS keychain service `au.com.inkjetprint.desktop` |
| `gateway_start` | Interval clamped 30–900 seconds |
| `wifi_join` / `wifi_restore` | Fixed OS networking tools; SSID from app logic |
| No generic `shell_exec` | Not exposed to the frontend |

**Hard rule:** There is no IPC that sends ANSER 46h start/stop. Desktop and Site Gateway use `AnserClient.snapshot` only.

---

## Credential storage

- Session bearer: keychain key `session-token` (never localStorage).
- Gateway token / id: keychain keys `gateway-token` / `gateway-id`.
- Soft AP Wi-Fi passwords: server-side encrypted (`DATA_KEY`); desktop receives only via authenticated `connect` endpoint when needed.
- Xonnect / Net Commander licence keys: never stored.

Non-secret prefs (notification toggles, inbox seen IDs) may use localStorage.

---

## Network & downloads

- Printer traffic stays on private LAN addresses.
- Soft AP visit requires explicit user/gateway setting (`cycleSoftAp` / Console check).
- Download links must be HTTPS; frontend `isAllowedDownloadUrl` + Rust `assert_allowed_download_url`.
- Resume uses HTTP Range on `.part` files; integrity via optional SHA-256 of completed Downloads files.
- Private documents must come from authenticated `/v1/downloads/:id/link` — no invented public URLs.

---

## Logging

- Gateway activity log shows printer names/status, not tokens.
- Notification previews use API title/body only; marketing gated by prefs + server consent.

---

## Residual risks / owner actions

1. **Code signing & updater endpoints** — required before production release (decision 48). Do not ship unsigned auto-updates.
2. **Authorize ticket advisory** — mobile start/stop still depends on API ticket hardening (Agent 01 / prior audit). Desktop does not call authorize for control.
3. **Wi-Fi password (decision 47)** — Soft AP password handling remains open; prefer open Soft AP + site Ethernet.
4. **Physical network abuse** — a compromised local user can still speak ANSER on LAN; mitigate with OS accounts and network segmentation (out of app scope).

---

## Checklist

- [x] No unrestricted shell IPC  
- [x] No arbitrary remote Web Console hosts  
- [x] No cloud → printer control path in desktop/gateway  
- [x] Secrets in Credential Manager / Keychain  
- [x] Download URL scheme restricted  
- [x] Hash path restricted to Downloads  
- [ ] Signed update metadata  
- [ ] Windows Authenticode  
- [ ] Apple notarization  
