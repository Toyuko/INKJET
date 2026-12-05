/** Wrangler alias stub for Node-only packages (pg, ioredis, bullmq, nodemailer, @hono/node-server). */

export class Queue {
  constructor(..._args: unknown[]) {}
  add() {
    return Promise.resolve({ id: "stub" });
  }
}

export class Worker {
  constructor(..._args: unknown[]) {}
}

export class Pool {
  constructor(..._args: unknown[]) {}
  query() {
    return Promise.resolve({ rows: [] });
  }
  end() {
    return Promise.resolve();
  }
}

export function createTransport(_url?: string) {
  return {
    sendMail: async () => ({ messageId: "stub" }),
  };
}

export function serve(_opts: unknown, _handler?: unknown) {
  return { close() {} };
}

const redisApi = {
  get: async () => null,
  set: async () => "OK",
  incr: async () => 1,
  expire: async () => 1,
  duplicate: () => redisApi,
  on: () => redisApi,
  connect: async () => undefined,
  disconnect: () => undefined,
};

export default class DefaultExport {
  static createTransport = createTransport;
  static Queue = Queue;
  static Pool = Pool;
  static serve = serve;
  constructor(..._args: unknown[]) {
    Object.assign(this, redisApi, { Pool, Queue, createTransport, serve });
  }
}

// Common CJS interop shapes
export { DefaultExport as IORedis, Pool as default };
