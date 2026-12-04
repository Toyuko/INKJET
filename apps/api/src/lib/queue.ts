/** BullMQ queues. Workers live in src/workers. Redis/Valkey must use maxmemory-policy noeviction. */
import { Queue } from "bullmq";
import IORedis from "ioredis";
import { env } from "../env";

export const redis = new IORedis(env.REDIS_URL, { maxRetriesPerRequest: null });

export const QUEUES = ["xero", "email", "push", "documents", "rewards", "console", "schedule"] as const;
export type QueueName = (typeof QUEUES)[number];

const queues = new Map<QueueName, Queue>();
export function queue(name: QueueName): Queue {
  let q = queues.get(name);
  if (!q) {
    q = new Queue(name, { connection: redis, defaultJobOptions: { attempts: 5, backoff: { type: "exponential", delay: 5000 }, removeOnComplete: 1000, removeOnFail: 5000 } });
    queues.set(name, q);
  }
  return q;
}

export type Jobs = {
  xero: { kind: "create_quote"; quoteId: string } | { kind: "send_quote"; quoteId: string } | { kind: "accept_quote"; quoteId: string } | { kind: "record_payment"; orderId: string } | { kind: "sync_items" } | { kind: "sync_contact"; businessId: string };
  email: { to: string; subject: string; text: string; html?: string; attachments?: { filename: string; key: string }[] };
  push: { userIds: string[]; title: string; body: string; link?: string; marketing?: boolean; templateCode?: string };
  documents: { kind: "warranty_certificate"; registrationId: string } | { kind: "qr_sheet"; equipmentIds: string[]; requestedBy: string };
  rewards: { kind: "loyalty_from_invoice"; xeroInvoiceId: string; businessId: string; lines: { productId: string; qty: number }[]; credit: boolean } | { kind: "commission_from_order"; orderId: string } | { kind: "referral_check"; businessId: string };
  console: { kind: "snapshot_side_effects"; consolePrinterId: string; previous: unknown; next: unknown };
  schedule: { kind: string };
};

export async function enqueue<N extends QueueName>(name: N, data: Jobs[N], opts?: { delay?: number; jobId?: string }) {
  return queue(name).add(("kind" in (data as object) ? (data as { kind: string }).kind : name) as string, data, opts);
}

/** Simple fixed-window rate limit (e.g. "Get my price" 10 per account per day). */
export async function hit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const k = `rl:${key}`;
  const n = await redis.incr(k);
  if (n === 1) await redis.expire(k, windowSeconds);
  return n <= limit;
}
