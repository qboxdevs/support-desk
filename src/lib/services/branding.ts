import type { Kysely } from "kysely";
import type { Database } from "../db/types";
import { brandingSchema, DEFAULT_BRANDING, type Branding } from "../branding-defaults";
import { UserError } from "../errors";
import { assertCan, type Actor } from "./actor";
import { audit } from "./audit";

export const LOGO_KEY = "branding.logo";
export const MAX_LOGO_BYTES = 512 * 1024;
// SVG is excluded on purpose: it can carry script and is served from our own origin.
export const LOGO_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"] as const;

export async function getBranding(db: Kysely<Database>): Promise<Branding> {
  const row = await db.selectFrom("settings").select("value").where("key", "=", "branding").executeTakeFirst();
  const parsed = brandingSchema.safeParse({ ...DEFAULT_BRANDING, ...((row?.value as object) ?? {}) });
  return parsed.success ? parsed.data : DEFAULT_BRANDING;
}

export async function updateBranding(
  db: Kysely<Database>,
  actor: Actor,
  input: Omit<Branding, "hasLogo">,
  logo?: { mimeType: string; data: Buffer } | "remove",
): Promise<Branding> {
  assertCan(actor, "admin.branding");
  const current = await getBranding(db);
  const result = brandingSchema.safeParse({ ...input, hasLogo: current.hasLogo });
  if (!result.success) throw new UserError(result.error.issues[0]?.message ?? "Check the form and try again.");
  const next = result.data;

  if (logo && logo !== "remove") {
    if (!(LOGO_TYPES as readonly string[]).includes(logo.mimeType)) {
      throw new UserError("Upload the logo as a PNG, JPEG, WebP or GIF image.");
    }
    if (logo.data.length > MAX_LOGO_BYTES) throw new UserError("The logo must be 512 KB or smaller.");
    if (!looksLikeImage(logo.data)) throw new UserError("That file doesn't look like an image.");
  }

  await db.transaction().execute(async (trx) => {
    if (logo === "remove") {
      await trx.deleteFrom("assets").where("key", "=", LOGO_KEY).execute();
      next.hasLogo = false;
    } else if (logo) {
      await trx
        .insertInto("assets")
        .values({ key: LOGO_KEY, mime_type: logo.mimeType, data: logo.data })
        .onConflict((oc) => oc.column("key").doUpdateSet({ mime_type: logo.mimeType, data: logo.data, updated_at: new Date() }))
        .execute();
      next.hasLogo = true;
    }
    await trx
      .insertInto("settings")
      .values({ key: "branding", value: JSON.stringify(next) })
      .onConflict((oc) => oc.column("key").doUpdateSet({ value: JSON.stringify(next), updated_at: new Date() }))
      .execute();
    await audit(trx, {
      actorId: actor.id,
      action: "branding.updated",
      targetType: "settings",
      targetId: "branding",
      details: { ...next, logo: logo === "remove" ? "removed" : logo ? "replaced" : "unchanged" },
      ip: actor.ip,
    });
  });
  return next;
}

export async function getLogo(db: Kysely<Database>) {
  return db.selectFrom("assets").select(["mime_type", "data", "updated_at"]).where("key", "=", LOGO_KEY).executeTakeFirst();
}

function looksLikeImage(data: Buffer): boolean {
  const hex = data.subarray(0, 12).toString("hex");
  return (
    hex.startsWith("89504e47") || // PNG
    hex.startsWith("ffd8ff") || // JPEG
    hex.startsWith("47494638") || // GIF
    (hex.startsWith("52494646") && data.subarray(8, 12).toString("ascii") === "WEBP")
  );
}
