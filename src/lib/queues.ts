import { Queue } from "bullmq";
import { getRedis } from "./redis";

/** Queue names shared by the web app and the worker. */
export const QUEUES = {
  events: "abeo-events",
  deliveries: "abeo-integration-deliveries",
  maintenance: "abeo-maintenance",
} as const;

const globalForQueues = globalThis as unknown as { __abeoQueues?: Map<string, Queue> };

export function getQueue(name: (typeof QUEUES)[keyof typeof QUEUES]): Queue {
  globalForQueues.__abeoQueues ??= new Map();
  let queue = globalForQueues.__abeoQueues.get(name);
  if (!queue) {
    queue = new Queue(name, { connection: getRedis() });
    globalForQueues.__abeoQueues.set(name, queue);
  }
  return queue;
}
