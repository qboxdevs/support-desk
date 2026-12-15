import type { Metadata } from "next";
import { ActionForm } from "@/components/ActionForm";
import { Field } from "@/components/Field";
import { requirePermission } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { listIntegrations } from "@/lib/services/integrations";
import { getProvider, providers } from "@/lib/integrations/registry";
import { EVENT_TYPES } from "@/lib/events";
import { addIntegrationAction, deleteIntegrationAction, sendTestEventAction, toggleIntegrationAction } from "./actions";

export const metadata: Metadata = { title: "Integrations" };

export default async function IntegrationsPage() {
  await requirePermission("admin.integrations");
  const integrations = await listIntegrations(getDb());
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Integrations</h1>
          <p>Send helpdesk events to other tools. More connectors (for example a CRM or Trello) can be added later.</p>
        </div>
      </div>
      {integrations.length > 0 && (
        <table className="table" style={{ marginBottom: "1.25rem" }}>
          <thead>
            <tr>
              <th>Name</th>
              <th>Type</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {integrations.map((i) => (
              <tr key={i.id}>
                <td>
                  {i.name}
                  {typeof i.config.url === "string" && <div className="muted">{i.config.url}</div>}
                </td>
                <td>{getProvider(i.provider)?.name ?? i.provider}</td>
                <td>{i.enabled ? <span className="badge badge-ok">On</span> : <span className="badge badge-off">Off</span>}</td>
                <td style={{ display: "flex", gap: "0.5rem" }}>
                  <ActionForm action={toggleIntegrationAction.bind(null, i.id, !i.enabled)} submitLabel={i.enabled ? "Turn off" : "Turn on"} className="form-inline">
                    {null}
                  </ActionForm>
                  <ActionForm action={deleteIntegrationAction.bind(null, i.id)} submitLabel="Remove" className="form-inline" danger>
                    {null}
                  </ActionForm>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {integrations.length > 0 && (
        <div className="card">
          <ActionForm action={sendTestEventAction} submitLabel="Send a test event" pendingLabel="Sending…">
            {null}
          </ActionForm>
        </div>
      )}
      {providers.map((p) => (
        <section key={p.id} className="card">
          <h2 style={{ marginTop: 0 }}>Add {p.name.toLowerCase()}</h2>
          <p className="muted">{p.description}</p>
          <ActionForm action={addIntegrationAction.bind(null, p.id)} submitLabel={`Add ${p.name.toLowerCase()}`}>
            <Field label="Name" htmlFor={`${p.id}-name`}>
              <input id={`${p.id}-name`} name="name" type="text" placeholder={p.name} />
            </Field>
            {p.fields.map((f) => (
              <Field key={f.key} label={f.label} htmlFor={`${p.id}-${f.key}`} hint={f.help}>
                <input
                  id={`${p.id}-${f.key}`}
                  name={f.key}
                  type={f.type === "secret" ? "password" : f.type === "url" ? "url" : "text"}
                  defaultValue={f.key === "events" ? "*" : undefined}
                  autoComplete="off"
                />
              </Field>
            ))}
          </ActionForm>
        </section>
      ))}
      <p className="hint">Events available now: {EVENT_TYPES.join(", ")}. Ticket events arrive with ticketing.</p>
    </>
  );
}
