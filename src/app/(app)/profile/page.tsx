import type { Metadata } from "next";
import { ActionForm } from "@/components/ActionForm";
import { Field } from "@/components/Field";
import { requireAgent } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { getAgent } from "@/lib/services/agents";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import { changePassword, saveProfile } from "./actions";

export const metadata: Metadata = { title: "My profile" };

const TIME_ZONES = Intl.supportedValuesOf("timeZone");

export default async function ProfilePage() {
  const session = await requireAgent();
  const agent = (await getAgent(getDb(), session.id))!;
  return (
    <>
      <div className="page-head">
        <div>
          <h1>My profile</h1>
          <p>
            {agent.email} · {session.roleName}
          </p>
        </div>
      </div>
      <section className="card">
        <h2 style={{ marginTop: 0 }}>Details</h2>
        <ActionForm action={saveProfile} submitLabel="Save profile">
          <Field label="Name" htmlFor="name">
            <input id="name" name="name" type="text" defaultValue={agent.name} required />
          </Field>
          <Field label="Job title" htmlFor="jobTitle">
            <input id="jobTitle" name="jobTitle" type="text" defaultValue={agent.job_title} />
          </Field>
          <Field label="Time zone" htmlFor="timeZone">
            <select id="timeZone" name="timeZone" defaultValue={agent.time_zone}>
              {TIME_ZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Email signature" htmlFor="signature" hint="Added to the end of your replies to customers.">
            <textarea id="signature" name="signature" rows={4} defaultValue={agent.signature} />
          </Field>
        </ActionForm>
      </section>
      <section className="card">
        <h2 style={{ marginTop: 0 }}>Change password</h2>
        <ActionForm action={changePassword} submitLabel="Change password">
          <Field label="Current password" htmlFor="current">
            <input id="current" name="current" type="password" autoComplete="current-password" required />
          </Field>
          <Field label="New password" htmlFor="next" hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}>
            <input id="next" name="next" type="password" autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} required />
          </Field>
          <Field label="Confirm new password" htmlFor="confirm">
            <input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
          </Field>
        </ActionForm>
      </section>
    </>
  );
}
