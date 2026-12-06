# Mobile client demo — account setup

Do **not** put passwords in the mobile app binary or commit them to git.

## Environment

| Item | Value |
|------|-------|
| Website staging | https://inkjetprint.vercel.app/ |
| API staging (EAS preview/dev) | `https://inkjetprint-api-staging.ijp-touy.workers.dev` |
| App scheme | `inkjetprint://` |

Local Metro defaults to `http://localhost:8787` via `app.config.ts` unless `EXPO_PUBLIC_API_URL` is set.

## Owner actions to create a demo customer

1. Ensure staging API, database, Resend, and R2 are healthy.
2. Create a dedicated demo user (website register or mobile sign-up):
   - Use a mailbox you control (e.g. `demo+mobile@yourdomain`).
   - Use a real or test ABN; if ABR is down, continue with manual business name.
3. Verify email via the link (opens app scheme or website).
4. In staff/admin tools, **approve** the business (`accessLevel = approved`) and ensure the owner has `pricePermission`.
5. Optionally seed:
   - One site/line
   - One registered printer (or leave empty for Journey C live demo)
   - One historical quote in `requested` / `sent` status for status UI
6. Share credentials with the client out-of-band (password manager / secure note). Rotate after the demo.

## Demo login process (client script)

1. Install the internal Android build (or iOS TestFlight when available).
2. Open INKJETPRINT → Account or Home → **Sign in**.
3. Enter the demo email and password provided separately.
4. Confirm Home greets by first name and business name.
5. If you see **Account awaiting approval**, stop — ask the owner to approve the business before continuing price demos.

## Journeys to rehearse

### A — New customer (optional live register)

Register → verify email → business pending → browse catalogue without prices.

### B — Quote request (primary)

Shop → category → product → Add to quote → adjust qty → Request quote → Quotes list → open status.

### C — Printer registration

My Printers → Register → serial + label photo → submit → observe `approved` or `pending` from API (do not invent warranty certificates).

### D — Support

Support → Error code lookup (offline) → Care Guide → Report a problem (if uploads work).

### E — Account

Account → permissions card → mailing preference → Sign out.

## Resetting demo data

- Prefer a dedicated staging business that can be wiped via staff tools.
- Cart can be cleared by emptying the quote cart or reinstalling the app (AsyncStorage).
- Do not point demo traffic at production.

## Simulated workflows (label clearly)

| Workflow | Label if blocked |
|----------|------------------|
| Xero draft quote number | “Request saved; Xero draft pending staging configuration” |
| Card / BECS accept | “Payments unavailable until Stripe test key is configured” |
| Push badge | “Push registration needs EAS project ID” |
| Printer Console SoftAP | “Requires custom build beside a physical printer” |
