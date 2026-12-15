import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { BrandMark } from "@/components/BrandMark";
import { Field } from "@/components/Field";
import { getDb } from "@/lib/db";
import { getCurrentAgent } from "@/lib/auth/session";
import { loadBranding } from "@/lib/branding-server";
import { countAgents } from "@/lib/services/agents";
import { signIn } from "./actions";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  if ((await countAgents(getDb())) === 0) redirect("/setup");
  if (await getCurrentAgent()) redirect("/dashboard");
  const branding = await loadBranding();
  return (
    <main className="auth-page">
      <div className="auth-card">
        <BrandMark branding={branding} />
        <h1>Sign in</h1>
        <p className="muted">Agent sign-in for {branding.helpdeskName}.</p>
        <ActionForm action={signIn} submitLabel="Sign in" pendingLabel="Signing in…">
          <Field label="Email" htmlFor="email">
            <input id="email" name="email" type="email" autoComplete="username" required autoFocus />
          </Field>
          <Field label="Password" htmlFor="password">
            <input id="password" name="password" type="password" autoComplete="current-password" required />
          </Field>
        </ActionForm>
      </div>
    </main>
  );
}
