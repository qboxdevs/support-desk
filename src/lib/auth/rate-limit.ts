import { getRedis } from "../redis";

const WINDOW_SECONDS = 15 * 60;
const MAX_FAILURES = 10;

function key(email: string) {
  return `abeo:login-failures:${email.toLowerCase()}`;
}

/** Returns true when this email has had too many failed sign-ins recently. */
export async function isLockedOut(email: string): Promise<boolean> {
  try {
    const count = Number((await getRedis().get(key(email))) ?? 0);
    return count >= MAX_FAILURES;
  } catch {
    return false; // Never block sign-in because Redis is unavailable.
  }
}

export async function recordFailure(email: string): Promise<void> {
  try {
    const redis = getRedis();
    const count = await redis.incr(key(email));
    if (count === 1) await redis.expire(key(email), WINDOW_SECONDS);
  } catch {
    /* best effort */
  }
}

export async function clearFailures(email: string): Promise<void> {
  try {
    await getRedis().del(key(email));
  } catch {
    /* best effort */
  }
}
