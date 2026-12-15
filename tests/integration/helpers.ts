import { sql, type Kysely } from "kysely";
import { createDb } from "@/lib/db";
import type { Database } from "@/lib/db/types";
import { migrateToLatest } from "@/lib/db/migrate";

export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgres://abeo:abeo@localhost:5432/abeo_test";

/** Fresh schema for each test file. */
export async function freshDb(): Promise<Kysely<Database>> {
  const db = createDb(TEST_DATABASE_URL);
  await sql`DROP SCHEMA public CASCADE; CREATE SCHEMA public;`.execute(db);
  await migrateToLatest(db);
  return db;
}

export async function roleId(db: Kysely<Database>, name: string): Promise<number> {
  return (await db.selectFrom("roles").select("id").where("name", "=", name).executeTakeFirstOrThrow()).id;
}
