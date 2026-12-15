import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Kysely } from "kysely";
import type { Database } from "@/lib/db/types";
import { migrateToLatest } from "@/lib/db/migrate";
import { ALL_PERMISSIONS, OWNER_ROLE } from "@/lib/permissions";
import {
  authenticate,
  changeOwnPassword,
  countAgents,
  createAgent,
  createFirstOwner,
  listAgents,
  resetAgentPassword,
  setAgentActive,
  updateAgent,
} from "@/lib/services/agents";
import { createGroup, deleteGroup, getGroup, listGroups, updateGroup } from "@/lib/services/groups";
import { createRole, deleteRole, updateRole } from "@/lib/services/roles";
import { getBranding, updateBranding, getLogo } from "@/lib/services/branding";
import { createSession, validateSession } from "@/lib/services/sessions";
import { listAudit } from "@/lib/services/audit";
import { createIntegration, deliverEvent } from "@/lib/services/integrations";
import type { Actor } from "@/lib/services/actor";
import { freshDb, roleId } from "./helpers";

let db: Kysely<Database>;
let owner: Actor;
let ownerId: number;
const PW = "a-long-test-password";

beforeAll(async () => {
  db = await freshDb();
});
afterAll(async () => {
  await db?.destroy();
});

describe("migrations and defaults", () => {
  it("are idempotent", async () => {
    expect(await migrateToLatest(db)).toEqual([]);
    const roles = await db.selectFrom("roles").select("name").where("is_system", "=", true).execute();
    expect(roles.map((r) => r.name)).toContain(OWNER_ROLE);
    expect((await getBranding(db)).helpdeskName).toBe("Abeo Support");
  });
});

describe("first-run setup", () => {
  it("creates the first owner once only", async () => {
    expect(await countAgents(db)).toBe(0);
    ownerId = await createFirstOwner(db, { name: "Olive Owner", email: "Olive@Example.com", password: PW });
    owner = { id: ownerId, permissions: ALL_PERMISSIONS };
    await expect(createFirstOwner(db, { name: "Mallory", email: "m@example.com", password: PW })).rejects.toThrow(/already/);
  });

  it("signs in case-insensitively and rejects bad passwords", async () => {
    expect(await authenticate(db, "olive@example.com", PW)).toEqual({ id: ownerId });
    expect(await authenticate(db, "olive@example.com", "wrong-password-123")).toBeNull();
    expect(await authenticate(db, "nobody@example.com", PW)).toBeNull();
  });
});

describe("agents, groups and roles", () => {
  let adminActor: Actor;
  let agentId: number;
  let adminId: number;

  it("creates groups and agents with memberships", async () => {
    const support = await createGroup(db, owner, { name: "General Support", description: "First line" });
    const dev = await createGroup(db, owner, { name: "Development" });
    await expect(createGroup(db, owner, { name: "general support" })).rejects.toThrow(/already exists/);

    agentId = await createAgent(db, owner, {
      name: "Ada Agent",
      email: "ada@example.com",
      roleId: await roleId(db, "Agent"),
      ticketScope: "groups",
      groupIds: [support, dev],
      password: PW,
    });
    adminId = await createAgent(db, owner, {
      name: "Adam Admin",
      email: "adam@example.com",
      roleId: await roleId(db, "Administrator"),
      ticketScope: "all",
      password: PW,
    });
    const adminPerms = (await db.selectFrom("roles").select("permissions").where("name", "=", "Administrator").executeTakeFirstOrThrow()).permissions;
    adminActor = { id: adminId, permissions: adminPerms };

    const agents = await listAgents(db);
    expect(agents.find((a) => a.id === agentId)?.group_names).toEqual(["Development", "General Support"]);
    expect((await getGroup(db, support))?.agentIds).toEqual([agentId]);
    await expect(
      createAgent(db, owner, { name: "Dup", email: "ADA@example.com", roleId: await roleId(db, "Agent"), ticketScope: "all", password: PW }),
    ).rejects.toThrow(/already exists/);
  });

  it("stops agents without permission from admin actions", async () => {
    const agentActor: Actor = { id: agentId, permissions: ["tickets.reply"] };
    await expect(createGroup(db, agentActor, { name: "Nope" })).rejects.toThrow(/permission/);
    await expect(setAgentActive(db, agentActor, adminId, false)).rejects.toThrow(/permission/);
  });

  it("only owners can grant or change owner access", async () => {
    const ownerRole = await roleId(db, OWNER_ROLE);
    await expect(
      updateAgent(db, adminActor, agentId, { name: "Ada Agent", email: "ada@example.com", roleId: ownerRole, ticketScope: "all" }),
    ).rejects.toThrow(/Only an account owner/);
    await expect(setAgentActive(db, adminActor, ownerId, false)).rejects.toThrow(/Only an account owner/);
    await expect(resetAgentPassword(db, adminActor, ownerId, "another-password-1")).rejects.toThrow(/Only an account owner/);
  });

  it("always keeps one active owner", async () => {
    await expect(
      updateAgent(db, owner, ownerId, { name: "Olive", email: "olive@example.com", roleId: await roleId(db, "Agent"), ticketScope: "all" }),
    ).rejects.toThrow(/at least one active account owner/);
    await expect(setAgentActive(db, owner, ownerId, false)).rejects.toThrow(/your own account/);
  });

  it("deactivating an agent ends their sessions and blocks sign-in", async () => {
    const { token } = await createSession(db, agentId);
    expect((await validateSession(db, token))?.email).toBe("ada@example.com");
    await setAgentActive(db, adminActor, agentId, false);
    expect(await validateSession(db, token)).toBeNull();
    expect(await authenticate(db, "ada@example.com", PW)).toBeNull();
    await setAgentActive(db, adminActor, agentId, true);
    expect(await authenticate(db, "ada@example.com", PW)).toEqual({ id: agentId });
  });

  it("changing your own password signs out other sessions only", async () => {
    const current = await createSession(db, agentId);
    const other = await createSession(db, agentId);
    const currentSession = (await validateSession(db, current.token))!;
    await expect(changeOwnPassword(db, agentId, currentSession.sessionId, "wrong-one-123", "new-password-456")).rejects.toThrow(/current password/);
    await changeOwnPassword(db, agentId, currentSession.sessionId, PW, "new-password-456");
    expect(await validateSession(db, current.token)).not.toBeNull();
    expect(await validateSession(db, other.token)).toBeNull();
    expect(await authenticate(db, "ada@example.com", "new-password-456")).toEqual({ id: agentId });
  });

  it("manages custom roles but protects built-in ones", async () => {
    const id = await createRole(db, adminActor, { name: "Billing", permissions: ["reports.view", "account.owner", "bogus"] });
    const role = await db.selectFrom("roles").selectAll().where("id", "=", id).executeTakeFirstOrThrow();
    expect(role.permissions).toEqual(["reports.view"]);
    await updateRole(db, adminActor, id, { name: "Billing team", permissions: ["reports.view", "tickets.export"] });
    await expect(updateRole(db, adminActor, await roleId(db, "Agent"), { name: "Hacked" })).rejects.toThrow(/Built-in/);
    await expect(deleteRole(db, adminActor, await roleId(db, "Agent"))).rejects.toThrow(/Built-in/);

    await updateAgent(db, adminActor, agentId, { name: "Ada Agent", email: "ada@example.com", roleId: id, ticketScope: "own" });
    await expect(deleteRole(db, adminActor, id)).rejects.toThrow(/Move agents/);
    await updateAgent(db, adminActor, agentId, { name: "Ada Agent", email: "ada@example.com", roleId: await roleId(db, "Agent"), ticketScope: "own" });
    await deleteRole(db, adminActor, id);
  });

  it("updates and deletes groups", async () => {
    const [first] = await listGroups(db);
    await updateGroup(db, adminActor, first.id, { name: "Dev team", agentIds: [adminId] });
    expect((await getGroup(db, first.id))?.agentIds).toEqual([adminId]);
    await deleteGroup(db, adminActor, first.id);
    expect(await getGroup(db, first.id)).toBeNull();
  });
});

describe("branding", () => {
  const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");

  it("validates and saves branding and the logo", async () => {
    const base = { helpdeskName: "Push Help", portalTitle: "Help centre", supportEmail: "support@abeogroup.co.uk", primaryColour: "#123456", accentColour: "#abcdef" };
    await expect(updateBranding(db, owner, { ...base, primaryColour: "blue" })).rejects.toThrow(/colour/);
    await expect(updateBranding(db, owner, base, { mimeType: "image/svg+xml", data: Buffer.from("<svg/>") })).rejects.toThrow(/PNG/);
    await expect(updateBranding(db, owner, base, { mimeType: "image/png", data: Buffer.from("not an image") })).rejects.toThrow(/image/);

    const saved = await updateBranding(db, owner, base, { mimeType: "image/png", data: PNG });
    expect(saved).toMatchObject({ helpdeskName: "Push Help", hasLogo: true });
    expect((await getLogo(db))?.mime_type).toBe("image/png");
    const removed = await updateBranding(db, owner, base, "remove");
    expect(removed.hasLogo).toBe(false);
    expect(await getLogo(db)).toBeUndefined();
  });
});

describe("integrations and audit", () => {
  it("delivers events only to enabled, valid integrations", async () => {
    await expect(createIntegration(db, owner, { provider: "webhook", name: "x", config: { url: "ftp://x" } })).rejects.toThrow();
    const id = await createIntegration(db, owner, { provider: "webhook", name: "Chat", config: { url: "https://hooks.example.com/x" } });
    const calls: string[] = [];
    const original = globalThis.fetch;
    globalThis.fetch = (async (url: string) => {
      calls.push(url);
      return new Response("ok");
    }) as typeof fetch;
    try {
      expect(await deliverEvent(db, id, { type: "test.ping", occurredAt: "", data: {} })).toBe("sent");
      await db.updateTable("integrations").set({ enabled: false }).where("id", "=", id).execute();
      expect(await deliverEvent(db, id, { type: "test.ping", occurredAt: "", data: {} })).toBe("skipped");
    } finally {
      globalThis.fetch = original;
    }
    expect(calls).toEqual(["https://hooks.example.com/x"]);
  });

  it("records admin actions", async () => {
    const actions = (await listAudit(db, { limit: 200 })).map((r) => r.action);
    for (const a of ["setup.completed", "agent.created", "agent.deactivated", "group.created", "role.created", "branding.updated", "integration.created"]) {
      expect(actions).toContain(a);
    }
  });
});
