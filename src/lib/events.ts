import { getQueue, QUEUES } from "./queues";

/**
 * Domain events. Integrations (webhooks today, CRM or project tools later)
 * subscribe to these in the worker, so the web request never waits on a
 * third-party service. Ticket events join this list in later build steps.
 */
export const EVENT_TYPES = ["agent.created", "test.ping"] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export type DomainEvent = {
  type: EventType;
  occurredAt: string;
  data: Record<string, unknown>;
};

export async function publishEvent(type: EventType, data: Record<string, unknown>): Promise<void> {
  const event: DomainEvent = { type, occurredAt: new Date().toISOString(), data };
  try {
    await getQueue(QUEUES.events).add(type, event, {
      attempts: 5,
      backoff: { type: "exponential", delay: 10_000 },
      removeOnComplete: 1000,
      removeOnFail: 5000,
    });
  } catch (error) {
    // Losing an outbound notification must never break the action that caused it.
    console.error("[events] could not queue", type, error);
  }
}
