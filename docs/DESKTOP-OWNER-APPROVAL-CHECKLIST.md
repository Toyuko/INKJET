# DESKTOP OWNER APPROVAL CHECKLIST

Use before any public desktop download or production release. Autonomous agents must **not** purchase certificates, create paid infra, or deploy production.

---

## Build toolchain

- [ ] Visual Studio Build Tools (Desktop C++) installed on Windows build machine  
- [ ] `where link` succeeds  
- [ ] `cargo check` in `apps/desktop/src-tauri` exits 0  
- [ ] `pnpm --filter @ijp/desktop tauri build` produces NSIS/MSI  
- [ ] Mac runner builds DMG + `.app`

## Signing & updates (decision 48)

- [ ] Windows Authenticode certificate (IJP Pty Ltd) available  
- [ ] Apple Developer ID + notarization credentials available  
- [ ] Signed Windows installer produced  
- [ ] Signed + notarized macOS DMG produced  
- [ ] Updater public key configured; signed update metadata hosted  
- [ ] Update channel (staging vs production) decided

## Backend / media

- [ ] Staging `VITE_API_URL` approved for desktop builds  
- [ ] Genuine Xonnect installer (~767 MB) + checksum in private storage  
- [ ] NexLink V2 / V1 packages hosted; server re-check before signed links  
- [ ] Net Commander installer hosted for registered U2 owners  
- [ ] Document/manual library links verified (no public leakage of private docs)

## Hardware lab (decision 39 / 47)

- [ ] SPH Soft AP password policy confirmed  
- [ ] Ethernet + site Wi-Fi printers verified with desktop Check  
- [ ] Soft AP join + restore verified  
- [ ] Site Gateway 5-minute offline / restore notifications verified  
- [ ] Confirm no start/stop path from desktop or cloud

## Product / legal

- [ ] Privacy page URL live (`/privacy`)  
- [ ] Support phone / email current  
- [ ] Marketing double opt-in + 2/week cap confirmed on server  
- [ ] Release notes drafted for 3.1.0 desktop

## Explicit non-approvals for agents

- Do not buy certificates or Apple/Microsoft developer seats  
- Do not submit installers to public stores without written approval  
- Do not apply hosted DB migrations without approval  
- Do not deploy production  
- Do not invent installer binaries or claim simulated printer data as real  
