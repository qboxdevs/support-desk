import { UserError } from "./errors";

export type FormState = { error?: string; ok?: string } | undefined;

/** Turns UserErrors into form messages; anything else (including redirects) propagates. */
export async function formAction(fn: () => Promise<string | void>): Promise<FormState> {
  try {
    const ok = await fn();
    return ok ? { ok } : {};
  } catch (error) {
    if (error instanceof UserError) return { error: error.message };
    throw error;
  }
}

export function str(form: FormData, key: string): string {
  const v = form.get(key);
  return typeof v === "string" ? v : "";
}

export function ids(form: FormData, key: string): number[] {
  return form
    .getAll(key)
    .map((v) => Number(v))
    .filter((n) => Number.isInteger(n) && n > 0);
}
