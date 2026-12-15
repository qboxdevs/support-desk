import { can, type Permission } from "../permissions";
import { UserError } from "../errors";

export type Actor = {
  id: number;
  permissions: readonly string[];
  ip?: string | null;
};

export function assertCan(actor: Actor, permission: Permission): void {
  if (!can(actor.permissions, permission)) {
    throw new UserError("You don't have permission to do that.");
  }
}
