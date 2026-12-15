"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { actorFor, requirePermission } from "@/lib/auth/session";
import { createIntegration, deleteIntegration, setIntegrationEnabled } from "@/lib/services/integrations";
import { getProvider } from "@/lib/integrations/registry";
import { publishEvent } from "@/lib/events";
import { formAction, str, type FormState } from "@/lib/actions";
import { UserError } from "@/lib/errors";

export async function addIntegrationAction(providerId: string, _: FormState, form: FormData): Promise<FormState> {
  const actor = await actorFor(await requirePermission("admin.integrations"));
  return formAction(async () => {
    const provider = getProvider(providerId);
    if (!provider) throw new UserError("Unknown integration type.");
    const config = Object.fromEntries(provider.fields.map((f) => [f.key, str(form, f.key)]));
    await createIntegration(getDb(), actor, { provider: providerId, name: str(form, "name"), config });
    revalidatePath("/admin/integrations");
    return `${provider.name} added.`;
  });
}

export async function toggleIntegrationAction(id: number, enabled: boolean): Promise<FormState> {
  const actor = await actorFor(await requirePermission("admin.integrations"));
  return formAction(async () => {
    await setIntegrationEnabled(getDb(), actor, id, enabled);
    revalidatePath("/admin/integrations");
  });
}

export async function deleteIntegrationAction(id: number): Promise<FormState> {
  const actor = await actorFor(await requirePermission("admin.integrations"));
  return formAction(async () => {
    await deleteIntegration(getDb(), actor, id);
    revalidatePath("/admin/integrations");
  });
}

export async function sendTestEventAction(): Promise<FormState> {
  const agent = await requirePermission("admin.integrations");
  await publishEvent("test.ping", { by: agent.email });
  return { ok: "Test event queued. Enabled integrations will receive it within a few seconds." };
}
