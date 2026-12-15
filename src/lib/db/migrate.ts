import type { Kysely } from "kysely";
import { Migrator, type Migration, type MigrationProvider } from "kysely/migration";
import * as m0001 from "./migrations/0001_foundations";
import { seedDefaults } from "./seed";
import type { Database } from "./types";

// Migrations are imported statically so they are bundled into the Docker image.
// Add new files here in order; never edit one that has shipped.
const migrations: Record<string, Migration> = {
  "0001_foundations": m0001,
};

const provider: MigrationProvider = {
  async getMigrations() {
    return migrations;
  },
};

/** Applies pending migrations, then makes sure default roles and settings exist. */
export async function migrateToLatest(db: Kysely<Database>): Promise<string[]> {
  const migrator = new Migrator({ db: db as Kysely<unknown>, provider });
  const { error, results } = await migrator.migrateToLatest();
  const applied = (results ?? []).filter((r) => r.status === "Success").map((r) => r.migrationName);
  const failed = (results ?? []).find((r) => r.status === "Error");
  if (error || failed) {
    throw new Error(`Migration failed${failed ? ` at ${failed.migrationName}` : ""}: ${String(error)}`);
  }
  await seedDefaults(db);
  return applied;
}
