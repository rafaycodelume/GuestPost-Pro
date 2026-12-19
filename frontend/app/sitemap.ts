import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/seo";
import { fetchPublishedBlogs } from "@/lib/blogs";
import { topicGuides } from "@/lib/topic-guides";

const publicPaths = ["/", "/about", "/contact", "/privacy", "/terms", "/disclaimer"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  if (!siteUrl) return [];

  const staticEntries: MetadataRoute.Sitemap = publicPaths.map((path) => ({
    url: new URL(path, siteUrl).toString(),
    changeFrequency: path === "/" ? "daily" : "monthly",
    priority: path === "/" ? 1 : path === "/about" || path === "/contact" ? 0.6 : 0.3,
  }));
  const blogPosts = await fetchPublishedBlogs();
  return [
    ...staticEntries,
    ...topicGuides.map((topic) => ({
      url: new URL(`/topics/${topic.slug}`, siteUrl).toString(),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    { url: new URL("/blogs", siteUrl).toString(), changeFrequency: "weekly" as const, priority: 0.7 },
    ...blogPosts.map((post) => ({
      url: new URL(`/blogs/${post.slug}`, siteUrl).toString(),
      lastModified: post.updatedAt,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];
}
