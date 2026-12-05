# PROMPT 23 — Gate A audit (auth + email provider)

**Date:** 5 December 2026  
**Better Auth:** `better-auth@^1.3.34` (+ `@better-auth/expo`)

## Authentication (reuse — do not rebuild)

| Concern | Finding |
| --- | --- |
| Unverified representation | `user.email_verified` boolean (default `false`) |
| Tokens | Better Auth `verification` table (`identifier`, `value`, `expires_at`) |
| Send hooks | `emailVerification.sendVerificationEmail` + `sendResetPassword` call `sendEmail()` |
| Gating | `requireEmailVerification: true` — sign-in blocked until verified |
| Sign-up UI | `/sign-in?mode=up` → `authClient.signUp.email` → “Check your email” card (no resend yet) |
| Verify completion | Better Auth link on `BETTER_AUTH_URL` (`/api/auth/verify-email`) then `callbackURL` |
| Business approval | Separate (`businesses.access_level` / `awaiting_approval`) — must stay separate |
| Workers email today | `email.ts` no-ops on Workers → verification **never delivered** |

Prefer native Better Auth verification; only replace the transport.

## Provider selection

| Provider | Free tier (checked) | Workers HTTP | Domain | Verdict |
| --- | --- | --- | --- | --- |
| **Resend** | **$0** — 3,000 emails/month, **100/day** UTC; no free overage | Yes (`POST https://api.resend.com/emails`) | Free allows **3** verified domains; without domain, `onboarding@resend.dev` can only send **to the Resend account email** | **SELECTED** |
| Cloudflare Email Sending | Account may have product access; not confirmed free transactional “send to any” without setup | Possible | Unclear for AUD $0 transactional API | Not chosen as primary |
| SMTP / nodemailer | N/A | **Incompatible** with Workers (already stubbed) | — | Rejected for staging Worker |

Sources: [resend.com/pricing](https://resend.com/pricing), [account quotas](https://resend.com/docs/knowledge-base/account-quotas-and-limits), [domain docs](https://resend.com/docs/dashboard/domains/introduction), Better Auth [email-password](https://better-auth.com/docs/authentication/email-password).

## Owner actions required (Gate A / C / D)

1. **Resend account** at https://resend.com — Free plan only (do not enable paid overages).  
2. **API key** (send-only) — set via Wrangler secret (never paste into chat):  
   `cd apps/api` → `npx wrangler secret put RESEND_API_KEY`  
3. **Sender path (choose one):**  
   - **A (sandbox E2E only):** From `INKJETPRINT Staging <onboarding@resend.dev>` → recipient **must** be the Resend account email.  
   - **B (real customer staging):** Verify a domain you already own (e.g. `inkjetprint.com.au` or `mail.inkjetprint.com.au`) in Resend DNS — **free**, but **DNS changes need your approval**. No domain purchase.  
4. **Authorized test inbox** for Gate D (tell the agent which address to use).

## Cost / risk

- Staging verification volume fits 100/day easily if rate-limited.  
- Free tier is not unlimited and can change; do not enable paid overages.  
- Without DNS (path B), Prompt 23 E2E can only prove delivery to the Resend account owner email.
