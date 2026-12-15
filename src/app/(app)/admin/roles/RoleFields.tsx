import { Field } from "@/components/Field";
import { PERMISSION_GROUPS, PERMISSIONS } from "@/lib/permissions";

export function RoleFields({
  values,
  readOnly = false,
}: {
  values?: { name: string; description: string; permissions: string[] };
  readOnly?: boolean;
}) {
  return (
    <>
      <Field label="Name" htmlFor="name">
        <input id="name" name="name" type="text" defaultValue={values?.name} required disabled={readOnly} />
      </Field>
      <Field label="Description" htmlFor="description">
        <input id="description" name="description" type="text" defaultValue={values?.description} disabled={readOnly} />
      </Field>
      {PERMISSION_GROUPS.map((group) => (
        <fieldset key={group.label}>
          <legend>{group.label}</legend>
          <div className="checks">
            {group.keys
              .filter((key) => !(key === "account.owner" && !readOnly))
              .map((key) => (
                <label key={key} className="check">
                  <input
                    type="checkbox"
                    name="permissions"
                    value={key}
                    defaultChecked={values?.permissions.includes(key)}
                    disabled={readOnly}
                  />
                  {PERMISSIONS[key]}
                </label>
              ))}
          </div>
        </fieldset>
      ))}
    </>
  );
}
