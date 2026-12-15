"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { requireAgent } from "@/lib/auth/session";
import { changeOwnPassword, updateOwnProfile } from "@/lib/services/agents";
import { formAction, str, type FormState } from "@/lib/actions";
import { UserError } from "@/lib/errors";

export async function saveProfile(_: FormState, form: FormData): Promise<FormState> {
  const agent = await requireAgent();
  return formAction(async () => {
    await updateOwnProfile(getDb(), agent.id, {
      name: str(form, "name"),
      jobTitle: str(form, "jobTitle"),
      signature: str(form, "signature"),
      timeZone: str(form, "timeZone"),
    });
    revalidatePath("/", "layout");
    return "Profile saved.";
  });
}

export async function changePassword(_: FormState, form: FormData): Promise<FormState> {
  const agent = await requireAgent();
  return formAction(async () => {
    if (str(form, "next") !== str(form, "confirm")) throw new UserError("The new passwords don't match.");
    await changeOwnPassword(getDb(), agent.id, agent.sessionId, str(form, "current"), str(form, "next"));
    return "Password changed. Other devices have been signed out.";
  });
}
