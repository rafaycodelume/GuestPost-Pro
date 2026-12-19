import type { AriaRole } from "react";

type IconProps = { className?: string; role?: AriaRole; "aria-label"?: string };

function brandIcon(name: string) {
  return function BrandIcon({ className = "", "aria-label": label }: IconProps) {
    return <img src={`/brands/${name}.svg`} alt={label ?? ""} width={24} height={24} loading="lazy" decoding="async" className={`${className} object-contain`} />;
  };
}

export const GoogleBusinessProfile = brandIcon("google-business-profile");
export const Trustpilot = brandIcon("trustpilot");
export const G2 = brandIcon("g2");
export const Gmail2026 = brandIcon("gmail-2026");
export const Telegram = brandIcon("telegram");
export const Whatsapp = brandIcon("whatsapp");
export const MicrosoftTeams = brandIcon("microsoft-teams");
