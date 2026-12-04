# Desktop build setup (Windows Tauri)

**Status (4 Dec 2026):** Rust/`cargo` **installed** (`rustc`/`cargo` 1.100.1). **`cargo check` BLOCKED** — Microsoft MSVC linker `link.exe` not found. Desktop is **not complete**.

App path: `apps/desktop` (Vite + React) · native: `apps/desktop/src-tauri` (Tauri 2.12).

---

## What is missing

| Component | State |
|---|---|
| rustup + stable MSVC target | Installed (`x86_64-pc-windows-msvc`) |
| Visual Studio / Build Tools | **Not installed** (no `vswhere`, no `cl`, no `link`) |
| Desktop development with C++ workload | Required |
| Windows 10/11 SDK | Required with Build Tools |
| Soft AP password (decision 47) | Open — hardware/docs |
| SPH lab (decision 39) | Open — hardware |
| Code signing / notarisation (decision 48) | Open — IJP Pty Ltd certs |

---

## Install Visual Studio Build Tools (required)

1. Download **Build Tools for Visual Studio 2022** (or later):  
   https://visualstudio.microsoft.com/visual-cpp-build-tools/
2. Run the installer → select workload **Desktop development with C++**.
3. Ensure these individual components are checked:
   - MSVC v143 (or current) VS 2022 C++ x64/x86 build tools  
   - Windows 10 or 11 SDK  
   - C++ CMake tools for Windows (optional but useful)  
4. Finish install. **Restart the terminal** (and ideally the machine) so `PATH` picks up `link.exe`.
5. Verify:

```powershell
where.exe link
where.exe cl
& "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe" `
  -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 `
  -property installationPath
```

Expected: paths under `...\VC\Tools\MSVC\...\bin\Hostx64\x64\link.exe`.

---

## Confirm Rust MSVC target

```powershell
$env:Path = "$env:USERPROFILE\.cargo\bin;" + $env:Path
rustup show
rustup default stable-x86_64-pc-windows-msvc
rustup target add x86_64-pc-windows-msvc
```

---

## Validate after toolchain is ready

From repo root (with Node 26 + pnpm already working):

```powershell
cd apps/desktop/src-tauri
cargo check
cd ../..
pnpm --filter @ijp/desktop typecheck
pnpm --filter @ijp/desktop tauri build
```

Success criteria before marking desktop complete:

- [ ] `cargo check` exits 0  
- [ ] `pnpm --filter @ijp/desktop typecheck` exits 0  
- [ ] `tauri build` produces NSIS/MSI under `apps/desktop/src-tauri/target/release/bundle`  
- [ ] Protocol / console read-only paths smoke against a lab network (SPH optional until decision 39)  
- [ ] Signing (decision 48) configured for release artefacts — **not** required for local `cargo check`

Do **not** invent Soft AP passwords or claim SPH validation without approved hardware.

---

## Cargo.lock

`apps/desktop/src-tauri/Cargo.lock` is tracked so CI/developers reproduce the same crate graph once the linker works.
