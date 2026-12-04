# Protocol lab — ANSER NexGen V2.3.1

**Package:** `@ijp/protocol`  
**Owner:** Agent 05  
**Goal:** Prove frame encode/decode and `AnserClient.snapshot` against a real SPH before Stage 1 pilot (decision 39).

## What is already green without hardware

```bash
pnpm --filter @ijp/protocol test
pnpm --filter @ijp/protocol typecheck
```

Byte-exact tests cover CRC-16/MODBUS, UDP/TCP/RS-485 framing, Get MAC/IP/Serial (20h+0100h), status (A7h / 32h path), alarms (7Fh), printing status (45h), set-printing PDU shape (46h), and a fake-transport client scan/snapshot.

## Lab setup (when SPH is available)

1. Put the lab PC/phone on the **same site network** as the printer (Ethernet or site Wi-Fi). Soft AP (`NEX-<MAC>`) is optional and may need a password (decision 47 — often open).
2. Confirm TCP **25001** and UDP **25002** are not blocked between the device and the printer.
3. Prefer Site Wi-Fi / Ethernet first — that path needs **no Soft AP password**.
4. Factory Ethernet IP is often `192.168.82.8`; Soft AP Web Console is `http://192.168.83.1`.

## Commands the lab must exercise

| Step | Command | Notes |
|---|---|---|
| Scan | 20h+0100h on UDP 25002, 33h fallback | Match MAC on the dongle label |
| Status | 32h / A7h status | Never throws from `snapshot()` — unreachable → `reachable: false` |
| Alarms | 7Fh | Ink alarm codes |
| Printing status | 45h | Optional; snapshot still succeeds if this fails |
| Message nos | 4Fh | Only when a station is printing |
| Start/stop | 46h | **Phone/tablet only**, after server authorize; desktop + gateway **never** send this |

## Hard rules for lab tooling

- Do not store Xonnect / Net Commander licence keys.
- Do not add a cloud path that starts or stops printing.
- Desktop Site Gateway may only upload snapshots (`POST /v1/gateway/report`).
- Real SPH results (pass/fail + firmware string) go in `docs/PRINTER-CONSOLE.md` and the integration tracker — do not invent success.

## Blockers on this host (4 Dec 2026)

| Blocker | Impact |
|---|---|
| No Rust / `cargo` on the Agent 05 host | Cannot `cargo check` Tauri net/wifi sockets; TS protocol + React desktop UI still proceed |
| Soft AP password undocumented (decision 47) | Open Soft AP works; locked Soft AP needs owner-stored password |
| Real SPH not attached (decision 39) | Lab validation pending |
| Desktop code signing (decision 48) | Not started — do not invent signing |
