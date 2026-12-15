import type { Metadata } from "next";
import { ActionForm } from "@/components/ActionForm";
import { Field } from "@/components/Field";
import { requirePermission } from "@/lib/auth/session";
import { loadBranding } from "@/lib/branding-server";
import { saveBrandingAction } from "./actions";

export const metadata: Metadata = { title: "Branding" };

export default async function BrandingPage() {
  await requirePermission("admin.branding");
  const b = await loadBranding();
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Branding</h1>
          <p>Name, colours and logo used across the agent workspace and, later, the customer portal and emails.</p>
        </div>
      </div>
      <div className="card">
        <ActionForm action={saveBrandingAction} submitLabel="Save branding">
          <Field label="Helpdesk name" htmlFor="helpdeskName">
            <input id="helpdeskName" name="helpdeskName" type="text" defaultValue={b.helpdeskName} required />
          </Field>
          <Field label="Customer portal title" htmlFor="portalTitle">
            <input id="portalTitle" name="portalTitle" type="text" defaultValue={b.portalTitle} required />
          </Field>
          <Field label="Support email address" htmlFor="supportEmail" hint="Where customers write in. Sending and receiving are set up in the email step.">
            <input id="supportEmail" name="supportEmail" type="email" defaultValue={b.supportEmail} required />
          </Field>
          <div style={{ display: "flex", gap: "2rem" }}>
            <Field label="Main colour" htmlFor="primaryColour">
              <input id="primaryColour" name="primaryColour" type="color" defaultValue={b.primaryColour} />
            </Field>
            <Field label="Accent colour" htmlFor="accentColour">
              <input id="accentColour" name="accentColour" type="color" defaultValue={b.accentColour} />
            </Field>
          </div>
          <Field label="Logo" htmlFor="logo" hint="PNG, JPEG, WebP or GIF, up to 512 KB.">
            {b.hasLogo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src="/api/branding/logo" alt="Current logo" style={{ maxHeight: 48, maxWidth: 200, marginBottom: 8 }} />
            )}
            <input id="logo" name="logo" type="file" accept="image/png,image/jpeg,image/webp,image/gif" />
          </Field>
          {b.hasLogo && (
            <label className="check">
              <input type="checkbox" name="removeLogo" /> Remove the current logo
            </label>
          )}
        </ActionForm>
      </div>
    </>
  );
}
