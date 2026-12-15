"use server";

import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { createFirstOwner } from "@/lib/services/agents";
import { clientIp, startSession } from "@/lib/auth/session";
import { formAction, str, type FormState } from "@/lib/actions";
import { UserError } from "@/lib/errors";
import { setupTokenRequired, setupTokenMatches } from "./token";

export async function completeSetup(_: FormState, form: FormData): Promise<FormState> {
  let agentId = 0;
  const result = await formAction(async () => {
    if (setupTokenRequired() && !setupTokenMatches(str(form, "token"))) {
      throw new UserError("The setup code is not right.");
    }
    if (str(form, "password") !== str(form, "confirm")) throw new UserError("The passwords don't match.");
    agentId = await createFirstOwner(
      getDb(),
      { name: str(form, "name"), email: str(form, "email"), password: str(form, "password") },
      await clientIp(),
    );
  });
  if (result?.error) return result;
  await startSession(agentId);
  redirect("/dashboard?welcome=1");
}
