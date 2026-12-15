import { sql, type Kysely } from "kysely";
import { z } from "zod";
import type { Database, TicketScope } from "../db/types";
import { UserError, isUniqueViolation } from "../errors";
import { hashPassword, passwordProblem, verifyPassword } from "../auth/password";
import { OWNER_ROLE } from "../permissions";
import { assertCan, type Actor } from "./actor";
import { audit } from "./audit";
import { deleteAgentSessions } from "./sessions";
import { publishEvent } from "../events";

export const TICKET_SCOPES: { value: TicketScope; label: string }[] = [
  { value: "all", label: "All tickets" },
  { value: "groups", label: "Tickets in their groups, plus tickets assigned to them" },
  { value: "own", label: "Only tickets assigned to them" },
];

const agentInput = z.object({
  name: z.string().trim().min(1, "Enter a name").max(120),
  email: z.email("Enter a valid email address").transform((e) => e.toLowerCase()),
  roleId: z.coerce.number().int().positive("Choose a role"),
  ticketScope: z.enum(["all", "groups", "own"]),
  jobTitle: z.string().trim().max(120).default(""),
  groupIds: z.array(z.coerce.number().int().positive()).default([]),
});
export type AgentInput = z.input<typeof agentInput>;

function parse<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const result = schema.safeParse(input);
  if (!result.success) throw new UserError(result.error.issues[0]?.message ?? "Check the form and try again.");
  return result.data;
}

async function ownerRoleId(db: Kysely<Database>): Promise<number> {
  const role = await db
    .selectFrom("roles")
    .select("id")
    .where("name", "=", OWNER_ROLE)
    .where("is_system", "=", true)
    .executeTakeFirstOrThrow();
  return role.id;
}

async function activeOwnerCount(db: Kysely<Database>, ownerId: number): Promise<number> {
  const row = await db
    .selectFrom("agents")
    .select((eb) => eb.fn.countAll<string>().as("n"))
    .where("role_id", "=", ownerId)
    .where("active", "=", true)
    .executeTakeFirstOrThrow();
  return Number(row.n);
}

export async function countAgents(db: Kysely<Database>): Promise<number> {
  const row = await db
    .selectFrom("agents")
    .select((eb) => eb.fn.countAll<string>().as("n"))
    .executeTakeFirstOrThrow();
  return Number(row.n);
}

export async function listAgents(db: Kysely<Database>) {
  return db
    .selectFrom("agents")
    .innerJoin("roles", "roles.id", "agents.role_id")
    .select([
      "agents.id",
      "agents.name",
      "agents.email",
      "agents.job_title",
      "agents.active",
      "agents.ticket_scope",
      "agents.last_login_at",
      "roles.name as role_name",
      sql<string[]>`coalesce((
        select array_agg(g.name order by g.name) from group_members gm
        join groups g on g.id = gm.group_id where gm.agent_id = agents.id
      ), '{}')`.as("group_names"),
    ])
    .orderBy("agents.active", "desc")
    .orderBy("agents.name")
    .execute();
}

export async function getAgent(db: Kysely<Database>, id: number) {
  const agent = await db
    .selectFrom("agents")
    .select([
      "id",
      "name",
      "email",
      "role_id",
      "ticket_scope",
      "job_title",
      "signature",
      "time_zone",
      "active",
      "last_login_at",
      "created_at",
    ])
    .where("id", "=", id)
    .executeTakeFirst();
  if (!agent) return null;
  const groups = await db.selectFrom("group_members").select("group_id").where("agent_id", "=", id).execute();
  return { ...agent, groupIds: groups.map((g) => g.group_id) };
}

async function assertMayAssignRole(db: Kysely<Database>, actor: Actor, roleId: number) {
  const role = await db.selectFrom("roles").select(["id", "permissions"]).where("id", "=", roleId).executeTakeFirst();
  if (!role) throw new UserError("That role no longer exists.");
  if (role.permissions.includes("account.owner") && !actor.permissions.includes("account.owner")) {
    throw new UserError("Only an account owner can give someone owner access.");
  }
}

async function setGroups(db: Kysely<Database>, agentId: number, groupIds: number[]) {
  await db.deleteFrom("group_members").where("agent_id", "=", agentId).execute();
  if (groupIds.length) {
    await db
      .insertInto("group_members")
      .values([...new Set(groupIds)].map((group_id) => ({ group_id, agent_id: agentId })))
      .execute();
  }
}

export async function createAgent(
  db: Kysely<Database>,
  actor: Actor,
  input: AgentInput & { password: string },
): Promise<number> {
  assertCan(actor, "admin.agents");
  const data = parse(agentInput, input);
  const problem = passwordProblem(input.password);
  if (problem) throw new UserError(`Temporary password: ${problem.toLowerCase()}.`);
  await assertMayAssignRole(db, actor, data.roleId);
  const passwordHash = await hashPassword(input.password);
  try {
    const id = await db.transaction().execute(async (trx) => {
      const row = await trx
        .insertInto("agents")
        .values({
          name: data.name,
          email: data.email,
          role_id: data.roleId,
          ticket_scope: data.ticketScope,
          job_title: data.jobTitle,
          password_hash: passwordHash,
        })
        .returning("id")
        .executeTakeFirstOrThrow();
      await setGroups(trx, row.id, data.groupIds);
      await audit(trx, {
        actorId: actor.id,
        action: "agent.created",
        targetType: "agent",
        targetId: row.id,
        details: { email: data.email, roleId: data.roleId },
        ip: actor.ip,
      });
      return row.id;
    });
    await publishEvent("agent.created", { id, name: data.name, email: data.email });
    return id;
  } catch (error) {
    if (isUniqueViolation(error)) throw new UserError("An agent with that email already exists.");
    throw error;
  }
}

export async function updateAgent(db: Kysely<Database>, actor: Actor, id: number, input: AgentInput): Promise<void> {
  assertCan(actor, "admin.agents");
  const data = parse(agentInput, input);
  const existing = await db.selectFrom("agents").select(["role_id", "active"]).where("id", "=", id).executeTakeFirst();
  if (!existing) throw new UserError("That agent no longer exists.");
  const ownerId = await ownerRoleId(db);
  if (existing.role_id === ownerId && !actor.permissions.includes("account.owner")) {
    throw new UserError("Only an account owner can change another owner.");
  }
  await assertMayAssignRole(db, actor, data.roleId);
  if (existing.role_id === ownerId && data.roleId !== ownerId && existing.active) {
    if ((await activeOwnerCount(db, ownerId)) <= 1) {
      throw new UserError("There must always be at least one active account owner.");
    }
  }
  try {
    await db.transaction().execute(async (trx) => {
      await trx
        .updateTable("agents")
        .set({
          name: data.name,
          email: data.email,
          role_id: data.roleId,
          ticket_scope: data.ticketScope,
          job_title: data.jobTitle,
          updated_at: new Date(),
        })
        .where("id", "=", id)
        .execute();
      await setGroups(trx, id, data.groupIds);
      await audit(trx, {
        actorId: actor.id,
        action: "agent.updated",
        targetType: "agent",
        targetId: id,
        details: { email: data.email, roleId: data.roleId, ticketScope: data.ticketScope, groupIds: data.groupIds },
        ip: actor.ip,
      });
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new UserError("An agent with that email already exists.");
    throw error;
  }
}

export async function setAgentActive(db: Kysely<Database>, actor: Actor, id: number, active: boolean): Promise<void> {
  assertCan(actor, "admin.agents");
  if (id === actor.id && !active) throw new UserError("You can't deactivate your own account.");
  const existing = await db.selectFrom("agents").select(["role_id", "active"]).where("id", "=", id).executeTakeFirst();
  if (!existing) throw new UserError("That agent no longer exists.");
  const ownerId = await ownerRoleId(db);
  if (existing.role_id === ownerId && !actor.permissions.includes("account.owner")) {
    throw new UserError("Only an account owner can change another owner.");
  }
  if (!active && existing.role_id === ownerId && existing.active && (await activeOwnerCount(db, ownerId)) <= 1) {
    throw new UserError("There must always be at least one active account owner.");
  }
  await db.updateTable("agents").set({ active, updated_at: new Date() }).where("id", "=", id).execute();
  if (!active) await deleteAgentSessions(db, id);
  await audit(db, {
    actorId: actor.id,
    action: active ? "agent.reactivated" : "agent.deactivated",
    targetType: "agent",
    targetId: id,
    ip: actor.ip,
  });
}

export async function resetAgentPassword(db: Kysely<Database>, actor: Actor, id: number, password: string) {
  assertCan(actor, "admin.agents");
  const problem = passwordProblem(password);
  if (problem) throw new UserError(`${problem}.`);
  const existing = await db.selectFrom("agents").select(["role_id"]).where("id", "=", id).executeTakeFirst();
  if (!existing) throw new UserError("That agent no longer exists.");
  if (existing.role_id === (await ownerRoleId(db)) && !actor.permissions.includes("account.owner")) {
    throw new UserError("Only an account owner can change another owner.");
  }
  await db
    .updateTable("agents")
    .set({ password_hash: await hashPassword(password), updated_at: new Date() })
    .where("id", "=", id)
    .execute();
  await deleteAgentSessions(db, id);
  await audit(db, { actorId: actor.id, action: "agent.password_reset", targetType: "agent", targetId: id, ip: actor.ip });
}

/** First-run: creates the first account owner. Fails once any agent exists. */
export async function createFirstOwner(
  db: Kysely<Database>,
  input: { name: string; email: string; password: string },
  ip?: string | null,
): Promise<number> {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  if (!name) throw new UserError("Enter your name.");
  if (!z.email().safeParse(email).success) throw new UserError("Enter a valid email address.");
  const problem = passwordProblem(input.password);
  if (problem) throw new UserError(`${problem}.`);
  const passwordHash = await hashPassword(input.password);
  const ownerId = await ownerRoleId(db);
  return db.transaction().execute(async (trx) => {
    // Serialise concurrent setup attempts.
    await sql`LOCK TABLE agents IN EXCLUSIVE MODE`.execute(trx);
    if ((await countAgents(trx)) > 0) throw new UserError("Setup has already been completed. Please sign in.");
    const row = await trx
      .insertInto("agents")
      .values({ name, email, password_hash: passwordHash, role_id: ownerId, ticket_scope: "all" })
      .returning("id")
      .executeTakeFirstOrThrow();
    await audit(trx, { actorId: row.id, action: "setup.completed", targetType: "agent", targetId: row.id, ip });
    return row.id;
  });
}

export async function authenticate(
  db: Kysely<Database>,
  email: string,
  password: string,
): Promise<{ id: number } | null> {
  const agent = await db
    .selectFrom("agents")
    .select(["id", "password_hash", "active"])
    .where(sql`lower(email)`, "=", email.trim().toLowerCase())
    .executeTakeFirst();
  const ok = await verifyPassword(password, agent?.password_hash ?? null);
  if (!agent || !ok || !agent.active) return null;
  await db.updateTable("agents").set({ last_login_at: new Date() }).where("id", "=", agent.id).execute();
  return { id: agent.id };
}

const profileInput = z.object({
  name: z.string().trim().min(1, "Enter your name").max(120),
  jobTitle: z.string().trim().max(120).default(""),
  signature: z.string().max(2000).default(""),
  timeZone: z.string().refine((tz) => {
    try {
      new Intl.DateTimeFormat("en-GB", { timeZone: tz });
      return true;
    } catch {
      return false;
    }
  }, "Choose a valid time zone"),
});

export async function updateOwnProfile(db: Kysely<Database>, agentId: number, input: z.input<typeof profileInput>) {
  const data = parse(profileInput, input);
  await db
    .updateTable("agents")
    .set({
      name: data.name,
      job_title: data.jobTitle,
      signature: data.signature,
      time_zone: data.timeZone,
      updated_at: new Date(),
    })
    .where("id", "=", agentId)
    .execute();
}

export async function changeOwnPassword(
  db: Kysely<Database>,
  agentId: number,
  currentSessionId: string,
  current: string,
  next: string,
) {
  const agent = await db.selectFrom("agents").select("password_hash").where("id", "=", agentId).executeTakeFirstOrThrow();
  if (!(await verifyPassword(current, agent.password_hash))) throw new UserError("Your current password is not right.");
  const problem = passwordProblem(next);
  if (problem) throw new UserError(`${problem}.`);
  await db
    .updateTable("agents")
    .set({ password_hash: await hashPassword(next), updated_at: new Date() })
    .where("id", "=", agentId)
    .execute();
  // Sign out other devices.
  await deleteAgentSessions(db, agentId, currentSessionId);
  await audit(db, { actorId: agentId, action: "agent.password_changed", targetType: "agent", targetId: agentId });
}
