import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { requirePermission } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { listAgents } from "@/lib/services/agents";
import { getGroup } from "@/lib/services/groups";
import { GroupFields } from "../GroupFields";
import { deleteGroupAction, updateGroupAction } from "../actions";

export const metadata: Metadata = { title: "Edit group" };

export default async function EditGroupPage({ params }: PageProps<"/admin/groups/[id]">) {
  await requirePermission("admin.groups");
  const id = Number((await params).id);
  const db = getDb();
  const [group, agents] = await Promise.all([Number.isInteger(id) ? getGroup(db, id) : null, listAgents(db)]);
  if (!group) notFound();
  return (
    <>
      <div className="page-head">
        <div>
          <p><Link href="/admin/groups">Groups</Link></p>
          <h1>{group.name}</h1>
        </div>
      </div>
      <section className="card">
        <ActionForm action={updateGroupAction.bind(null, group.id)} submitLabel="Save changes">
          <GroupFields agents={agents} values={group} />
        </ActionForm>
      </section>
      <section className="card">
        <h2 style={{ marginTop: 0 }}>Delete group</h2>
        <p className="muted">Members stay as agents; they are just removed from this group.</p>
        <ActionForm action={deleteGroupAction.bind(null, group.id)} submitLabel="Delete group" danger>
          {null}
        </ActionForm>
      </section>
    </>
  );
}
