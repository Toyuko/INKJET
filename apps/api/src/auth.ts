/**
 * Better Auth: email + password (with email verification), email OTP sign-in for staff on the floor,
 * two-factor for admin and agent logins (plan 20), and the Expo plugin for the mobile app.
 * Mounted at /api/auth/* in app.ts.
 *
 * Transport: apps/api/src/services/email (SMTP local / Resend on Workers). Token storage stays in Better Auth.
 */
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { bearer, twoFactor } from "better-auth/plugins";
import { expo } from "@better-auth/expo";
import { db, t } from "./db";
import { env } from "./env";
import { resetPasswordEmail, sendEmail, verifyAccountEmail } from "./services/email";

const verifyCallback = `${env.WEB_URL.replace(/\/$/, "")}/verify-email`;

export const auth = betterAuth({
  appName: "INKJETPRINT",
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: { user: t.user, session: t.session, account: t.account, verification: t.verification, twoFactor: t.twoFactor },
  }),
  trustedOrigins: [
    env.WEB_URL,
    `${env.APP_SCHEME}://`,
    // Desktop Tauri (Vite dev server + packaged webview)
    "http://localhost:1420",
    "https://localhost:1420",
    "tauri://localhost",
    "http://tauri.localhost",
    "https://tauri.localhost",
    ...env.TRUSTED_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean),
  ],
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 10,
    sendResetPassword: async ({ user, url }) => {
      const tpl = resetPasswordEmail({ resetUrl: url });
      // Fire-and-forget style: await still required on Workers without waitUntil in this hook path.
      await sendEmail({ to: user.email, subject: tpl.subject, text: tpl.text, html: tpl.html });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    /** Avoid automatic resend storm on every failed sign-in; UI offers controlled resend. */
    sendOnSignIn: false as boolean,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      const tpl = verifyAccountEmail({
        verifyUrl: url,
        expiresHint: `in about ${env.EMAIL_VERIFY_EXPIRES_HOURS} hours`,
      });
      await sendEmail({ to: user.email, subject: tpl.subject, text: tpl.text, html: tpl.html });
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days on the factory floor
    updateAge: 60 * 60 * 24,
    cookieCache: { enabled: true, maxAge: 300 },
  },
  rateLimit: { enabled: true, window: 60, max: 100 },
  plugins: [twoFactor({ issuer: "INKJETPRINT" }), expo(), bearer()],
  advanced: { database: { generateId: () => crypto.randomUUID() } },
});

export type Session = typeof auth.$Infer.Session;

void verifyCallback;
