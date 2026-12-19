import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { ArrowLeft, ArrowRight, CalendarDays, BookOpenText } from "lucide-react";
import BrandWordmark from "../_components/BrandWordmark";
import { fetchPublishedBlogs } from "@/lib/blogs";
import { getSiteUrl } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Guest Posting & SEO Blog",
  description: "Practical guest posting, link building and SEO guides from Guest Postings.",
  alternates: { canonical: "/blogs" },
  openGraph: { type: "website", title: "Guest Posting & SEO Blog | Guest Postings", description: "Practical guest posting, link building and SEO guides." },
};

function dateLabel(value: string) {
  return new Date(value).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

export default async function BlogsPage() {
  const posts = await fetchPublishedBlogs();
  const nonce = (await headers()).get("x-nonce") ?? "";
  const siteUrl = getSiteUrl();
  const structuredData = siteUrl ? { "@context": "https://schema.org", "@type": "Blog", name: "Guest Postings Blog", url: new URL("/blogs", siteUrl).toString(), blogPost: posts.map((post) => ({ "@type": "BlogPosting", headline: post.title, url: new URL(`/blogs/${post.slug}`, siteUrl).toString(), datePublished: post.publishedAt ?? post.createdAt, description: post.metaDescription || post.excerpt })) } : null;

  return <main className="min-h-screen bg-[#F7F8F3] text-[#26351F]">
    {structuredData && <script nonce={nonce} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />}
    <header className="border-b border-[#E7E8D9] bg-white"><div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6"><Link href="/" aria-label="Back to marketplace" className="flex items-center gap-2"><ArrowLeft size={16} className="text-[#4F7D32]" /><BrandWordmark /></Link><Link href="/" className="blog-primary-button rounded-full bg-[#4F7D32] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#3D6428]">Explore marketplace</Link></div></header>
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 sm:pt-16">
      <div className="max-w-2xl"><p className="inline-flex items-center gap-2 rounded-full bg-[#EDF6E7] px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#3D6428]"><BookOpenText size={14} /> Insights &amp; resources</p><h1 className="mt-5 text-4xl font-semibold tracking-tight sm:text-5xl">The Guest Postings blog</h1><p className="mt-4 text-lg leading-8 text-[#59624D]">Clear, practical advice on guest posting, publisher outreach and building a stronger search presence.</p></div>
      {posts.length ? <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{posts.map((post) => <article key={post.id} className="group overflow-hidden rounded-3xl border border-[#E7E8D9] bg-white shadow-[0_8px_28px_rgba(38,53,31,0.04)] transition hover:-translate-y-1 hover:shadow-[0_14px_34px_rgba(38,53,31,0.09)]">
        <Link href={`/blogs/${post.slug}`} className="block h-full">{post.coverImage ? <img src={post.coverImage} alt={post.coverAlt || post.title} loading="lazy" className="h-52 w-full bg-[#F1F4EC] object-cover transition duration-300 group-hover:scale-[1.02]" /> : <div className="flex h-52 items-center justify-center bg-gradient-to-br from-[#EDF6E7] via-[#FFF8E8] to-[#F3F3E8]"><BookOpenText size={34} className="text-[#4F7D32]" /></div>}<div className="p-5 sm:p-6"><div className="flex flex-wrap items-center gap-2 text-xs"><span className="rounded-full bg-[#FFF8E8] px-2.5 py-1 font-semibold text-[#70551B]">{post.category}</span><span className="inline-flex items-center gap-1.5 text-[#6D775F]"><CalendarDays size={13} />{dateLabel(post.publishedAt ?? post.createdAt)}</span></div><h2 className="mt-4 text-xl font-semibold leading-snug tracking-tight transition group-hover:text-[#3D6428]">{post.title}</h2><p className="mt-2 line-clamp-3 text-sm leading-6 text-[#59624D]">{post.excerpt}</p><span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#3D6428]">Read article <ArrowRight size={15} /></span></div></Link>
      </article>)}</div> : <section className="mt-10 rounded-3xl border border-dashed border-[#D5DDCB] bg-white px-6 py-12 text-center"><BookOpenText className="mx-auto text-[#4F7D32]" size={30} /><h2 className="mt-4 text-xl font-semibold">New articles are on the way</h2><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#59624D]">Our publishing team is preparing practical guides for this blog. Browse the marketplace in the meantime.</p><Link href="/" className="blog-primary-button mt-5 inline-flex rounded-full bg-[#4F7D32] px-5 py-2.5 text-sm font-semibold text-white">Browse marketplace</Link></section>}
    </div>
  </main>;
}
