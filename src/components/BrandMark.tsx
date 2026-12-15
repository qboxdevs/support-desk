import type { Branding } from "@/lib/branding-defaults";

export function BrandMark({ branding }: { branding: Branding }) {
  return (
    <div className="brand">
      {branding.hasLogo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/api/branding/logo" alt="" />
      ) : (
        <span className="brand-mark" aria-hidden="true">
          {branding.helpdeskName.slice(0, 1).toUpperCase()}
        </span>
      )}
      <span>{branding.helpdeskName}</span>
    </div>
  );
}
