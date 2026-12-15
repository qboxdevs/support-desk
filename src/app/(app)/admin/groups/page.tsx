import type { Metadata } from "next";
import Link from "next/link";
import { requirePermission } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { listGroups } from "@/lib/services/groups";

export const metadata: Metadata = { title: "Groups" };

export default async function GroupsPage() {
  await requirePermission("admin.groups");
  const groups = await listGroups(getDb());
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Groups</h1>
          <p>Teams that tickets are routed to.</p>
        </div>
        <Link className="button" href="/admin/groups/new">
          Add group
        </Link>
      </div>
      {groups.length === 0 ? (
        <div className="card">No groups yet.</div>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Description</th>
              <th>Members</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <tr key={g.id}>
                <td>
                  <Link href={`/admin/groups/${g.id}`}>{g.name}</Link>
                </td>
                <td className="muted">{g.description}</td>
                <td>{g.member_count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
