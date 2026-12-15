import type { IntegrationProvider } from "./types";
import { webhookProvider } from "./webhook";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const providers: IntegrationProvider<any>[] = [webhookProvider];

export function getProvider(id: string) {
  return providers.find((p) => p.id === id);
}
