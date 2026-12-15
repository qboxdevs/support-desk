import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "../db";
import { can, type Permission } from "../permissions";
import { createSession, deleteSession, validateSession, type SessionAgent } from "../services/sessions";
import type { Actor } from "../services/actor";

export const SESSION_COOKIE = "abeo_session";

function secureCookies(): boolean {
  // Secure cookies need HTTPS. APP_URL decides, so plain-http local/CI runs still work.
  return (process.env.APP_URL ?? "").startsWith("https://");
}

export async function clientIp(): Promise<string | null> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null;
}

export async function startSession(agentId: number): Promise<void> {
  const h = await headers();
  const { token, expiresAt } = await createSession(getDb(), agentId, {
    userAgent: h.get("user-agent"),
    ip: await clientIp(),
  });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookies(),
    path: "/",
    expires: expiresAt,
  });
}

export async function endSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await deleteSession(getDb(), token);
  jar.delete(SESSION_COOKIE);
}

/** The signed-in agent for this request, or null. Cached per request. */
export const getCurrentAgent = cache(async (): Promise<SessionAgent | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return validateSession(getDb(), token);
});

export async function requireAgent(): Promise<SessionAgent> {
  const agent = await getCurrentAgent();
  if (!agent) redirect("/login");
  return agent;
}

export async function requirePermission(permission: Permission): Promise<SessionAgent> {
  const agent = await requireAgent();
  if (!can(agent.permissions, permission)) redirect("/dashboard?denied=1");
  return agent;
}

export async function actorFor(agent: SessionAgent): Promise<Actor> {
  return { id: agent.id, permissions: agent.permissions, ip: await clientIp() };
}
