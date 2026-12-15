import { Worker, type Job } from "bullmq";
import { getDb } from "../src/lib/db";
import { createWorkerRedis } from "../src/lib/redis";
import { getQueue, QUEUES } from "../src/lib/queues";
import type { DomainEvent } from "../src/lib/events";
import { deliverEvent, enabledIntegrationIds } from "../src/lib/services/integrations";
import { purgeExpiredSessions } from "../src/lib/services/sessions";

/**
 * Background worker. Today it fans domain events out to integrations and
 * runs housekeeping. Later steps add email polling/sending, SLA timers and
 * time-based automation rules here.
 */
async function main() {
  const db = getDb();
  const connection = createWorkerRedis();
  const deliveries = getQueue(QUEUES.deliveries);

  const workers = [
    new Worker<DomainEvent>(
      QUEUES.events,
      async (job: Job<DomainEvent>) => {
        const ids = await enabledIntegrationIds(db);
        await deliveries.addBulk(
          ids.map((integrationId) => ({
            name: job.data.type,
            data: { integrationId, event: job.data },
            opts: { attempts: 6, backoff: { type: "exponential", delay: 15_000 }, removeOnComplete: 1000, removeOnFail: 5000 },
          })),
        );
        return { fannedOut: ids.length };
      },
      { connection },
    ),
    new Worker<{ integrationId: number; event: DomainEvent }>(
      QUEUES.deliveries,
      async (job) => deliverEvent(db, job.data.integrationId, job.data.event),
      { connection, concurrency: 5 },
    ),
    new Worker(
      QUEUES.maintenance,
      async (job) => {
        if (job.name === "purge-sessions") return { purged: await purgeExpiredSessions(db) };
        return null;
      },
      { connection },
    ),
  ];

  for (const w of workers) {
    w.on("failed", (job, err) => console.error(`[worker] ${w.name} job ${job?.id} failed:`, err.message));
    w.on("error", (err) => console.error(`[worker] ${w.name}:`, err.message));
  }

  await getQueue(QUEUES.maintenance).upsertJobScheduler("purge-sessions", { every: 60 * 60 * 1000 }, { name: "purge-sessions" });
  console.log("[worker] Abeo Support worker started");

  const shutdown = async () => {
    console.log("[worker] shutting down");
    await Promise.all(workers.map((w) => w.close()));
    await db.destroy();
    process.exit(0);
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
