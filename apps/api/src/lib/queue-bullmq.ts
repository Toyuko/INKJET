/** BullMQ + Redis/Valkey backend — Node/local only. Do not import from Cloudflare entry. */
import { Queue } from "bullmq";
import IORedis from "ioredis";
import { env } from "../env";
import type { EnqueueOpts, JobBackend, Jobs, QueueName } from "./jobs";

export const redis = new IORedis(env.REDIS_URL, { maxRetriesPerRequest: null });

const queues = new Map<QueueName, Queue>();
export function queue(name: QueueName): Queue {
  let q = queues.get(name);
  if (!q) {
    q = new Queue(name, {
      connection: redis,
      defaultJobOptions: { attempts: 5, backoff: { type: "exponential", delay: 5000 }, removeOnComplete: 1000, removeOnFail: 5000 },
    });
    queues.set(name, q);
  }
  return q;
}

export const bullmqBackend: JobBackend = {
  async enqueue(name, data, opts?: EnqueueOpts) {
    return queue(name).add(("kind" in (data as object) ? (data as { kind: string }).kind : name) as string, data, opts);
  },
  async hit(key, limit, windowSeconds) {
    const k = `rl:${key}`;
    const n = await redis.incr(k);
    if (n === 1) await redis.expire(k, windowSeconds);
    return n <= limit;
  },
};

export type { Jobs };
