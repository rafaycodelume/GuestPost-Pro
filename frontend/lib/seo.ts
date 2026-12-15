/**
 * Canonical production origin. Set NEXT_PUBLIC_SITE_URL on Vercel to the
 * customer-facing domain; Vercel's production URL is a safe fallback.
 */
export function getSiteUrl(): URL | null {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const vercelProduction = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  const origin = configured || (vercelProduction ? `https://${vercelProduction}` : "");
  if (!origin) return null;

  try {
    const url = new URL(origin);
    if (url.protocol !== "https:" && url.hostname !== "localhost") return null;
    return new URL(url.origin);
  } catch {
    return null;
  }
}
