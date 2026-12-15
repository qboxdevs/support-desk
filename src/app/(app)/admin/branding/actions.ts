"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { actorFor, requirePermission } from "@/lib/auth/session";
import { updateBranding } from "@/lib/services/branding";
import { formAction, str, type FormState } from "@/lib/actions";

export async function saveBrandingAction(_: FormState, form: FormData): Promise<FormState> {
  const actor = await actorFor(await requirePermission("admin.branding"));
  return formAction(async () => {
    const file = form.get("logo");
    let logo: { mimeType: string; data: Buffer } | "remove" | undefined;
    if (form.get("removeLogo") === "on") logo = "remove";
    else if (file instanceof File && file.size > 0) {
      logo = { mimeType: file.type, data: Buffer.from(await file.arrayBuffer()) };
    }
    await updateBranding(
      getDb(),
      actor,
      {
        helpdeskName: str(form, "helpdeskName"),
        portalTitle: str(form, "portalTitle"),
        supportEmail: str(form, "supportEmail"),
        primaryColour: str(form, "primaryColour"),
        accentColour: str(form, "accentColour"),
      },
      logo,
    );
    revalidatePath("/", "layout");
    return "Branding saved.";
  });
}
