import type { BlogPost } from "@/lib/api";

const apiUrl = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api").replace(/\/$/, "");

export async function fetchPublishedBlogs(): Promise<BlogPost[]> {
  try {
    const response = await fetch(`${apiUrl}/blogs`, { cache: "no-store", signal: AbortSignal.timeout(8_000) });
    if (!response.ok) return [];
    const result = await response.json();
    return Array.isArray(result.data?.posts) ? result.data.posts : [];
  } catch {
    return [];
  }
}

export async function fetchPublishedBlog(slug: string): Promise<BlogPost | null> {
  try {
    const response = await fetch(`${apiUrl}/blogs/${encodeURIComponent(slug)}`, { cache: "no-store", signal: AbortSignal.timeout(8_000) });
    if (!response.ok) return null;
    const result = await response.json();
    return result.data?.post ?? null;
  } catch {
    return null;
  }
}
