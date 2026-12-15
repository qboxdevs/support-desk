import type { Kysely } from "kysely";
import { SYSTEM_ROLES } from "../permissions";
import { DEFAULT_BRANDING } from "../branding-defaults";
import type { Database } from "./types";

/** Idempotent: creates the system roles and default settings if missing. */
export async function seedDefaults(db: Kysely<Database>): Promise<void> {
  for (const role of SYSTEM_ROLES) {
    const existing = await db
      .selectFrom("roles")
      .select("id")
      .where("name", "=", role.name)
      .where("is_system", "=", true)
      .executeTakeFirst();
    if (existing) {
      // Keep system roles in step with the code as new permissions are added.
      await db
        .updateTable("roles")
        .set({ permissions: role.permissions, description: role.description, updated_at: new Date() })
        .where("id", "=", existing.id)
        .execute();
    } else {
      await db
        .insertInto("roles")
        .values({ name: role.name, description: role.description, permissions: role.permissions, is_system: true })
        .execute();
    }
  }
  await db
    .insertInto("settings")
    .values({ key: "branding", value: JSON.stringify(DEFAULT_BRANDING) })
    .onConflict((oc) => oc.column("key").doNothing())
    .execute();
}
