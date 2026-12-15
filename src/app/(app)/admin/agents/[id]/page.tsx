import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { Field } from "@/components/Field";
import { requirePermission } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { getAgent } from "@/lib/services/agents";
import { listRoles } from "@/lib/services/roles";
import { listGroups } from "@/lib/services/groups";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import { formatDateTime } from "@/lib/format";
import { AgentFields } from "../AgentFields";
import { resetPasswordAction, setAgentActiveAction, updateAgentAction } from "../actions";

export const metadata: Metadata = { title: "Edit agent" };

export default async function EditAgentPage({ params, searchParams }: PageProps<"/admin/agents/[id]">) {
  const session = await requirePermission("admin.agents");
  const id = Number((await params).id);
  const db = getDb();
  const [agent, roles, groups] = await Promise.all([
    Number.isInteger(id) ? getAgent(db, id) : null,
    listRoles(db),
    listGroups(db),
  ]);
  if (!agent) notFound();
  const created = (await searchParams).created;
  return (
    <>
      <div className="page-head">
        <div>
          <p><Link href="/admin/agents">Agents</Link></p>
          <h1>
            {agent.name}{" "}
            {agent.active ? <span className="badge badge-ok">Active</span> : <span className="badge badge-off">Deactivated</span>}
          </h1>
          <p>Last sign-in: {agent.last_login_at ? formatDateTime(agent.last_login_at) : "never"}</p>
        </div>
      </div>
      {created && <p className="notice notice-ok">Agent added.</p>}
      <section className="card">
        <ActionForm action={updateAgentAction.bind(null, agent.id)} submitLabel="Save changes">
          <AgentFields roles={roles} groups={groups} values={agent} />
        </ActionForm>
      </section>
      <section className="card">
        <h2 style={{ marginTop: 0 }}>Reset password</h2>
        <ActionForm action={resetPasswordAction.bind(null, agent.id)} submitLabel="Reset password">
          <Field label="New temporary password" htmlFor="password" hint={`At least ${MIN_PASSWORD_LENGTH} characters. Signs the agent out everywhere.`}>
            <input id="password" name="password" type="password" autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} required />
          </Field>
        </ActionForm>
      </section>
      {agent.id !== session.id && (
        <section className="card">
          <h2 style={{ marginTop: 0 }}>{agent.active ? "Deactivate agent" : "Reactivate agent"}</h2>
          <p className="muted">
            {agent.active
              ? "They will be signed out and can't sign in again. Their history stays."
              : "They will be able to sign in again with their existing password."}
          </p>
          <ActionForm
            action={setAgentActiveAction.bind(null, agent.id, !agent.active)}
            submitLabel={agent.active ? "Deactivate" : "Reactivate"}
            danger={agent.active}
          >
            {null}
          </ActionForm>
        </section>
      )}
    </>
  );
}
