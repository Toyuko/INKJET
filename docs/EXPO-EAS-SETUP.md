# Expo EAS mobile readiness

**Status:** Config **scaffolded** in `apps/mobile/eas.json` + `app.config.ts`. **No device validation claimed.** Store submit placeholders remain unset.

---

## Identifiers

| Platform | Value |
|---|---|
| Expo slug / owner | `inkjetprint` / `inkjetprint` (IJP Pty Ltd account — plan 17.2) |
| iOS bundle | `au.com.inkjetprint.app` |
| Android package | `au.com.inkjetprint.app` |
| URL scheme | `inkjetprint://` |
| Associated domain | `app.inkjetprint.com.au` (AASA / assetlinks still need Team ID / SHA-256) |
| EAS `projectId` | `SET_AFTER_eas_init` until `eas init` |

---

## EAS profiles (`eas.json`)

| Profile | Distribution | `EXPO_PUBLIC_API_URL` |
|---|---|---|
| `development` | internal + dev client | `https://staging-api.inkjetprint.com.au` |
| `preview` | internal, channel `preview` | staging API |
| `production` | store, autoIncrement | `https://api.inkjetprint.com.au` |

Native `printer-net` requires a **development build** — OTA/`eas update` cannot ship native module changes.

---

## Required credentials (missing until provisioned)

### Apple

| Item | Purpose |
|---|---|
| Apple Developer Program membership (IJP Pty Ltd) | Signing |
| Team ID | `eas.json` `submit.production.ios.appleTeamId` (currently placeholder) |
| App Store Connect app record + Asc App ID | Submit |
| Multicast entitlement approval | UDP printer scan (apply early) |
| Hotspot Configuration / Wi-Fi info entitlements | Soft AP join / SSID |

### Google

| Item | Purpose |
|---|---|
| Play Console app | Internal/closed testing |
| Service account JSON | `eas.json` `serviceAccountKeyPath` → `./google-play-service-account.json` (**gitignored**, never commit) |
| SHA-256 cert fingerprints | Digital Asset Links |

### Expo / push

| Item | Purpose |
|---|---|
| `EXPO_ACCESS_TOKEN` | EAS + push |
| `EAS_PROJECT_ID` | `app.config.ts` extra.eas.projectId |
| FCM / APNs via EAS | Notifications |

### Runtime env for builds

| Variable | Notes |
|---|---|
| `EXPO_PUBLIC_API_URL` | Staging until prod gate |
| `EXPO_PUBLIC_WEB_URL` | Deep link / share base |
| `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY` | `pk_test_` only |

---

## Deep links (code present; device proof open)

Routes added in Phase 2 include `chat`, `s/`, `r/`, `reset`, `software`, plus scheme `inkjetprint://`.  
Universal links / App Links need production domain files and store credentials — **not validated on device in PROMPT 13**.

---

## Suggested local / EAS commands (after login)

```bash
cd apps/mobile
npx expo login   # IJP Expo account
npx eas init     # set projectId; commit only non-secret config
npx eas build --profile development --platform android
npx eas build --profile development --platform ios
```

Install the build on a physical device before claiming console Soft AP / LAN discovery works.

---

## Do not claim

- “iOS/Android validated” without device install  
- “Push working” without `EXPO_ACCESS_TOKEN` + device token round-trip  
- “Store ready” while Team ID / Asc App ID / Play JSON are placeholders  
