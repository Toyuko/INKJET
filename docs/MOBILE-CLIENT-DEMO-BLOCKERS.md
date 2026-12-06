# Mobile client demo — blockers

External or owner-only items that prevent claiming full demo readiness without caveats.

## Critical for installable client build

| Blocker | Impact | Owner action |
|---------|--------|--------------|
| `EAS_PROJECT_ID` unset (`SET_AFTER_eas_init`) | Expo push token registration fails; EAS project linkage incomplete | Run `eas init` in `apps/mobile` and set `EAS_PROJECT_ID` |
| Apple Team ID / ASC App ID placeholders | Cannot submit TestFlight | Fill `eas.json` submit.ios values |
| Google Play service account file | Cannot submit Play internal track | Provide `google-play-service-account.json` (do not commit secrets) |
| Signing credentials | Preview/internal builds may need Expo credentials | Configure in EAS Credentials |

## Critical for full journey polish

| Blocker | Impact | Owner action |
|---------|--------|--------------|
| Staging API reachability + seed data | Catalogue/auth empty or failing | Confirm Worker `https://inkjetprint-api-staging.ijp-touy.workers.dev` healthy |
| Email delivery (Resend) | Verify-email / reset-password fail | Confirm staging Resend API key |
| Object storage (R2) uploads | Printer label photos / ticket attachments fail | Confirm staging R2 + presign |
| ABR / ABN Lookup credential | Auto business name fill fails (manual continue still works) | Set ABR GUID on staging |
| Xero demo organisation | Quote may stay “review” / no Xero draft number | Connect Xero demo org to staging |
| Stripe test publishable key | Saved cards / accept-quote pay sheet unavailable | Set `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY` for preview builds |
| Approved demo business | Prices stay hidden | Create + approve demo account (see account setup guide) |

## Native / platform

| Blocker | Impact | Owner action |
|---------|--------|--------------|
| Apple Associated Domains / AASA | Universal Links not proven | Host `apple-app-site-association` for `app.inkjetprint.com.au` |
| Android Digital Asset Links | App Links not proven | Host `assetlinks.json` with release SHA-256 |
| Multicast / Hotspot entitlements | SoftAP Console limited on iOS | Apple entitlement approval (plan 09.3) |
| Physical printer / LAN | Console live status cannot be shown | Use labelled “not available without device” demo script |
| Expo Go | Native `printer-net` module unavailable | Use EAS development/preview client |

## Non-blockers for client demo (document only)

- Agent Stage 1B features (allocations, pins, campaigns) — labelled Coming soon  
- Hero looping video on Home — static branded hero is acceptable for demo  
- Marketing push consent plumbing — service notifications preferred for demo  
- Offline document library beyond Care Guide / error codes  

## Policy reminders

- Do not merge to `main` from this work without explicit authorization  
- Do not push without authorization  
- Do not run production migrations or take real payments  
- Do not hardcode demo passwords into the app  
