import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { requirePermission } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { getRole } from "@/lib/services/roles";
import { RoleFields } from "../RoleFields";
import { deleteRoleAction, updateRoleAction } from "../actions";

export const metadata: Metadata = { title: "Role" };

export default async function EditRolePage({ params }: PageProps<"/admin/roles/[id]">) {
  await requirePermission("admin.roles");
  const id = Number((await params).id);
  const role = Number.isInteger(id) ? await getRole(getDb(), id) : undefined;
  if (!role) notFound();
  return (
    <>
      <div className="page-head">
        <div>
          <p><Link href="/admin/roles">Roles</Link></p>
          <h1>{role.name}</h1>
          {role.is_system && <p>This is a built-in role, so it can&apos;t be changed.</p>}
        </div>
      </div>
      <section className="card">
        {role.is_system ? (
          <div className="form">
            <RoleFields values={role} readOnly />
          </div>
        ) : (
          <ActionForm action={updateRoleAction.bind(null, role.id)} submitLabel="Save changes">
            <RoleFields values={role} />
          </ActionForm>
        )}
      </section>
      {!role.is_system && (
        <section className="card">
          <h2 style={{ marginTop: 0 }}>Delete role</h2>
          <ActionForm action={deleteRoleAction.bind(null, role.id)} submitLabel="Delete role" danger>
            {null}
          </ActionForm>
        </section>
      )}
    </>
  );
}
