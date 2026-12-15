import { getDb } from "@/lib/db";
import { getLogo } from "@/lib/services/branding";

export const dynamic = "force-dynamic";

export async function GET() {
  const logo = await getLogo(getDb());
  if (!logo) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(logo.data), {
    headers: {
      "content-type": logo.mime_type,
      "cache-control": "public, max-age=300",
      "content-security-policy": "default-src 'none'; sandbox",
      "x-content-type-options": "nosniff",
    },
  });
}
