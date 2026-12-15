import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { Field } from "@/components/Field";
import { requirePermission } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { listRoles } from "@/lib/services/roles";
import { listGroups } from "@/lib/services/groups";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import { AgentFields } from "../AgentFields";
import { createAgentAction } from "../actions";

export const metadata: Metadata = { title: "Add agent" };

export default async function NewAgentPage() {
  await requirePermission("admin.agents");
  const db = getDb();
  const [roles, groups] = await Promise.all([listRoles(db), listGroups(db)]);
  return (
    <>
      <div className="page-head">
        <div>
          <p><Link href="/admin/agents">Agents</Link></p>
          <h1>Add agent</h1>
        </div>
      </div>
      <div className="card">
        <ActionForm action={createAgentAction} submitLabel="Add agent">
          <AgentFields roles={roles} groups={groups} />
          <Field
            label="Temporary password"
            htmlFor="password"
            hint={`At least ${MIN_PASSWORD_LENGTH} characters. Share it securely; the agent can change it after signing in. Email invitations arrive with the email channel.`}
          >
            <input id="password" name="password" type="password" autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} required />
          </Field>
        </ActionForm>
      </div>
    </>
  );
}
