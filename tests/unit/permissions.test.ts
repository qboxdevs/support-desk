import { describe, expect, it } from "vitest";
import { ALL_PERMISSIONS, OWNER_ROLE, PERMISSION_GROUPS, SYSTEM_ROLES, can, normalisePermissions } from "@/lib/permissions";

describe("permissions", () => {
  it("lists every permission in exactly one group", () => {
    const grouped = PERMISSION_GROUPS.flatMap((g) => g.keys);
    expect(new Set(grouped).size).toBe(grouped.length);
    expect([...grouped].sort()).toEqual([...ALL_PERMISSIONS].sort());
  });

  it("gives owner access only to the owner role", () => {
    for (const role of SYSTEM_ROLES) {
      expect(can(role.permissions, "account.owner")).toBe(role.name === OWNER_ROLE);
    }
  });

  it("drops unknown keys and keeps a stable order", () => {
    expect(normalisePermissions(["reports.view", "nope", "tickets.reply"])).toEqual(["tickets.reply", "reports.view"]);
  });

  it("system roles only reference known permissions", () => {
    for (const role of SYSTEM_ROLES) {
      expect(normalisePermissions(role.permissions)).toHaveLength(role.permissions.length);
    }
  });
});
