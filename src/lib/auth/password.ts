import bcrypt from "bcryptjs";

export const MIN_PASSWORD_LENGTH = 10;
const ROUNDS = Number(process.env.BCRYPT_ROUNDS ?? 12);

export function passwordProblem(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Use at least ${MIN_PASSWORD_LENGTH} characters`;
  }
  if (password.length > 200) {
    return "Use at most 200 characters";
  }
  if (/^(.)\1+$/.test(password)) {
    return "Choose a less predictable password";
  }
  return null;
}

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, ROUNDS);
}

// A real hash to compare against when the email is unknown, so response
// time does not reveal which emails have accounts.
let dummyHash: string | undefined;

export async function verifyPassword(password: string, hash: string | null): Promise<boolean> {
  if (!hash) {
    dummyHash ??= await bcrypt.hash("no-account-placeholder", ROUNDS);
    await bcrypt.compare(password, dummyHash);
    return false;
  }
  return bcrypt.compare(password, hash);
}
