# DESKTOP DEVELOPMENT PROGRESS

**Branch:** `cursor/desktop-app-windows-macos`  
**Latest commit on branch tip:** `ce806b9` (uncommitted desktop work in working tree)  
**Last completed phase:** Phases 1–16 delivered as code + documentation pack (native Windows link still BLOCKED)  
**Date:** 5 December 2026

---

## Files changed (this phase)

### App / Rust

- `apps/desktop/package.json` — v3.1.0 + `test` script  
- `apps/desktop/src-tauri/{Cargo.toml,Cargo.lock,tauri.conf.json}` — v3.1.0  
- `apps/desktop/src-tauri/src/download.rs` — HTTPS URL + Downloads-path hash guards  
- `apps/desktop/src-tauri/src/lib.rs` — gateway interval clamp 30–900s  
- `apps/desktop/src/App.tsx` — connection status, printer summary, keyboard nav, email badge  
- `apps/desktop/src/components/ui.tsx` — dialogs, empty, progress, connection  
- `apps/desktop/src/styles.css` — design-system additions  
- `apps/desktop/src/lib/{api,gateway,notifications,tauri}.ts`  
- `apps/desktop/src/lib/{shift,download-policy,platform,prefs}.ts` (new)  
- `apps/desktop/src/pages/{Console,Gateway,Software,Downloads,Settings}.tsx`  
- `apps/desktop/test/desktop-helpers.test.ts` (new)

### Docs

- `docs/DESKTOP-APPLICATION-AUDIT.md`  
- `docs/DESKTOP-DESIGN-SYSTEM.md`  
- `docs/DESKTOP-SECURITY-REVIEW.md`  
- `docs/DESKTOP-BUILD-GUIDE.md`  
- `docs/DESKTOP-IMPLEMENTATION-REPORT.md`  
- `docs/DESKTOP-TEST-RESULTS.md`  
- `docs/DESKTOP-OWNER-APPROVAL-CHECKLIST.md`  
- `docs/DESKTOP-KNOWN-ISSUES-AND-BLOCKERS.md`  
- `docs/DESKTOP-DEVELOPMENT-PROGRESS.md` (this file)

---

## Tests run

| Command | Result |
|---|---|
| `pnpm --filter @ijp/desktop typecheck` | PASS |
| `pnpm --filter @ijp/desktop test` | PASS 7/7 |
| `pnpm --filter @ijp/shared test` | PASS 39/39 |
| `cargo check` (desktop) | **BLOCKED** — `link.exe` missing |

---

## Outstanding tasks

1. Install VS Build Tools → `cargo check` → `tauri build` (Windows).  
2. Mac runner for DMG + local network smoke.  
3. Host genuine Xonnect / NexLink / Net Commander + checksums.  
4. Owner signing / notarization / updater pubkey (decision 48).  
5. Physical printer lab (decision 39).  
6. Optional system tray for Site Gateway PCs.  
7. Commit desktop WIP when owner requests (not committed autonomously).

---

## Exact next action

On a Windows machine with **Desktop development with C++** Build Tools installed:

```powershell
$env:Path = "$env:USERPROFILE\.cargo\bin;" + $env:Path
cd apps/desktop/src-tauri
cargo check
cd ../..
pnpm --filter @ijp/desktop tauri build
```

Then run Printer Console against a lab SPH on site Ethernet.

---

## Note on parallel mobile work

Mobile WIP was preserved in git stash (`mobile-interrupt-preserve-for-desktop-recovery` and earlier mobile stashes). Restore on `cursor/mobile-app-android-ios` when continuing mobile work.
