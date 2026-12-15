import type { Metadata } from "next";
import Link from "next/link";
import { requirePermission } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { listRoles } from "@/lib/services/roles";

export const metadata: Metadata = { title: "Roles" };

export default async function RolesPage() {
  await requirePermission("admin.roles");
  const roles = await listRoles(getDb());
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Roles</h1>
          <p>What each agent is allowed to do. Built-in roles are fixed; add custom roles for anything else.</p>
        </div>
        <Link className="button" href="/admin/roles/new">
          Add role
        </Link>
      </div>
      <table className="table">
        <thead>
          <tr>
            <th>Role</th>
            <th>Description</th>
            <th>Agents</th>
          </tr>
        </thead>
        <tbody>
          {roles.map((r) => (
            <tr key={r.id}>
              <td>
                <Link href={`/admin/roles/${r.id}`}>{r.name}</Link>
                {r.is_system && <span className="badge" style={{ marginLeft: 6 }}>Built-in</span>}
              </td>
              <td className="muted">{r.description}</td>
              <td>{r.agent_count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
