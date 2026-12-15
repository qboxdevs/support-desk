import type { Metadata } from "next";
import Link from "next/link";
import { requirePermission } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { listAgents, TICKET_SCOPES } from "@/lib/services/agents";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Agents" };

export default async function AgentsPage() {
  await requirePermission("admin.agents");
  const agents = await listAgents(getDb());
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Agents</h1>
          <p>The people who work tickets.</p>
        </div>
        <Link className="button" href="/admin/agents/new">
          Add agent
        </Link>
      </div>
      <table className="table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Role</th>
            <th>Groups</th>
            <th>Ticket access</th>
            <th>Last sign-in</th>
          </tr>
        </thead>
        <tbody>
          {agents.map((a) => (
            <tr key={a.id}>
              <td>
                <Link href={`/admin/agents/${a.id}`}>{a.name}</Link>
                {!a.active && <span className="badge badge-off" style={{ marginLeft: 6 }}>Deactivated</span>}
                <div className="muted">{a.email}</div>
              </td>
              <td>{a.role_name}</td>
              <td>
                {a.group_names.length ? a.group_names.map((g) => <span key={g} className="badge">{g}</span>) : <span className="muted">None</span>}
              </td>
              <td>{TICKET_SCOPES.find((s) => s.value === a.ticket_scope)?.label.split(",")[0]}</td>
              <td className="muted">{a.last_login_at ? formatDateTime(a.last_login_at) : "Never"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
