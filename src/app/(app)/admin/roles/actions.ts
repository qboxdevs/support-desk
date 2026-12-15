"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { actorFor, requirePermission } from "@/lib/auth/session";
import { createRole, deleteRole, updateRole, type RoleInput } from "@/lib/services/roles";
import { formAction, str, type FormState } from "@/lib/actions";

function roleInput(form: FormData): RoleInput {
  return {
    name: str(form, "name"),
    description: str(form, "description"),
    permissions: form.getAll("permissions").filter((v): v is string => typeof v === "string"),
  };
}

export async function createRoleAction(_: FormState, form: FormData): Promise<FormState> {
  const actor = await actorFor(await requirePermission("admin.roles"));
  const result = await formAction(async () => {
    await createRole(getDb(), actor, roleInput(form));
  });
  if (result?.error) return result;
  revalidatePath("/admin/roles");
  redirect("/admin/roles");
}

export async function updateRoleAction(id: number, _: FormState, form: FormData): Promise<FormState> {
  const actor = await actorFor(await requirePermission("admin.roles"));
  return formAction(async () => {
    await updateRole(getDb(), actor, id, roleInput(form));
    revalidatePath("/admin/roles");
    return "Role saved.";
  });
}

export async function deleteRoleAction(id: number): Promise<FormState> {
  const actor = await actorFor(await requirePermission("admin.roles"));
  const result = await formAction(() => deleteRole(getDb(), actor, id));
  if (result?.error) return result;
  revalidatePath("/admin/roles");
  redirect("/admin/roles");
}
