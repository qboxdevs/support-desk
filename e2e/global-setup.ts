import { sql } from "kysely";
import { createDb } from "../src/lib/db";
import { migrateToLatest } from "../src/lib/db/migrate";

export default async function globalSetup() {
  const db = createDb(process.env.E2E_DATABASE_URL ?? "postgres://abeo:abeo@localhost:5432/abeo_e2e");
  await sql`DROP SCHEMA public CASCADE; CREATE SCHEMA public;`.execute(db);
  await migrateToLatest(db);
  await db.destroy();
}
