import { Redis } from "ioredis";

const globalForRedis = globalThis as unknown as { __abeoRedis?: Redis };

function url() {
  return process.env.REDIS_URL ?? "redis://localhost:6379";
}

/** Connection for BullMQ workers: they must retry forever (maxRetriesPerRequest: null). */
export function createWorkerRedis(): Redis {
  return new Redis(url(), { maxRetriesPerRequest: null });
}

/** Shared connection for the web app and queue producers: fails fast so requests never hang on Redis. */
export function getRedis(): Redis {
  if (!globalForRedis.__abeoRedis) {
    const redis = new Redis(url(), { maxRetriesPerRequest: 1, connectTimeout: 5000, commandTimeout: 5000 });
    redis.on("error", (err) => console.error("[redis]", err.message));
    globalForRedis.__abeoRedis = redis;
  }
  return globalForRedis.__abeoRedis;
}
