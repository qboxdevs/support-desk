import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { requirePermission } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { listAgents } from "@/lib/services/agents";
import { GroupFields } from "../GroupFields";
import { createGroupAction } from "../actions";

export const metadata: Metadata = { title: "Add group" };

export default async function NewGroupPage() {
  await requirePermission("admin.groups");
  const agents = await listAgents(getDb());
  return (
    <>
      <div className="page-head">
        <div>
          <p><Link href="/admin/groups">Groups</Link></p>
          <h1>Add group</h1>
        </div>
      </div>
      <div className="card">
        <ActionForm action={createGroupAction} submitLabel="Add group">
          <GroupFields agents={agents} />
        </ActionForm>
      </div>
    </>
  );
}
