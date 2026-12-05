# DESKTOP BUILD GUIDE — Windows & macOS

**Product:** INKJETPRINT desktop 3.1.0 (`apps/desktop`)  
**Stack:** Tauri 2.12 · Rust · React · Vite

---

## Prerequisites (both)

- Node ≥ 26 (repo engine) + pnpm 10.18  
- Rust stable (`rustup`) matching `rust-version` in `Cargo.toml`  
- Repo dependencies: `pnpm install` from monorepo root  
- API URL: set `VITE_API_URL` for the target environment (default `http://localhost:8787`)

---

## Windows

### 1. Visual Studio Build Tools (required)

`link.exe` must exist. Install **Build Tools for Visual Studio 2022+**:

https://visualstudio.microsoft.com/visual-cpp-build-tools/

Select workload **Desktop development with C++**, including:

- MSVC v143 (or current) x64/x86 build tools  
- Windows 10/11 SDK  
- C++ CMake tools (optional)

Restart the terminal (and ideally the PC). Verify:

```powershell
where.exe link
where.exe cl
& "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe" `
  -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 `
  -property installationPath
```

### 2. Rust target

```powershell
$env:Path = "$env:USERPROFILE\.cargo\bin;" + $env:Path
rustup default stable-x86_64-pc-windows-msvc
rustup target add x86_64-pc-windows-msvc
```

### 3. Dev / check / build

```powershell
pnpm --filter @ijp/desktop typecheck
pnpm --filter @ijp/desktop test
cd apps/desktop/src-tauri
cargo check
cd ../..
pnpm --filter @ijp/desktop tauri build
```

Artifacts: `apps/desktop/src-tauri/target/release/bundle` (NSIS / MSI per `tauri.conf.json`).

### 4. Signing (owner)

Do **not** purchase certificates in autonomous work. When IJP Pty Ltd Authenticode cert is available, configure Windows signing in CI/release (decision 48). Until then, local unsigned builds are for staging only.

---

## macOS

Requires a Mac runner (not validated on the Windows audit host).

```bash
xcode-select --install
rustup target add aarch64-apple-darwin x86_64-apple-darwin
pnpm --filter @ijp/desktop typecheck
pnpm --filter @ijp/desktop tauri build
```

Bundle targets: `dmg` + `app`. Minimum system version: **12.0** (`tauri.conf.json`).

### Notarization (owner)

Prepare Apple Developer ID Application + notarization credentials. Do not claim notarized until actually notarized. App identifier: `au.com.inkjetprint.desktop`.

### Local network

Grant Local Network permission when prompted so ARP/UDP printer discovery works. Soft AP Wi-Fi join uses `networksetup`.

---

## Auto-update (prepared, not live)

Release decision for v3.1 requires signed Windows installer and signed/notarized macOS DMG.

Recommended next config (owner-enabled):

1. Host signed update JSON + packages on a private CDN.  
2. Enable `tauri-plugin-updater` with pubkey verification.  
3. Wire channel (stable / staging) via env.  
4. Never distribute unsigned update metadata.

Until keys exist, the Account page states auto-update is not configured.

---

## Environment variables

| Variable | Purpose |
|---|---|
| `VITE_API_URL` | API base (HTTPS in staging/prod) |
| `VITE_WEB_URL` | Website links / NexLink QR target |

Never commit secrets. Session and gateway tokens live in the OS keychain at runtime.

---

## Current host status (5 Dec 2026)

| Check | Status |
|---|---|
| `pnpm --filter @ijp/desktop typecheck` | PASS |
| `pnpm --filter @ijp/desktop test` | PASS (7/7) |
| `cargo check` | **BLOCKED** — `link.exe` missing |
| `tauri build` Windows | **BLOCKED** — same |
| `tauri build` macOS | **NOT TESTED** — Windows host |
