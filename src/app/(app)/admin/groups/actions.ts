"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { actorFor, requirePermission } from "@/lib/auth/session";
import { createGroup, deleteGroup, updateGroup, type GroupInput } from "@/lib/services/groups";
import { formAction, ids, str, type FormState } from "@/lib/actions";

function groupInput(form: FormData): GroupInput {
  return { name: str(form, "name"), description: str(form, "description"), agentIds: ids(form, "agentIds") };
}

export async function createGroupAction(_: FormState, form: FormData): Promise<FormState> {
  const actor = await actorFor(await requirePermission("admin.groups"));
  const result = await formAction(async () => {
    await createGroup(getDb(), actor, groupInput(form));
  });
  if (result?.error) return result;
  revalidatePath("/admin/groups");
  redirect("/admin/groups");
}

export async function updateGroupAction(id: number, _: FormState, form: FormData): Promise<FormState> {
  const actor = await actorFor(await requirePermission("admin.groups"));
  return formAction(async () => {
    await updateGroup(getDb(), actor, id, groupInput(form));
    revalidatePath("/admin/groups");
    return "Group saved.";
  });
}

export async function deleteGroupAction(id: number): Promise<FormState> {
  const actor = await actorFor(await requirePermission("admin.groups"));
  const result = await formAction(() => deleteGroup(getDb(), actor, id));
  if (result?.error) return result;
  revalidatePath("/admin/groups");
  redirect("/admin/groups");
}
