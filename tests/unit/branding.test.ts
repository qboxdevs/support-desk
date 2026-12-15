import { describe, expect, it } from "vitest";
import { brandingSchema, DEFAULT_BRANDING, readableTextColour } from "@/lib/branding-defaults";

describe("branding", () => {
  it("defaults are valid and use the Abeo support mailbox", () => {
    expect(brandingSchema.parse(DEFAULT_BRANDING).supportEmail).toBe("support@abeogroup.co.uk");
  });

  it("rejects colours that are not #rrggbb", () => {
    expect(brandingSchema.safeParse({ ...DEFAULT_BRANDING, primaryColour: "red" }).success).toBe(false);
    expect(brandingSchema.safeParse({ ...DEFAULT_BRANDING, primaryColour: "#12345" }).success).toBe(false);
  });

  it("picks readable text on light and dark backgrounds", () => {
    expect(readableTextColour("#000000")).toBe("#ffffff");
    expect(readableTextColour("#1f5f8b")).toBe("#ffffff");
    expect(readableTextColour("#ffffff")).toBe("#111827");
    expect(readableTextColour("#f2a541")).toBe("#111827");
  });
});
