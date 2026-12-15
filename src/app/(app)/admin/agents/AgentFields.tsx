import { Field } from "@/components/Field";
import { TICKET_SCOPES } from "@/lib/services/agents";

type Option = { id: number; name: string };

export function AgentFields({
  roles,
  groups,
  values,
}: {
  roles: (Option & { description: string })[];
  groups: Option[];
  values?: { name: string; email: string; job_title: string; role_id: number; ticket_scope: string; groupIds: number[] };
}) {
  return (
    <>
      <Field label="Name" htmlFor="name">
        <input id="name" name="name" type="text" defaultValue={values?.name} required />
      </Field>
      <Field label="Email" htmlFor="email">
        <input id="email" name="email" type="email" defaultValue={values?.email} required />
      </Field>
      <Field label="Job title" htmlFor="jobTitle">
        <input id="jobTitle" name="jobTitle" type="text" defaultValue={values?.job_title} />
      </Field>
      <Field label="Role" htmlFor="roleId" hint="What they can do. See Roles for details.">
        <select id="roleId" name="roleId" defaultValue={values?.role_id ?? roles.find((r) => r.name === "Agent")?.id} required>
          {roles.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Ticket access" htmlFor="ticketScope" hint="Which tickets they can see.">
        <select id="ticketScope" name="ticketScope" defaultValue={values?.ticket_scope ?? "all"}>
          {TICKET_SCOPES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </Field>
      <fieldset>
        <legend>Groups</legend>
        {groups.length === 0 ? (
          <p className="hint">No groups yet.</p>
        ) : (
          <div className="checks">
            {groups.map((g) => (
              <label key={g.id} className="check">
                <input type="checkbox" name="groupIds" value={g.id} defaultChecked={values?.groupIds.includes(g.id)} />
                {g.name}
              </label>
            ))}
          </div>
        )}
      </fieldset>
    </>
  );
}
