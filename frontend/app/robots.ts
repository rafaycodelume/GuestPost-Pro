import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();
  const isPreview = process.env.VERCEL_ENV === "preview";

  if (isPreview) return { rules: { userAgent: "*", disallow: "/" } };

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/account", "/dashboard", "/orders", "/reset-password", "/verify-email"],
    },
    ...(siteUrl ? { sitemap: [
      new URL("/sitemap.xml", siteUrl).toString(),
      new URL("/blogs/sitemap.xml", siteUrl).toString(),
    ] } : {}),
  };
}
