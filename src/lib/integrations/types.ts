import type { z } from "zod";
import type { DomainEvent } from "../events";

/**
 * An integration provider. To add one (for example a CRM or Trello later):
 * 1. create a file in this folder exporting a provider,
 * 2. add it to `providers` in registry.ts.
 * The admin screen renders its config fields and the worker sends it events.
 */
export interface IntegrationProvider<Config extends Record<string, unknown> = Record<string, unknown>> {
  id: string;
  name: string;
  description: string;
  fields: { key: keyof Config & string; label: string; type: "text" | "url" | "secret"; help?: string }[];
  configSchema: z.ZodType<Config>;
  /** Called by the worker for every domain event while the integration is enabled. */
  handleEvent(event: DomainEvent, config: Config): Promise<void>;
}
