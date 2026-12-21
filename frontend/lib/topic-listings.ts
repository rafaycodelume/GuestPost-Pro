import type { Site } from "@/lib/api";
import { SHOW_PUBLISHER_SITES } from "./catalog-visibility";

export async function getTopicListings(category: string): Promise<Site[]> {
  if (!SHOW_PUBLISHER_SITES) return [];
  const api = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api").replace(/\/$/, "");
  try {
    const response = await fetch(`${api}/sites`, {
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return [];
    const result = await response.json() as { data?: Site[] };
    return Array.isArray(result.data)
      ? result.data.filter((site) => (site.categories ?? [site.category]).includes(category)).slice(0, 6)
      : [];
  } catch {
    return [];
  }
}
