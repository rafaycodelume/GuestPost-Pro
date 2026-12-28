import type { MetadataRoute } from "next";
import { blogSitemapEntries } from "@/lib/blog-sitemap";
import { getSiteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  return siteUrl ? blogSitemapEntries(siteUrl) : [];
}
