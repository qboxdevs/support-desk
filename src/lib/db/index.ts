import { Kysely, PostgresDialect } from "kysely";
import pg from "pg";
import type { Database } from "./types";

// Return BIGINT (audit_log ids, counts) as strings rather than lossy numbers.
pg.types.setTypeParser(20, (v) => v);

export function createDb(connectionString = process.env.DATABASE_URL): Kysely<Database> {
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set");
  }
  return new Kysely<Database>({
    dialect: new PostgresDialect({
      pool: new pg.Pool({ connectionString, max: Number(process.env.DATABASE_POOL_SIZE ?? 10) }),
    }),
  });
}

const globalForDb = globalThis as unknown as { __abeoDb?: Kysely<Database> };

/** Shared connection pool for the web app and worker (reused across hot reloads in dev). */
export function getDb(): Kysely<Database> {
  if (!globalForDb.__abeoDb) {
    globalForDb.__abeoDb = createDb();
  }
  return globalForDb.__abeoDb;
}

export type { Database } from "./types";
