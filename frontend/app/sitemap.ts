import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/seo";
import { blogSitemapEntries } from "@/lib/blog-sitemap";
import { topicGuides } from "@/lib/topic-guides";

const publicPaths = ["/", "/about", "/contact", "/privacy", "/terms", "/disclaimer"];

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  if (!siteUrl) return [];

  const staticEntries: MetadataRoute.Sitemap = publicPaths.map((path) => ({
    url: new URL(path, siteUrl).toString(),
    changeFrequency: path === "/" ? "daily" : "monthly",
    priority: path === "/" ? 1 : path === "/about" || path === "/contact" ? 0.6 : 0.3,
  }));
  const blogEntries = await blogSitemapEntries(siteUrl);
  return [
    ...staticEntries,
    ...topicGuides.map((topic) => ({
      url: new URL(`/topics/${topic.slug}`, siteUrl).toString(),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    ...blogEntries,
  ];
}
