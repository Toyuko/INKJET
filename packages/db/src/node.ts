import { drizzle as drizzleNode } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema/index";

/** Node / local Docker / traditional Postgres pool (BullMQ API process). */
export function createDb(url = process.env.DATABASE_URL) {
  if (!url) throw new Error("DATABASE_URL is not set");
  const pool = new pg.Pool({ connectionString: url, max: Number(process.env.DB_POOL_MAX ?? 10) });
  return drizzleNode(pool, { schema, casing: "snake_case" });
}

export type Db = ReturnType<typeof createDb>;
