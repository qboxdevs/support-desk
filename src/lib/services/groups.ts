import { sql, type Kysely } from "kysely";
import { z } from "zod";
import type { Database } from "../db/types";
import { UserError, isUniqueViolation } from "../errors";
import { assertCan, type Actor } from "./actor";
import { audit } from "./audit";

const groupInput = z.object({
  name: z.string().trim().min(1, "Enter a group name").max(80),
  description: z.string().trim().max(500).default(""),
  agentIds: z.array(z.coerce.number().int().positive()).default([]),
});
export type GroupInput = z.input<typeof groupInput>;

function parse(input: unknown) {
  const result = groupInput.safeParse(input);
  if (!result.success) throw new UserError(result.error.issues[0]?.message ?? "Check the form and try again.");
  return result.data;
}

export async function listGroups(db: Kysely<Database>) {
  return db
    .selectFrom("groups")
    .select([
      "groups.id",
      "groups.name",
      "groups.description",
      sql<string>`(select count(*) from group_members gm where gm.group_id = groups.id)`.as("member_count"),
    ])
    .orderBy("groups.name")
    .execute();
}

export async function getGroup(db: Kysely<Database>, id: number) {
  const group = await db.selectFrom("groups").selectAll().where("id", "=", id).executeTakeFirst();
  if (!group) return null;
  const members = await db.selectFrom("group_members").select("agent_id").where("group_id", "=", id).execute();
  return { ...group, agentIds: members.map((m) => m.agent_id) };
}

async function setMembers(db: Kysely<Database>, groupId: number, agentIds: number[]) {
  await db.deleteFrom("group_members").where("group_id", "=", groupId).execute();
  if (agentIds.length) {
    await db
      .insertInto("group_members")
      .values([...new Set(agentIds)].map((agent_id) => ({ group_id: groupId, agent_id })))
      .execute();
  }
}

export async function createGroup(db: Kysely<Database>, actor: Actor, input: GroupInput): Promise<number> {
  assertCan(actor, "admin.groups");
  const data = parse(input);
  try {
    return await db.transaction().execute(async (trx) => {
      const row = await trx
        .insertInto("groups")
        .values({ name: data.name, description: data.description })
        .returning("id")
        .executeTakeFirstOrThrow();
      await setMembers(trx, row.id, data.agentIds);
      await audit(trx, { actorId: actor.id, action: "group.created", targetType: "group", targetId: row.id, details: { name: data.name }, ip: actor.ip });
      return row.id;
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new UserError("A group with that name already exists.");
    throw error;
  }
}

export async function updateGroup(db: Kysely<Database>, actor: Actor, id: number, input: GroupInput): Promise<void> {
  assertCan(actor, "admin.groups");
  const data = parse(input);
  try {
    await db.transaction().execute(async (trx) => {
      const result = await trx
        .updateTable("groups")
        .set({ name: data.name, description: data.description, updated_at: new Date() })
        .where("id", "=", id)
        .executeTakeFirst();
      if (!Number(result.numUpdatedRows)) throw new UserError("That group no longer exists.");
      await setMembers(trx, id, data.agentIds);
      await audit(trx, { actorId: actor.id, action: "group.updated", targetType: "group", targetId: id, details: { name: data.name, agentIds: data.agentIds }, ip: actor.ip });
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new UserError("A group with that name already exists.");
    throw error;
  }
}

export async function deleteGroup(db: Kysely<Database>, actor: Actor, id: number): Promise<void> {
  assertCan(actor, "admin.groups");
  const group = await db.selectFrom("groups").select("name").where("id", "=", id).executeTakeFirst();
  if (!group) return;
  await db.deleteFrom("groups").where("id", "=", id).execute();
  await audit(db, { actorId: actor.id, action: "group.deleted", targetType: "group", targetId: id, details: { name: group.name }, ip: actor.ip });
}
