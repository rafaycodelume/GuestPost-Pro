import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/seo";

const publicPaths = ["/", "/about", "/contact", "/privacy", "/terms", "/disclaimer"];

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();
  if (!siteUrl) return [];

  return publicPaths.map((path) => ({
    url: new URL(path, siteUrl).toString(),
    changeFrequency: path === "/" ? "daily" : "monthly",
    priority: path === "/" ? 1 : path === "/about" || path === "/contact" ? 0.6 : 0.3,
  }));
}
