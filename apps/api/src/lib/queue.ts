/**
 * Job backend selector.
 * - Default: BullMQ (Node) — loaded lazily so Cloudflare Workers never import ioredis.
 * - QUEUE_BACKEND=cloudflare: Cloudflare Queues adapter.
 */
import type { EnqueueOpts, JobBackend, Jobs, QueueName } from "./jobs";
import { QUEUES } from "./jobs";
import { cloudflareQueueBackend } from "./queue-cloudflare";

export type { Jobs, QueueName } from "./jobs";
export { QUEUES } from "./jobs";

function mode(): string {
  return (process.env.QUEUE_BACKEND ?? "bullmq").toLowerCase();
}

let bull: typeof import("./queue-bullmq") | null = null;
async function bullmq(): Promise<typeof import("./queue-bullmq")> {
  if (!bull) bull = await import("./queue-bullmq");
  return bull;
}

function backendSyncHint(): "cloudflare" | "bullmq" {
  return mode() === "cloudflare" || mode() === "cf-queues" ? "cloudflare" : "bullmq";
}

export async function enqueue<N extends QueueName>(name: N, data: Jobs[N], opts?: EnqueueOpts) {
  if (backendSyncHint() === "cloudflare") return cloudflareQueueBackend.enqueue(name, data, opts);
  return (await bullmq()).bullmqBackend.enqueue(name, data, opts);
}

export async function hit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  if (backendSyncHint() === "cloudflare") return cloudflareQueueBackend.hit(key, limit, windowSeconds);
  return (await bullmq()).bullmqBackend.hit(key, limit, windowSeconds);
}

/** Node worker process helpers — throws on Cloudflare if imported eagerly via workers/index. */
export async function queue(name: QueueName) {
  return (await bullmq()).queue(name);
}

/** Lazy redis accessor for Node-only modules (youtube cache, workers). On Cloudflare: no-op / miss. */
export const redis = {
  async get(...args: Parameters<import("ioredis").default["get"]>) {
    if (backendSyncHint() === "cloudflare") return null;
    return (await bullmq()).redis.get(...args);
  },
  async set(key: string, value: string | number | Buffer, ...rest: unknown[]) {
    if (backendSyncHint() === "cloudflare") return "OK";
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (await bullmq()).redis.set(key, value as any, ...(rest as any[]));
  },
  async incr(...args: Parameters<import("ioredis").default["incr"]>) {
    if (backendSyncHint() === "cloudflare") return 1;
    return (await bullmq()).redis.incr(...args);
  },
  async expire(...args: Parameters<import("ioredis").default["expire"]>) {
    if (backendSyncHint() === "cloudflare") return 1;
    return (await bullmq()).redis.expire(...args);
  },
};

export { QUEUES as QUEUE_NAMES };
