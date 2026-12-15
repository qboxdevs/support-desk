import { z } from "zod";

export const HEX_COLOUR = /^#[0-9a-fA-F]{6}$/;

export const brandingSchema = z.object({
  helpdeskName: z.string().trim().min(1, "Enter a helpdesk name").max(80),
  portalTitle: z.string().trim().min(1, "Enter a portal title").max(120),
  supportEmail: z.email("Enter a valid email address"),
  primaryColour: z.string().regex(HEX_COLOUR, "Use a colour like #1f6f8b"),
  accentColour: z.string().regex(HEX_COLOUR, "Use a colour like #f2a541"),
  hasLogo: z.boolean(),
});

export type Branding = z.infer<typeof brandingSchema>;

export const DEFAULT_BRANDING: Branding = {
  helpdeskName: "Abeo Support",
  portalTitle: "Abeo Support Centre",
  supportEmail: "support@abeogroup.co.uk",
  primaryColour: "#1f5f8b",
  accentColour: "#f2a541",
  hasLogo: false,
};

/** Picks black or white text for a background colour (WCAG relative luminance). */
export function readableTextColour(hex: string): "#ffffff" | "#111827" {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
  // Contrast against white vs. near-black; pick whichever is higher.
  const contrastWhite = 1.05 / (luminance + 0.05);
  const contrastDark = (luminance + 0.05) / (0.0137 + 0.05);
  return contrastWhite >= contrastDark ? "#ffffff" : "#111827";
}
