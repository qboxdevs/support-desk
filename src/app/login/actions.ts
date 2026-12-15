"use server";

import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { authenticate } from "@/lib/services/agents";
import { audit } from "@/lib/services/audit";
import { clientIp, endSession, startSession } from "@/lib/auth/session";
import { clearFailures, isLockedOut, recordFailure } from "@/lib/auth/rate-limit";
import { str, type FormState } from "@/lib/actions";

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const email = str(form, "email").trim().toLowerCase();
  const password = str(form, "password");
  if (!email || !password) return { error: "Enter your email and password." };
  if (await isLockedOut(email)) {
    return { error: "Too many attempts. Wait 15 minutes, then try again." };
  }
  const db = getDb();
  const agent = await authenticate(db, email, password);
  if (!agent) {
    await recordFailure(email);
    await audit(db, { actorId: null, action: "auth.sign_in_failed", details: { email }, ip: await clientIp() });
    return { error: "That email and password don't match an active agent." };
  }
  await clearFailures(email);
  await startSession(agent.id);
  await audit(db, { actorId: agent.id, action: "auth.signed_in", ip: await clientIp() });
  redirect("/dashboard");
}

export async function signOut(): Promise<void> {
  await endSession();
  redirect("/login");
}
