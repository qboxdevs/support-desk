import "server-only";
import { cache } from "react";
import { getDb } from "./db";
import { DEFAULT_BRANDING, type Branding } from "./branding-defaults";
import { getBranding } from "./services/branding";

/** Branding for this request; falls back to defaults if the database is unreachable. */
export const loadBranding = cache(async (): Promise<Branding> => {
  try {
    return await getBranding(getDb());
  } catch (error) {
    console.error("[branding] using defaults:", (error as Error).message);
    return DEFAULT_BRANDING;
  }
});
