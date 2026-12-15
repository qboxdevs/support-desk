import { createHmac } from "node:crypto";
import { z } from "zod";
import type { IntegrationProvider } from "./types";

const configSchema = z.object({
  url: z
    .url("Enter a full https:// address")
    .refine((u) => u.startsWith("https://") || process.env.ALLOW_HTTP_WEBHOOKS === "true", "Use an https:// address"),
  secret: z.string().max(200).default(""),
  events: z.string().max(500).default("*"),
});

type WebhookConfig = z.infer<typeof configSchema>;

export function signPayload(body: string, secret: string): string {
  return "sha256=" + createHmac("sha256", secret).update(body).digest("hex");
}

export function wantsEvent(filter: string, type: string): boolean {
  const wanted = filter
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return wanted.length === 0 || wanted.some((w) => w === "*" || w === type || (w.endsWith(".*") && type.startsWith(w.slice(0, -1))));
}

export const webhookProvider: IntegrationProvider<WebhookConfig> = {
  id: "webhook",
  name: "Webhook",
  description: "POST a JSON message to a URL when something happens (for example a chat room or automation tool).",
  fields: [
    { key: "url", label: "URL", type: "url" },
    { key: "secret", label: "Signing secret", type: "secret", help: "Optional. Sent as an X-Abeo-Signature HMAC-SHA256 header." },
    { key: "events", label: "Events", type: "text", help: "Comma-separated, e.g. agent.created or agent.*; * for all." },
  ],
  configSchema,
  async handleEvent(event, config) {
    if (!wantsEvent(config.events, event.type)) return;
    const body = JSON.stringify(event);
    const headers: Record<string, string> = {
      "content-type": "application/json",
      "user-agent": "AbeoSupport-Webhook/1",
      "x-abeo-event": event.type,
    };
    if (config.secret) headers["x-abeo-signature"] = signPayload(body, config.secret);
    const response = await fetch(config.url, {
      method: "POST",
      headers,
      body,
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`Webhook responded ${response.status}`);
  },
};
