import type { Kysely } from "kysely";
import type { Database } from "../db/types";
import { UserError } from "../errors";
import { getProvider } from "../integrations/registry";
import type { DomainEvent } from "../events";
import { assertCan, type Actor } from "./actor";
import { audit } from "./audit";

export async function listIntegrations(db: Kysely<Database>) {
  return db.selectFrom("integrations").selectAll().orderBy("id").execute();
}

export async function createIntegration(
  db: Kysely<Database>,
  actor: Actor,
  input: { provider: string; name: string; config: Record<string, unknown> },
): Promise<number> {
  assertCan(actor, "admin.integrations");
  const provider = getProvider(input.provider);
  if (!provider) throw new UserError("Unknown integration type.");
  const name = input.name.trim() || provider.name;
  const parsed = provider.configSchema.safeParse(input.config);
  if (!parsed.success) throw new UserError(parsed.error.issues[0]?.message ?? "Check the settings and try again.");
  const row = await db
    .insertInto("integrations")
    .values({ provider: provider.id, name: name.slice(0, 80), config: JSON.stringify(parsed.data) })
    .returning("id")
    .executeTakeFirstOrThrow();
  await audit(db, { actorId: actor.id, action: "integration.created", targetType: "integration", targetId: row.id, details: { provider: provider.id, name }, ip: actor.ip });
  return row.id;
}

export async function setIntegrationEnabled(db: Kysely<Database>, actor: Actor, id: number, enabled: boolean) {
  assertCan(actor, "admin.integrations");
  await db.updateTable("integrations").set({ enabled, updated_at: new Date() }).where("id", "=", id).execute();
  await audit(db, { actorId: actor.id, action: enabled ? "integration.enabled" : "integration.disabled", targetType: "integration", targetId: id, ip: actor.ip });
}

export async function deleteIntegration(db: Kysely<Database>, actor: Actor, id: number) {
  assertCan(actor, "admin.integrations");
  await db.deleteFrom("integrations").where("id", "=", id).execute();
  await audit(db, { actorId: actor.id, action: "integration.deleted", targetType: "integration", targetId: id, ip: actor.ip });
}

export async function enabledIntegrationIds(db: Kysely<Database>): Promise<number[]> {
  const rows = await db.selectFrom("integrations").select("id").where("enabled", "=", true).execute();
  return rows.map((r) => r.id);
}

/** Worker side: send one event to one integration. Throws on failure so the job is retried. */
export async function deliverEvent(db: Kysely<Database>, integrationId: number, event: DomainEvent): Promise<"sent" | "skipped"> {
  const row = await db.selectFrom("integrations").selectAll().where("id", "=", integrationId).executeTakeFirst();
  if (!row || !row.enabled) return "skipped";
  const provider = getProvider(row.provider);
  if (!provider) return "skipped";
  const config = provider.configSchema.safeParse(row.config);
  if (!config.success) throw new Error(`Integration ${row.name} has invalid settings`);
  await provider.handleEvent(event, config.data);
  return "sent";
}
