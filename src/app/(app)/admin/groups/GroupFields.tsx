import { Field } from "@/components/Field";

export function GroupFields({
  agents,
  values,
}: {
  agents: { id: number; name: string; active: boolean }[];
  values?: { name: string; description: string; agentIds: number[] };
}) {
  return (
    <>
      <Field label="Name" htmlFor="name">
        <input id="name" name="name" type="text" defaultValue={values?.name} required />
      </Field>
      <Field label="Description" htmlFor="description">
        <textarea id="description" name="description" rows={2} defaultValue={values?.description} />
      </Field>
      <fieldset>
        <legend>Members</legend>
        <div className="checks">
          {agents.map((a) => (
            <label key={a.id} className="check">
              <input type="checkbox" name="agentIds" value={a.id} defaultChecked={values?.agentIds.includes(a.id)} />
              {a.name}
              {!a.active && <span className="muted"> (deactivated)</span>}
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}
