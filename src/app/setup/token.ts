import { timingSafeEqual } from "node:crypto";

/** If SETUP_TOKEN is set, first-run setup asks for it (protects a fresh public install). */
export function setupTokenRequired(): boolean {
  return Boolean(process.env.SETUP_TOKEN);
}

export function setupTokenMatches(value: string): boolean {
  const expected = Buffer.from(process.env.SETUP_TOKEN ?? "");
  const given = Buffer.from(value.trim());
  return expected.length > 0 && expected.length === given.length && timingSafeEqual(expected, given);
}
