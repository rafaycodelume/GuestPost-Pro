import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { ArrowLeft, ArrowUpRight, CalendarDays } from "lucide-react";
import { notFound } from "next/navigation";
import BlogContent from "../../_components/BlogContent";
import BrandWordmark from "../../_components/BrandWordmark";
import { fetchPublishedBlog } from "@/lib/blogs";
import { getSiteUrl } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = await fetchPublishedBlog(slug);
  if (!post) return { title: "Article not found", robots: { index: false, follow: true } };
  const title = post.metaTitle || post.title;
  const description = post.metaDescription || post.excerpt;
  const canonical = `/blogs/${post.slug}`;
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: { type: "article", title, description, url: canonical, publishedTime: post.publishedAt ?? post.createdAt, authors: [post.author], ...(post.coverImage ? { images: [{ url: post.coverImage, alt: post.coverAlt || post.title, ...(post.coverTitle ? { title: post.coverTitle } : {}) }] } : {}) },
    twitter: { card: post.coverImage ? "summary_large_image" : "summary", title, description, ...(post.coverImage ? { images: [post.coverImage] } : {}) },
  };
}

export default async function BlogArticlePage({ params }: Props) {
  const { slug } = await params;
  const post = await fetchPublishedBlog(slug);
  if (!post) notFound();
  const nonce = (await headers()).get("x-nonce") ?? "";
  const siteUrl = getSiteUrl();
  const publishedTime = post.publishedAt ?? post.createdAt;
  const structuredData = siteUrl ? { "@context": "https://schema.org", "@type": "BlogPosting", headline: post.title, description: post.metaDescription || post.excerpt, image: post.coverImage || undefined, datePublished: publishedTime, dateModified: post.updatedAt, author: { "@type": "Person", name: post.author }, publisher: { "@type": "Organization", name: "Guest Postings", url: siteUrl.toString() }, mainEntityOfPage: new URL(`/blogs/${post.slug}`, siteUrl).toString(), articleSection: post.category, keywords: [post.focusKeyword, ...post.tags].filter(Boolean).join(", ") } : null;

  return <main className="min-h-screen bg-[#F7F8F3] text-[#26351F]">
    {structuredData && <script nonce={nonce} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />}
    <header className="border-b border-[#E7E8D9] bg-white"><div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6"><Link href="/" aria-label="Back to marketplace"><BrandWordmark /></Link><Link href="/blogs" className="inline-flex items-center gap-2 text-sm font-semibold text-[#59624D] hover:text-[#26351F]"><ArrowLeft size={15} /> All articles</Link></div></header>
    <article className="mx-auto max-w-4xl px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
      <Link href="/blogs" className="inline-flex items-center gap-2 text-sm font-medium text-[#59624D] hover:text-[#26351F]"><ArrowLeft size={15} /> Back to blog</Link>
      <header className="mx-auto mt-8 max-w-3xl text-center"><p className="inline-flex rounded-full bg-[#EDF6E7] px-3 py-1.5 text-xs font-semibold text-[#3D6428]">{post.category}</p><h1 className="mt-5 text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">{post.title}</h1>{post.excerpt && <p className="mt-5 text-lg leading-8 text-[#59624D]">{post.excerpt}</p>}<div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm text-[#6D775F]"><span>By {post.author}</span><span aria-hidden="true">·</span><span className="inline-flex items-center gap-1.5"><CalendarDays size={14} />{new Date(publishedTime).toLocaleDateString("en", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })}</span></div></header>
      {post.coverImage && <figure className="mt-9 overflow-hidden rounded-3xl border border-[#E7E8D9] bg-white shadow-[0_10px_35px_rgba(38,53,31,0.06)]"><img src={post.coverImage} alt={post.coverAlt || post.title} title={post.coverTitle || undefined} fetchPriority="high" className="max-h-[560px] w-full object-cover" />{post.coverCaption && <figcaption className="border-t border-[#E7E8D9] px-4 py-3 text-center text-sm text-[#6D775F]">{post.coverCaption}</figcaption>}</figure>}
      <div className="mx-auto mt-8 max-w-3xl rounded-3xl border border-[#E7E8D9] bg-white px-5 py-6 shadow-[0_8px_28px_rgba(38,53,31,0.035)] sm:px-10 sm:py-10"><BlogContent content={post.content} />{post.tags.length > 0 && <div className="mt-10 flex flex-wrap gap-2 border-t border-[#E7E8D9] pt-6">{post.tags.map((tag) => <span key={tag} className="rounded-full bg-[#F4F8F0] px-3 py-1.5 text-xs font-medium text-[#59624D]">{tag}</span>)}</div>}</div>
      <div className="mx-auto mt-7 flex max-w-3xl flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#315522] p-5 text-white sm:p-6"><div><h2 className="font-semibold">Ready to find the right publishers?</h2><p className="mt-1 text-sm text-white/75">Explore placements by niche, country and authority.</p></div><Link href="/#marketplace" className="blog-primary-button inline-flex items-center gap-2 rounded-full bg-[#4F7D32] px-4 py-2.5 text-sm font-semibold text-white">Browse sites <ArrowUpRight size={15} /></Link></div>
    </article>
  </main>;
}
