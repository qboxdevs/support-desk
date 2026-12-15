import type { Metadata } from "next";
import type { CSSProperties } from "react";
import "./globals.css";

// Every page depends on the database (branding, session), so nothing is prerendered at build time.
export const dynamic = "force-dynamic";
import { loadBranding } from "@/lib/branding-server";
import { readableTextColour } from "@/lib/branding-defaults";

export async function generateMetadata(): Promise<Metadata> {
  const branding = await loadBranding();
  return { title: { default: branding.helpdeskName, template: `%s · ${branding.helpdeskName}` } };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const branding = await loadBranding();
  const style = {
    "--brand": branding.primaryColour,
    "--brand-text": readableTextColour(branding.primaryColour),
    "--accent": branding.accentColour,
    "--accent-text": readableTextColour(branding.accentColour),
  } as CSSProperties;
  return (
    <html lang="en-GB" style={style}>
      <body>{children}</body>
    </html>
  );
}
