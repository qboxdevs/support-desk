import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { requirePermission } from "@/lib/auth/session";
import { RoleFields } from "../RoleFields";
import { createRoleAction } from "../actions";

export const metadata: Metadata = { title: "Add role" };

export default async function NewRolePage() {
  await requirePermission("admin.roles");
  return (
    <>
      <div className="page-head">
        <div>
          <p><Link href="/admin/roles">Roles</Link></p>
          <h1>Add role</h1>
        </div>
      </div>
      <div className="card">
        <ActionForm action={createRoleAction} submitLabel="Add role">
          <RoleFields />
        </ActionForm>
      </div>
    </>
  );
}
