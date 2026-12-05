import { createDb, createNeonHttpDb, tables, type Db } from "@ijp/db";

/**
 * Lazy DB so Cloudflare can inject DATABASE_URL before first query.
 * Uses DB_DRIVER=neon-http on Workers; default node-postgres locally.
 * Workers build aliases `pg` to an empty shim — never call createDb() on the edge.
 */
let _db: Db | null = null;

function makeDb(): Db {
  const driver = (process.env.DB_DRIVER ?? "node-postgres").toLowerCase();
  if (driver === "neon-http" || driver === "neon") {
    return createNeonHttpDb() as unknown as Db;
  }
  return createDb();
}

function getDb(): Db {
  if (!_db) _db = makeDb();
  return _db;
}

export const db: Db = new Proxy({} as Db, {
  get(_t, prop, receiver) {
    const d = getDb() as object;
    const value = Reflect.get(d, prop, receiver);
    return typeof value === "function" ? (value as (...a: unknown[]) => unknown).bind(d) : value;
  },
});

export const t = tables;
