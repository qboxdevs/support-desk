import { sql, type Kysely } from "kysely";
import { z } from "zod";
import type { Database } from "../db/types";
import { UserError, isUniqueViolation } from "../errors";
import { normalisePermissions } from "../permissions";
import { assertCan, type Actor } from "./actor";
import { audit } from "./audit";

const roleInput = z.object({
  name: z.string().trim().min(1, "Enter a role name").max(60),
  description: z.string().trim().max(300).default(""),
  permissions: z.array(z.string()).default([]),
});
export type RoleInput = z.input<typeof roleInput>;

function parse(input: unknown) {
  const result = roleInput.safeParse(input);
  if (!result.success) throw new UserError(result.error.issues[0]?.message ?? "Check the form and try again.");
  // Owner access can only come from the built-in owner role.
  return { ...result.data, permissions: normalisePermissions(result.data.permissions).filter((p) => p !== "account.owner") };
}

export async function listRoles(db: Kysely<Database>) {
  return db
    .selectFrom("roles")
    .select([
      "roles.id",
      "roles.name",
      "roles.description",
      "roles.is_system",
      "roles.permissions",
      sql<string>`(select count(*) from agents a where a.role_id = roles.id)`.as("agent_count"),
    ])
    .orderBy("roles.is_system", "desc")
    .orderBy("roles.id")
    .execute();
}

export async function getRole(db: Kysely<Database>, id: number) {
  return db.selectFrom("roles").selectAll().where("id", "=", id).executeTakeFirst();
}

export async function createRole(db: Kysely<Database>, actor: Actor, input: RoleInput): Promise<number> {
  assertCan(actor, "admin.roles");
  const data = parse(input);
  try {
    const row = await db
      .insertInto("roles")
      .values({ name: data.name, description: data.description, permissions: data.permissions })
      .returning("id")
      .executeTakeFirstOrThrow();
    await audit(db, { actorId: actor.id, action: "role.created", targetType: "role", targetId: row.id, details: data, ip: actor.ip });
    return row.id;
  } catch (error) {
    if (isUniqueViolation(error)) throw new UserError("A role with that name already exists.");
    throw error;
  }
}

export async function updateRole(db: Kysely<Database>, actor: Actor, id: number, input: RoleInput): Promise<void> {
  assertCan(actor, "admin.roles");
  const data = parse(input);
  const role = await getRole(db, id);
  if (!role) throw new UserError("That role no longer exists.");
  if (role.is_system) throw new UserError("Built-in roles can't be changed. Create a custom role instead.");
  try {
    await db
      .updateTable("roles")
      .set({ name: data.name, description: data.description, permissions: data.permissions, updated_at: new Date() })
      .where("id", "=", id)
      .execute();
  } catch (error) {
    if (isUniqueViolation(error)) throw new UserError("A role with that name already exists.");
    throw error;
  }
  await audit(db, { actorId: actor.id, action: "role.updated", targetType: "role", targetId: id, details: data, ip: actor.ip });
}

export async function deleteRole(db: Kysely<Database>, actor: Actor, id: number): Promise<void> {
  assertCan(actor, "admin.roles");
  const role = await getRole(db, id);
  if (!role) return;
  if (role.is_system) throw new UserError("Built-in roles can't be deleted.");
  const inUse = await db.selectFrom("agents").select("id").where("role_id", "=", id).executeTakeFirst();
  if (inUse) throw new UserError("Move agents off this role before deleting it.");
  await db.deleteFrom("roles").where("id", "=", id).execute();
  await audit(db, { actorId: actor.id, action: "role.deleted", targetType: "role", targetId: id, details: { name: role.name }, ip: actor.ip });
}
