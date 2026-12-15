"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { actorFor, requirePermission } from "@/lib/auth/session";
import { createAgent, resetAgentPassword, setAgentActive, updateAgent, type AgentInput } from "@/lib/services/agents";
import { formAction, ids, str, type FormState } from "@/lib/actions";

function agentInput(form: FormData): AgentInput {
  return {
    name: str(form, "name"),
    email: str(form, "email"),
    roleId: str(form, "roleId"),
    ticketScope: str(form, "ticketScope") as AgentInput["ticketScope"],
    jobTitle: str(form, "jobTitle"),
    groupIds: ids(form, "groupIds"),
  };
}

export async function createAgentAction(_: FormState, form: FormData): Promise<FormState> {
  const actor = await actorFor(await requirePermission("admin.agents"));
  let id = 0;
  const result = await formAction(async () => {
    id = await createAgent(getDb(), actor, { ...agentInput(form), password: str(form, "password") });
  });
  if (result?.error) return result;
  revalidatePath("/admin/agents");
  redirect(`/admin/agents/${id}?created=1`);
}

export async function updateAgentAction(id: number, _: FormState, form: FormData): Promise<FormState> {
  const actor = await actorFor(await requirePermission("admin.agents"));
  return formAction(async () => {
    await updateAgent(getDb(), actor, id, agentInput(form));
    revalidatePath("/admin/agents");
    return "Agent saved.";
  });
}

export async function setAgentActiveAction(id: number, active: boolean): Promise<FormState> {
  const actor = await actorFor(await requirePermission("admin.agents"));
  return formAction(async () => {
    await setAgentActive(getDb(), actor, id, active);
    revalidatePath(`/admin/agents/${id}`);
    return active ? "Agent reactivated." : "Agent deactivated and signed out.";
  });
}

export async function resetPasswordAction(id: number, _: FormState, form: FormData): Promise<FormState> {
  const actor = await actorFor(await requirePermission("admin.agents"));
  return formAction(async () => {
    await resetAgentPassword(getDb(), actor, id, str(form, "password"));
    return "Password reset. Share it with the agent securely; they can change it under My profile.";
  });
}
