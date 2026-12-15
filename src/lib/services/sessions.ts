import type { Kysely } from "kysely";
import type { Database } from "../db/types";
import { hashToken, newToken } from "../auth/tokens";

export const SESSION_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

export type SessionAgent = {
  sessionId: string;
  expiresAt: Date;
  id: number;
  email: string;
  name: string;
  roleId: number;
  roleName: string;
  permissions: string[];
  ticketScope: "all" | "groups" | "own";
};

export async function createSession(
  db: Kysely<Database>,
  agentId: number,
  meta: { userAgent?: string | null; ip?: string | null } = {},
): Promise<{ token: string; expiresAt: Date }> {
  const token = newToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * DAY_MS);
  await db
    .insertInto("sessions")
    .values({
      id: hashToken(token),
      agent_id: agentId,
      expires_at: expiresAt,
      user_agent: meta.userAgent?.slice(0, 300) ?? null,
      ip: meta.ip ?? null,
    })
    .execute();
  return { token, expiresAt };
}

/** Resolves a cookie token to an active agent, extending the session when it is past half-life. */
export async function validateSession(db: Kysely<Database>, token: string): Promise<SessionAgent | null> {
  const id = hashToken(token);
  const row = await db
    .selectFrom("sessions")
    .innerJoin("agents", "agents.id", "sessions.agent_id")
    .innerJoin("roles", "roles.id", "agents.role_id")
    .select([
      "sessions.id as session_id",
      "sessions.expires_at",
      "agents.id",
      "agents.email",
      "agents.name",
      "agents.active",
      "agents.ticket_scope",
      "roles.id as role_id",
      "roles.name as role_name",
      "roles.permissions",
    ])
    .where("sessions.id", "=", id)
    .executeTakeFirst();
  if (!row) return null;
  const expiresAt = new Date(row.expires_at);
  if (expiresAt.getTime() <= Date.now() || !row.active) {
    await db.deleteFrom("sessions").where("id", "=", id).execute();
    return null;
  }
  let newExpiry = expiresAt;
  if (expiresAt.getTime() - Date.now() < (SESSION_DAYS * DAY_MS) / 2) {
    newExpiry = new Date(Date.now() + SESSION_DAYS * DAY_MS);
    await db.updateTable("sessions").set({ expires_at: newExpiry }).where("id", "=", id).execute();
  }
  return {
    sessionId: row.session_id,
    expiresAt: newExpiry,
    id: row.id,
    email: row.email,
    name: row.name,
    roleId: row.role_id,
    roleName: row.role_name,
    permissions: row.permissions,
    ticketScope: row.ticket_scope,
  };
}

export async function deleteSession(db: Kysely<Database>, token: string): Promise<void> {
  await db.deleteFrom("sessions").where("id", "=", hashToken(token)).execute();
}

export async function deleteAgentSessions(db: Kysely<Database>, agentId: number, exceptSessionId?: string) {
  let q = db.deleteFrom("sessions").where("agent_id", "=", agentId);
  if (exceptSessionId) q = q.where("id", "!=", exceptSessionId);
  await q.execute();
}

export async function purgeExpiredSessions(db: Kysely<Database>): Promise<number> {
  const result = await db.deleteFrom("sessions").where("expires_at", "<", new Date()).executeTakeFirst();
  return Number(result.numDeletedRows);
}
