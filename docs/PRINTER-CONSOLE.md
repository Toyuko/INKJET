# Printer Console, Site Gateway, NexLink and Xonnect (v3 sections 09.5–09.7)

## Saved printers, by MAC

Every business has one cloud-synced list of printers (`console_printers`, unique per business + MAC). Phone, tablet and desktop all show the same list. Each entry: name, MAC, connection type, optional fixed IP, site/line, link to the registered printer (equipment), last status.

| Connection | How the app reaches it |
|---|---|
| Printer Wi-Fi (SPH Soft AP) | Join Wi-Fi `NEX-<MAC>` (no colons), printer is at **192.168.83.1**, Web Console `http://192.168.83.1` |
| Site Wi-Fi / Ethernet | Saved IP if it answers on TCP 25001; otherwise find it by MAC — ARP table first, then the ANSER UDP scan (20h+0100h on UDP 25002, 33h fallback). Ethernet factory IP is 192.168.82.8. |

`packages/shared/src/mac.ts` has `normaliseMac`, `ssidForMac`, `macFromSsid`, `extractMacFromText` (paste anything containing a MAC or the Wi-Fi name), `parseArpTable`, `webConsoleUrl`, `isPrivateIpv4`.

**The SPH Soft AP Wi-Fi password isn't documented** in any ANSER file we have (decision 47). Open Soft AP (no password) is the preferred default for status checks. If a password is set, the owner stores it in the app (encrypted with `DATA_KEY`, AES-GCM) and it's only sent to devices of that business via `GET /v1/console/printers/:id/connect`. The list endpoint returns `hasWifiPassword` (boolean only).

### Read-only status without Soft AP password

| Path | Soft AP password? | Where |
|---|---|---|
| Site Wi-Fi / Ethernet snapshot | **Not required** | Desktop **Check site**, mobile auto-refresh on Console list, Site Gateway (default) |
| Open Soft AP (`NEX-…` with no password) | **Not required** | Desktop/mobile Soft AP check; gateway only if "Visit printer Wi-Fi" is on |
| Locked Soft AP | Required (owner-stored) | Decision 47 — until known, show last gateway/cloud status |

## Status (read-only, local network)

`packages/protocol` builds and parses frames byte-exactly (tests in `packages/protocol/test`). Lab notes: `packages/protocol/PROTOCOL-LAB.md`. `AnserClient.snapshot(host)` reads 32h status, 7Fh ink alarms, 45h printing status and 4Fh message numbers, and never throws — an unreachable printer comes back `reachable: false`. Ink % comes from DISC info (offset 2 of each 555-byte DISC block).

Start/stop printing (46h) exists only on the phone/tablet, only for people with **Control printers** permission, authorised by the server first, and sent over the local network. The desktop app and Site Gateway never send it. Nothing in the cloud can.

## Site Gateway (desktop)

An always-on site PC runs the desktop app with **Site Gateway** turned on (owner or manager sets it up; the token is shown once and kept in Windows Credential Manager / macOS Keychain).

- Every 30 s – 15 min (default 60 s) it fetches `GET /v1/gateway/config`, checks each watched printer, and posts `POST /v1/gateway/report`.
- Site Wi-Fi/Ethernet printers: direct. Printer Wi-Fi printers: only if **Visit printer Wi-Fi** is on — the PC's Wi-Fi joins each `NEX-…` in turn and goes back. Best with the PC on the site network by cable.
- Shift hours only (optional), start with Windows (autostart plugin, `--gateway`).
- The API marks a gateway offline after `GATEWAY_OFFLINE_AFTER_SECONDS` (300) and notifies owners (N043), and again when it's back (N044).
- Snapshots raise the team "Running low" request when ink goes low (if the business turned that on) and alarm notifications (N033).

### Gateway = status upload only (verified)

Owned gateway code (`apps/desktop/src/lib/gateway.ts`, `apps/api/src/routes/console.ts` gateway routes) uses only:

- `GET /v1/gateway/config`
- local `AnserClient.snapshot` (read-only)
- `POST /v1/gateway/report` (snapshots + heartbeat)

There is **no** start/stop, set-IP, or other control command in the gateway path. Desktop UI never calls `setPrinting`.

## Claim API behaviour required (Agent 01 owns squat fix)

Agent 05 does **not** change claim approval backend. Required API behaviour for console/equipment linkage:

1. Preloaded equipment must **not** bind `businessId` until staff approval (decision E7 / technical audit squat).
2. Customer claim should create/keep `claim_pending` without permanently squatting the serial for another business.
3. After staff approval, bind `businessId` and allow `console_printers.equipmentId` linkage.
4. Console authorize ticket for start/stop should be stored and verified (advisory-only today — medium risk; coordinate with 01).

## Desktop toolchain blockers (Agent 05 host)

| Item | Status | Notes |
|---|---|---|
| Rust / `cargo` | **Missing** on Agent 05 host | Cannot `cargo check` / build Tauri native (`apps/desktop/src-tauri`). TS/React desktop UI and config still proceed. |
| Code signing / notarisation (decision 48) | **Not started** | Do **not** invent signing; Agent 09 + certs in IJP Pty Ltd name. |
| Real SPH lab (decision 39) | Open | Protocol unit tests green; hardware validation pending — see `PROTOCOL-LAB.md`. |
| Soft AP password (decision 47) | Open | Prefer open Soft AP + site-network status path. |

## NexLink (Android tablets)

| Version | Package | CPU | Android |
|---|---|---|---|
| 02.000.00.017 (recommended) | `com.anser.nexlink_v2` | arm64-v8a | 13+ (API 33) |
| 1.000 POC | `com.anser.nexlink` | armeabi-v7a | 11+ (API 30), older tablets only |

`nexLinkFor()` decides on the device (SDK level + supported ABIs from the native module); the server repeats the check before signing a download link. iPhone/iPad: NexLink isn't offered — they use the Printer Console. The desktop app shows a QR to `/nexlink` for the tablet.

## Xonnect (Windows PC)

v02.006.00.054, 767 MB installer, installs to `C:\Xonnect\`, web page on TCP **25100** (`http://localhost:25100`). The desktop app reads the PC's specs automatically (no questions), runs `checkXonnectPc()` (RAM and disk from ANSER's tables, 64-bit Windows 10/11, CPU warning below 6 threads), the server runs it again, then the installer downloads with resume and the app opens Xonnect when it's running. Firewall: allow TCP 25100. Licence keys come from INKJETPRINT with the order and are never stored in the app.

Compatible firmware: X1 02.003.00.026, A1 01.006.00.005, SPH 01.003.00.077, protocol 2.3.0.

## Net Commander (U2 PRO-S)

Windows only. The desktop app detects it via the uninstall registry keys and downloads `NetCommander_2.210315104500001.exe` for registered U2 owners. The installation key is never stored in the app.

## Wi-Fi dongle naming

The SPH Quick Start Guide V2 (July 2026) says **D-Link DWA-131**; our catalogue says **Edimax EW-7822ULC**. Robin to confirm which ships (decision 46) before the guide and product page go live.
