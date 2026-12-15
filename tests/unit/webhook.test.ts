import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { signPayload, wantsEvent, webhookProvider } from "@/lib/integrations/webhook";

describe("webhook integration", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("filters events", () => {
    expect(wantsEvent("*", "agent.created")).toBe(true);
    expect(wantsEvent("agent.*", "agent.created")).toBe(true);
    expect(wantsEvent("ticket.created, agent.created", "agent.created")).toBe(true);
    expect(wantsEvent("ticket.*", "agent.created")).toBe(false);
  });

  it("requires https", () => {
    expect(webhookProvider.configSchema.safeParse({ url: "http://example.com/hook" }).success).toBe(false);
    expect(webhookProvider.configSchema.safeParse({ url: "https://example.com/hook" }).success).toBe(true);
  });

  it("posts a signed JSON body", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("ok", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const event = { type: "test.ping" as const, occurredAt: "2026-12-15T00:00:00.000Z", data: { a: 1 } };
    await webhookProvider.handleEvent(event, { url: "https://example.com/hook", secret: "s3cret", events: "*" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://example.com/hook");
    const expected = "sha256=" + createHmac("sha256", "s3cret").update(init.body).digest("hex");
    expect(init.headers["x-abeo-signature"]).toBe(expected);
    expect(signPayload(init.body, "s3cret")).toBe(expected);
    expect(JSON.parse(init.body)).toEqual(event);
  });

  it("throws on a failed delivery so the job retries", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("no", { status: 500 })));
    await expect(
      webhookProvider.handleEvent({ type: "test.ping", occurredAt: "", data: {} }, { url: "https://x.test", secret: "", events: "*" }),
    ).rejects.toThrow(/500/);
  });
});
