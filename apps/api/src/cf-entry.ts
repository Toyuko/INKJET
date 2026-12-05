/**
 * Cloudflare Workers entry for the Hono API.
 * Local Node continues to use `src/index.ts`.
 *
 * Secrets are applied onto process.env before the app module graph loads,
 * so lazy `env` / `db` proxies see DATABASE_URL and BETTER_AUTH_SECRET.
 */
import { resetEnvCache } from "./env";
import { bindCloudflareQueueEnv } from "./lib/queue-cloudflare";
import { serveCatalogueMedia, type MediaBucket } from "./lib/r2-media";

type CfEnv = {
  DATABASE_URL?: string;
  BETTER_AUTH_SECRET?: string;
  BETTER_AUTH_URL?: string;
  API_URL?: string;
  WEB_URL?: string;
  TRUSTED_ORIGINS?: string;
  DB_DRIVER?: string;
  QUEUE_BACKEND?: string;
  DATA_KEY?: string;
  R2_PUBLIC_BASE_URL?: string;
  S3_BUCKET?: string;
  EMAIL_PROVIDER?: string;
  EMAIL_FROM?: string;
  RESEND_API_KEY?: string;
  EMAIL_VERIFY_EXPIRES_HOURS?: string;
  MEDIA_BUCKET?: MediaBucket;
  RATE_LIMIT_KV?: { get: (k: string) => Promise<string | null>; put: (k: string, v: string, opts?: { expirationTtl?: number }) => Promise<void> };
  QUEUE_EMAIL?: { send: (body: unknown) => Promise<unknown> };
  QUEUE_XERO?: { send: (body: unknown) => Promise<unknown> };
  QUEUE_DOCUMENTS?: { send: (body: unknown) => Promise<unknown> };
  QUEUE_REWARDS?: { send: (body: unknown) => Promise<unknown> };
  QUEUE_PUSH?: { send: (body: unknown) => Promise<unknown> };
  QUEUE_CONSOLE?: { send: (body: unknown) => Promise<unknown> };
  QUEUE_SCHEDULE?: { send: (body: unknown) => Promise<unknown> };
};

function applyEnv(env: CfEnv) {
  const map: Record<string, string | undefined> = {
    DATABASE_URL: env.DATABASE_URL,
    BETTER_AUTH_SECRET: env.BETTER_AUTH_SECRET,
    BETTER_AUTH_URL: env.BETTER_AUTH_URL,
    API_URL: env.API_URL,
    WEB_URL: env.WEB_URL,
    TRUSTED_ORIGINS: env.TRUSTED_ORIGINS,
    DB_DRIVER: env.DB_DRIVER ?? "neon-http",
    QUEUE_BACKEND: env.QUEUE_BACKEND ?? "cloudflare",
    DATA_KEY: env.DATA_KEY,
    R2_PUBLIC_BASE_URL: env.R2_PUBLIC_BASE_URL,
    S3_BUCKET: env.S3_BUCKET,
    EMAIL_PROVIDER: env.EMAIL_PROVIDER ?? "resend",
    EMAIL_FROM: env.EMAIL_FROM,
    RESEND_API_KEY: env.RESEND_API_KEY,
    EMAIL_VERIFY_EXPIRES_HOURS: env.EMAIL_VERIFY_EXPIRES_HOURS,
    APP_ENV: "staging",
    TRUST_PROXY: "true",
  };
  for (const [k, v] of Object.entries(map)) {
    if (v != null && v !== "") process.env[k] = v;
  }
  resetEnvCache();
  bindCloudflareQueueEnv({
    RATE_LIMIT_KV: env.RATE_LIMIT_KV,
    QUEUE_EMAIL: env.QUEUE_EMAIL,
    QUEUE_XERO: env.QUEUE_XERO,
    QUEUE_DOCUMENTS: env.QUEUE_DOCUMENTS,
    QUEUE_REWARDS: env.QUEUE_REWARDS,
    QUEUE_PUSH: env.QUEUE_PUSH,
    QUEUE_CONSOLE: env.QUEUE_CONSOLE,
    QUEUE_SCHEDULE: env.QUEUE_SCHEDULE,
  });
}

export default {
  async fetch(request: Request, env: CfEnv, _ctx: unknown): Promise<Response> {
    applyEnv(env);
    // Ensure public media base is always present on staging Workers even if a secret overrides oddly.
    if (!process.env.R2_PUBLIC_BASE_URL) {
      process.env.R2_PUBLIC_BASE_URL = "https://inkjetprint-api-staging.ijp-touy.workers.dev/media";
    }
    const url = new URL(request.url);
    if (url.pathname === "/media" || url.pathname === "/media/") {
      return new Response(JSON.stringify({ ok: true, publicPrefix: "catalogue/" }), {
        headers: { "content-type": "application/json" },
      });
    }
    if (url.pathname.startsWith("/media/")) {
      if (request.method !== "GET" && request.method !== "HEAD") {
        return new Response("Method not allowed", { status: 405 });
      }
      return serveCatalogueMedia(env.MEDIA_BUCKET, url.pathname);
    }
    const { app } = await import("./app");
    return app.fetch(request);
  },
};

export async function queue(
  batch: { queue: string; messages: { body: unknown; ack: () => void; retry: () => void }[] },
  env: CfEnv,
) {
  applyEnv(env);
  for (const msg of batch.messages) {
    console.log(`[cf-queue:${batch.queue}]`, JSON.stringify(msg.body).slice(0, 240));
    msg.ack();
  }
}
