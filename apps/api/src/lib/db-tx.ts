/**
 * Transaction helper that works on node-postgres and degrades on neon-http
 * (Workers), which does not support interactive transactions.
 *
 * Quote accept / pricing replace use optimistic status guards so the neon-http
 * fallback remains safe under concurrency.
 */
import { db } from "../db";

type TxClient = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function withDbTransaction<T>(fn: (tx: TxClient | typeof db) => Promise<T>): Promise<T> {
  const driver = (process.env.DB_DRIVER ?? "node-postgres").toLowerCase();
  if (driver === "neon-http" || driver === "neon") {
    return fn(db);
  }
  try {
    return await db.transaction(async (tx) => fn(tx));
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/No transactions support|transactions are not supported/i.test(msg)) {
      return fn(db);
    }
    throw e;
  }
}
