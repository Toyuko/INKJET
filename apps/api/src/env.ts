import { z } from "zod";

const Env = z.object({
  NODE_ENV: z.string().default("development"),
  APP_ENV: z.enum(["local", "staging", "production"]).default("local"),
  PORT: z.coerce.number().default(8787),
  API_URL: z.string().default("http://localhost:8787"),
  WEB_URL: z.string().default("http://localhost:3000"),
  APP_SCHEME: z.string().default("inkjetprint"),
  DATABASE_URL: z.string(),
  REDIS_URL: z.string().default("redis://localhost:6379"),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.string().default("http://localhost:8787"),
  TRUSTED_ORIGINS: z.string().default(""),
  /** When true, trust X-Real-IP / final X-Forwarded-For hop (edge must overwrite client values). */
  TRUST_PROXY: z
    .string()
    .default("false")
    .transform((v) => ["1", "true", "yes", "on"].includes(v.toLowerCase())),
  /**
   * Shared secret with the website proxy (apps/web/proxy.ts). When set (>= 32 chars) and matched, the API
   * trusts the forwarded visitor IP for rate limits instead of the Vercel egress IP (audit O1). Secret only.
   */
  EDGE_PROXY_SECRET: z.string().default(""),
  /**
   * When true, staff/admin must have Better Auth 2FA enabled to call /v1/admin/*.
   * Default false so staging staff are not locked out until 2FA is enrolled (owner enables for pilot).
   */
  REQUIRE_STAFF_2FA: z
    .string()
    .default("false")
    .transform((v) => ["1", "true", "yes", "on"].includes(v.toLowerCase())),
  /** node-postgres (default) | neon-http (Cloudflare Workers / Neon serverless). */
  DB_DRIVER: z.enum(["node-postgres", "neon-http", "neon"]).default("node-postgres"),
  /** bullmq (default, needs Redis) | cloudflare (CF Queues bindings). */
  QUEUE_BACKEND: z.enum(["bullmq", "cloudflare", "cf-queues"]).default("bullmq"),
  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().default("ap-southeast-2"),
  S3_BUCKET: z.string().default("ijp-files"),
  S3_ACCESS_KEY_ID: z.string().default(""),
  S3_SECRET_ACCESS_KEY: z.string().default(""),
  /** When set (e.g. Cloudflare R2), use with S3_* for S3-compatible signed URLs. */
  R2_ACCOUNT_ID: z.string().default(""),
  R2_PUBLIC_BASE_URL: z.string().default(""),
  SIGNED_URL_SECONDS: z.coerce.number().default(600),
  SMTP_URL: z.string().default("smtp://localhost:1025"),
  /** smtp (local Mailpit) | resend (Workers HTTP) | none */
  EMAIL_PROVIDER: z.enum(["smtp", "resend", "none", ""]).default(""),
  /** Resend API key — Workers secret only; never expose to web. */
  RESEND_API_KEY: z.string().default(""),
  EMAIL_FROM: z.string().default("INKJETPRINT <sales@inkjetprint.com.au>"),
  /** Shown in verification email copy (Better Auth owns actual token TTL). */
  EMAIL_VERIFY_EXPIRES_HOURS: z.coerce.number().default(24),
  STAFF_ALERT_EMAIL: z.string().default("robin@inkjetprint.com.au"),
  XERO_CLIENT_ID: z.string().default(""),
  XERO_CLIENT_SECRET: z.string().default(""),
  XERO_REDIRECT_URI: z.string().default("http://localhost:8787/integrations/xero/callback"),
  XERO_TENANT_ID: z.string().default(""),
  XERO_WEBHOOK_KEY: z.string().default(""),
  XERO_TRACKING_CATEGORY: z.string().default("Channel"),
  XERO_TRACKING_OPTION: z.string().default("App"),
  STRIPE_SECRET_KEY: z.string().default(""),
  STRIPE_WEBHOOK_SECRET: z.string().default(""),
  ABR_GUID: z.string().default(""),
  YOUTUBE_API_KEY: z.string().default(""),
  YOUTUBE_CHANNEL_ID: z.string().default(""),
  EXPO_ACCESS_TOKEN: z.string().default(""),
  /** 32-byte key (base64) for encrypting printer Wi-Fi passwords at rest. */
  DATA_KEY: z.string().default(""),
  GATEWAY_REPORT_SECONDS: z.coerce.number().default(60),
  GATEWAY_OFFLINE_AFTER_SECONDS: z.coerce.number().default(300),
});

export type AppEnvConfig = z.infer<typeof Env>;

let cached: AppEnvConfig | null = null;

/** Parse (or re-parse) after Workers `applyEnv` copies secrets into process.env. */
export function loadEnv(force = false): AppEnvConfig {
  if (!cached || force) cached = Env.parse(process.env);
  return cached;
}

/** Call after Cloudflare `applyEnv` so RESEND_API_KEY and other secrets are not stuck behind a cold cache. */
export function resetEnvCache() {
  cached = null;
}

/** Lazy proxy so Cloudflare can inject secrets before first property access. */
export const env: AppEnvConfig = new Proxy({} as AppEnvConfig, {
  get(_t, prop, receiver) {
    return Reflect.get(loadEnv(), prop, receiver);
  },
});

export function isProd(): boolean {
  return loadEnv().APP_ENV === "production";
}
