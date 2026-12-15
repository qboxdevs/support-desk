import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { BrandMark } from "@/components/BrandMark";
import { Field } from "@/components/Field";
import { getDb } from "@/lib/db";
import { loadBranding } from "@/lib/branding-server";
import { countAgents } from "@/lib/services/agents";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import { completeSetup } from "./actions";
import { setupTokenRequired } from "./token";

export const metadata: Metadata = { title: "Set up" };

export default async function SetupPage() {
  if ((await countAgents(getDb())) > 0) redirect("/login");
  const branding = await loadBranding();
  return (
    <main className="auth-page">
      <div className="auth-card">
        <BrandMark branding={branding} />
        <h1>Welcome</h1>
        <p className="muted">Create the first account owner. You can add the rest of the team afterwards.</p>
        <ActionForm action={completeSetup} submitLabel="Create account" pendingLabel="Creating…">
          {setupTokenRequired() && (
            <Field label="Setup code" htmlFor="token" hint="The SETUP_TOKEN value from the server's settings.">
              <input id="token" name="token" type="password" required />
            </Field>
          )}
          <Field label="Your name" htmlFor="name">
            <input id="name" name="name" type="text" autoComplete="name" required />
          </Field>
          <Field label="Email" htmlFor="email">
            <input id="email" name="email" type="email" autoComplete="username" required />
          </Field>
          <Field label="Password" htmlFor="password" hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}>
            <input id="password" name="password" type="password" autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} required />
          </Field>
          <Field label="Confirm password" htmlFor="confirm">
            <input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
          </Field>
        </ActionForm>
      </div>
    </main>
  );
}
