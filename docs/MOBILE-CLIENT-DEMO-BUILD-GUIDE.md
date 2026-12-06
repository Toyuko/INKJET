# Mobile client demo — build guide

## Prerequisites

- Node + pnpm workspace at repo root  
- Expo account under `inkjetprint` owner (see `app.config.ts`)  
- EAS CLI (`npm i -g eas-cli`)  
- Android Studio / device for local runs; macOS + Xcode for iOS device builds  

## Environment variables

Set for local or EAS (never commit secrets):

| Variable | Purpose |
|----------|---------|
| `EXPO_PUBLIC_API_URL` | API base (staging Worker for demos) |
| `EXPO_PUBLIC_WEB_URL` | Website base (default Vercel staging) |
| `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Stripe test pk for Payment Sheet |
| `EAS_PROJECT_ID` | Expo project UUID after `eas init` |

`eas.json` already injects staging API for `development` and `preview` profiles.

## Local development client

```bash
pnpm install
cd apps/mobile
pnpm start
# or
pnpm android
pnpm ios
```

Use a development client build when exercising `printer-net` (SoftAP / LAN). Expo Go will not load the native module.

## Windows Android Studio APK (path-length workaround)

Native CMake/ninja fails when the repo lives under a long path with spaces (for example `...\INKJET APP\...`). Use a short path and patch CMake after prebuild.

1. Work from a short clone/worktree such as `C:\ijp` (no spaces).
2. `pnpm install`
3. Ensure `apps/mobile/android` exists (`npx expo prebuild` if needed).
4. Apply the Windows CMake patch:

```bash
cd apps/mobile
node ./scripts/patch-android-windows-cmake.mjs
```

5. Open Android Studio on `C:\ijp\apps\mobile\android` (not the spaced path).
6. Build `assembleDebug`. APK output:

`apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk`

The patch sets `CMAKE_OBJECT_PATH_MAX=250`, keeps ABIs at `arm64-v8a,x86_64`, and disables Gradle tooling parallel sync (avoids codegen rename races).

## EAS internal builds

```bash
cd apps/mobile
# once:
eas init   # then export EAS_PROJECT_ID
eas build --profile preview --platform android
eas build --profile preview --platform ios
```

- **preview** — internal distribution, staging API  
- **development** — dev client + staging API  
- **production** — production API (`https://api.inkjetprint.com.au`) — do not use for client demo  

## Submit (blocked until IDs exist)

```bash
eas submit --profile production --platform ios
eas submit --profile production --platform android
```

Fill before submit:

- `eas.json` → `submit.production.ios.appleTeamId`  
- `eas.json` → `submit.production.ios.ascAppId`  
- Android service account JSON path (keep out of git)

## Deep links configuration (owner / infra)

1. Host Apple `apple-app-site-association` for `app.inkjetprint.com.au` with app ID `TEAMID.au.com.inkjetprint.app`.  
2. Host Android `assetlinks.json` with the release signing certificate SHA-256.  
3. Paths declared in the app: `/q/`, `/join/`, `/r/`, `/s/`.  
4. Custom scheme `inkjetprint://` works without domain hosting (reset, inbox).

## Verification checklist after a build

- [ ] App opens to Home with INKJETPRINT branding  
- [ ] Sign in against staging  
- [ ] Shop loads real categories  
- [ ] Product opens; no public prices  
- [ ] Quote cart survives app restart  
- [ ] Quote request returns real status  
- [ ] Printer register form submits  
- [ ] Support error lookup works offline  
- [ ] Account shows approval / permissions  
- [ ] Sign out returns to guest Home  

## Known build limitations

- iOS TestFlight blocked until Apple IDs filled  
- Push notifications blocked until `EAS_PROJECT_ID`  
- Stripe Payment Sheet blank without publishable key  
- Console SoftAP needs entitlements + physical proximity  
