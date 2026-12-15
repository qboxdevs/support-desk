import type { Kysely } from "kysely";
import type { Database } from "../db/types";

export type AuditEntry = {
  actorId: number | null;
  action: string;
  targetType?: string;
  targetId?: string | number;
  details?: Record<string, unknown>;
  ip?: string | null;
};

export async function audit(db: Kysely<Database>, entry: AuditEntry): Promise<void> {
  await db
    .insertInto("audit_log")
    .values({
      actor_id: entry.actorId,
      action: entry.action,
      target_type: entry.targetType ?? null,
      target_id: entry.targetId === undefined ? null : String(entry.targetId),
      details: JSON.stringify(entry.details ?? {}),
      ip: entry.ip ?? null,
    })
    .execute();
}

export async function listAudit(db: Kysely<Database>, { limit = 100, before }: { limit?: number; before?: string } = {}) {
  let q = db
    .selectFrom("audit_log")
    .leftJoin("agents", "agents.id", "audit_log.actor_id")
    .select([
      "audit_log.id",
      "audit_log.action",
      "audit_log.target_type",
      "audit_log.target_id",
      "audit_log.details",
      "audit_log.ip",
      "audit_log.created_at",
      "agents.name as actor_name",
      "agents.email as actor_email",
    ])
    .orderBy("audit_log.id", "desc")
    .limit(limit);
  if (before) q = q.where("audit_log.id", "<", before);
  return q.execute();
}
