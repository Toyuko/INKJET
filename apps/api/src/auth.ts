/**
 * Better Auth: email + password (with email verification), email OTP sign-in for staff on the floor,
 * two-factor for admin and agent logins (plan 20), and the Expo plugin for the mobile app.
 * Mounted at /api/auth/* in app.ts.
 */
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { bearer, twoFactor } from "better-auth/plugins";
import { expo } from "@better-auth/expo";
import { db, t } from "./db";
import { env } from "./env";
import { sendEmail } from "./services/email";

export const auth = betterAuth({
  appName: "INKJETPRINT",
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: { user: t.user, session: t.session, account: t.account, verification: t.verification, twoFactor: t.twoFactor },
  }),
  trustedOrigins: [env.WEB_URL, `${env.APP_SCHEME}://`, ...env.TRUSTED_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean)],
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 10,
    sendResetPassword: async ({ user, url }) => {
      await sendEmail({ to: user.email, subject: "Reset your INKJETPRINT password", text: `Tap to reset your password: ${url}\n\nIf you didn't ask for this, ignore this email.` });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendEmail({ to: user.email, subject: "Confirm your email for the INKJETPRINT app", text: `Welcome to INKJETPRINT.\n\nConfirm your email: ${url}\n\nSupport any time: 0402 028 140` });
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days on the factory floor
    updateAge: 60 * 60 * 24,
    cookieCache: { enabled: true, maxAge: 300 },
  },
  rateLimit: { enabled: true, window: 60, max: 100 },
  // bearer(): the desktop app keeps its session token in the OS keychain and sends Authorization: Bearer.
  plugins: [twoFactor({ issuer: "INKJETPRINT" }), expo(), bearer()],
  advanced: { database: { generateId: () => crypto.randomUUID() } },
});

export type Session = typeof auth.$Infer.Session;
