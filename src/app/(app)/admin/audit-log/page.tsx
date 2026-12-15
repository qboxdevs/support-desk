import type { Metadata } from "next";
import Link from "next/link";
import { requirePermission } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { listAudit } from "@/lib/services/audit";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Audit log" };

const PAGE = 100;

export default async function AuditLogPage({ searchParams }: PageProps<"/admin/audit-log">) {
  await requirePermission("admin.audit_log");
  const before = (await searchParams).before;
  const rows = await listAudit(getDb(), { limit: PAGE, before: typeof before === "string" && /^\d+$/.test(before) ? before : undefined });
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Audit log</h1>
          <p>Sign-ins and admin changes, newest first.</p>
        </div>
      </div>
      <table className="table">
        <thead>
          <tr>
            <th>When</th>
            <th>Who</th>
            <th>What</th>
            <th>Details</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="muted" style={{ whiteSpace: "nowrap" }}>{formatDateTime(r.created_at)}</td>
              <td>{r.actor_name ?? <span className="muted">Unknown</span>}</td>
              <td>
                <code>{r.action}</code>
                {r.target_type && (
                  <div className="muted">
                    {r.target_type} {r.target_id}
                  </div>
                )}
              </td>
              <td className="muted" style={{ fontSize: "0.85rem", wordBreak: "break-word" }}>
                {Object.keys(r.details).length ? JSON.stringify(r.details) : ""}
                {r.ip && <div>IP {r.ip}</div>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === PAGE && (
        <p style={{ marginTop: "1rem" }}>
          <Link href={`/admin/audit-log?before=${rows[rows.length - 1].id}`}>Older entries</Link>
        </p>
      )}
    </>
  );
}
