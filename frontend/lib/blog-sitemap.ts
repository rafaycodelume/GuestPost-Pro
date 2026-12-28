import type { MetadataRoute } from "next";
import { fetchPublishedBlogs } from "@/lib/blogs";

export async function blogSitemapEntries(siteUrl: URL): Promise<MetadataRoute.Sitemap> {
  const posts = await fetchPublishedBlogs();
  const seen = new Set<string>();
  const entries: MetadataRoute.Sitemap = [
    { url: new URL("/blogs", siteUrl).toString(), changeFrequency: "weekly", priority: 0.7 },
  ];
  for (const post of posts) {
    if (!post.slug || seen.has(post.slug) || post.status !== "published") continue;
    seen.add(post.slug);
    const modified = new Date(post.updatedAt || post.publishedAt || post.createdAt);
    let image: string | undefined;
    try {
      if (post.coverImage) {
        const url = new URL(post.coverImage, siteUrl);
        if (url.protocol === "https:" || url.protocol === "http:") image = url.toString();
      }
    } catch { /* Omit an invalid cover URL. */ }
    entries.push({
      url: new URL(`/blogs/${encodeURIComponent(post.slug)}`, siteUrl).toString(),
      ...(Number.isNaN(modified.getTime()) ? {} : { lastModified: modified }),
      ...(image ? { images: [image] } : {}),
      changeFrequency: "monthly",
      priority: 0.6,
    });
  }
  return entries;
}
