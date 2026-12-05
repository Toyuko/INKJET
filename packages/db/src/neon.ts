import { drizzle as drizzleNeonHttp } from "drizzle-orm/neon-http";
import { neon } from "@neondatabase/serverless";
import * as schema from "./schema/index";

/**
 * Neon HTTP driver for Cloudflare Workers / edge.
 * Prefer the Neon **pooled** connection string for serverless.
 */
export function createNeonHttpDb(url = process.env.DATABASE_URL) {
  if (!url) throw new Error("DATABASE_URL is not set");
  const sql = neon(url);
  return drizzleNeonHttp(sql, { schema, casing: "snake_case" });
}

export type NeonHttpDb = ReturnType<typeof createNeonHttpDb>;
