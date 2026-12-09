/**
 * Cloudflare Queues adapter (free-tier target).
 * Production wiring needs Worker bindings (env.QUEUE_*) — this module is the port
 * used when QUEUE_BACKEND=cloudflare. Until bindings exist, enqueue is a no-op log
 * so Node tests do not crash; CF consumer Worker is prepared separately.
 */
import type { JobBackend, Jobs, QueueName } from "./jobs";
import { QUEUES } from "./jobs";

type CfEnv = {
  QUEUE_XERO?: { send: (body: unknown, opts?: { contentType?: string }) => Promise<unknown> };
  QUEUE_EMAIL?: { send: (body: unknown) => Promise<unknown> };
  QUEUE_PUSH?: { send: (body: unknown) => Promise<unknown> };
  QUEUE_DOCUMENTS?: { send: (body: unknown) => Promise<unknown> };
  QUEUE_REWARDS?: { send: (body: unknown) => Promise<unknown> };
  QUEUE_CONSOLE?: { send: (body: unknown) => Promise<unknown> };
  QUEUE_SCHEDULE?: { send: (body: unknown) => Promise<unknown> };
  RATE_LIMIT_KV?: { get: (k: string) => Promise<string | null>; put: (k: string, v: string, opts?: { expirationTtl?: number }) => Promise<void> };
};

/** Set by the Workers entrypoint before handling requests. */
let cfEnv: CfEnv | null = null;

export function bindCloudflareQueueEnv(env: CfEnv) {
  cfEnv = env;
}

function bindingFor(name: QueueName) {
  if (!cfEnv) return null;
  const map: Record<QueueName, keyof CfEnv> = {
    xero: "QUEUE_XERO",
    email: "QUEUE_EMAIL",
    push: "QUEUE_PUSH",
    documents: "QUEUE_DOCUMENTS",
    rewards: "QUEUE_REWARDS",
    console: "QUEUE_CONSOLE",
    schedule: "QUEUE_SCHEDULE",
  };
  return cfEnv[map[name]] as { send: (body: unknown) => Promise<unknown> } | undefined;
}

export const cloudflareQueueBackend: JobBackend = {
  async enqueue(name, data, opts) {
    const q = bindingFor(name);
    if (!q?.send) {
      console.warn(`[queue-cloudflare] no binding for ${name}; job dropped (bind Worker queues).`, { kind: (data as { kind?: string }).kind, jobId: opts?.jobId });
      return { deferred: true, queue: name };
    }
    // Idempotency: prefer explicit jobId in message body for consumer dedupe.
    await q.send({ ...data, _meta: { queue: name, jobId: opts?.jobId ?? null, delayMs: opts?.delay ?? 0, enqueuedAt: new Date().toISOString() } });
    return { ok: true };
  },
  async hit(key, limit, windowSeconds) {
    const kv = cfEnv?.RATE_LIMIT_KV;
    if (!kv) {
      console.warn("[queue-cloudflare] RATE_LIMIT_KV missing — allowing request (configure KV on free tier)");
      return true;
    }
    const k = `rl:${key}`;
    let n: number;
    try {
      n = Number((await kv.get(k)) ?? "0") + 1;
    } catch (e) {
      // KV read failure: fail open (same as a missing binding) rather than 500 the whole request.
      console.warn("[queue-cloudflare] rate-limit KV read failed — allowing request", { key: k, error: e instanceof Error ? e.message : String(e) });
      return true;
    }
    if (n > limit) return false; // already over: no write needed, saves the free plan's ~1,000 writes/day
    try {
      await kv.put(k, String(n), { expirationTtl: Math.max(60, windowSeconds) });
    } catch (e) {
      // Most likely the free-plan daily KV write limit (audit O1b). The count just isn't advanced.
      console.warn("[queue-cloudflare] rate-limit KV write failed — allowing request", { key: k, error: e instanceof Error ? e.message : String(e) });
    }
    return true;
  },
};

export const CLOUDFLARE_QUEUE_NAMES = QUEUES;
export type CloudflareJobPayload<N extends QueueName> = Jobs[N] & { _meta?: { queue: N; jobId: string | null; delayMs: number; enqueuedAt: string } };
