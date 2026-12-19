import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, Layers3 } from "lucide-react";
import BrandWordmark from "../../_components/BrandWordmark";
import { getSiteUrl } from "@/lib/seo";
import { topicGuides } from "@/lib/topic-guides";
import { getTopicListings } from "@/lib/topic-listings";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return topicGuides.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const topic = topicGuides.find((item) => item.slug === slug);
  if (!topic) return {};
  const origin = getSiteUrl();
  const url = origin ? new URL(`/topics/${topic.slug}`, origin).toString() : undefined;
  return {
    title: topic.title,
    description: topic.summary,
    alternates: url ? { canonical: url } : undefined,
    openGraph: { title: `${topic.title} | GuestPost Pro`, description: topic.summary, ...(url ? { url } : {}) },
  };
}

export default async function TopicPage({ params }: Props) {
  const { slug } = await params;
  const topic = topicGuides.find((item) => item.slug === slug);
  if (!topic) notFound();
  const listings = await getTopicListings(topic.category);

  return (
    <div className="min-h-screen bg-[#FFFDF7] text-[#26351F]">
      <header className="border-b border-[#E7E8D9] bg-white">
        <div className="mx-auto flex max-w-[1120px] items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link href="/" aria-label="GuestPost Pro home"><BrandWordmark /></Link>
          <Link href="/" className="inline-flex items-center gap-2 rounded-full border border-[#E7E8D9] px-4 py-2 text-sm font-medium hover:border-[#4F7D32]"><ArrowLeft size={15} /> Marketplace</Link>
        </div>
      </header>
      <main className="mx-auto max-w-[1120px] px-4 py-10 sm:px-6 sm:py-16">
        <div className="rounded-[30px] border border-[#DDE6D5] bg-gradient-to-br from-[#F1F7ED] via-white to-[#FFF8E8] p-6 sm:p-10">
          <p className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#4F7D32]"><Layers3 size={15} /> Publisher guide</p>
          <h1 className="mt-5 text-[clamp(2rem,5vw,3.5rem)] font-semibold leading-tight tracking-[-0.04em]">{topic.title}</h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-[#59624D] sm:text-lg">{topic.intro}</p>
          <Link href={`/?category=${encodeURIComponent(topic.category)}#site-listings`} className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#4F7D32] px-5 py-3 text-sm font-semibold text-white hover:bg-[#3E6428]">Browse {topic.category} sites <ArrowRight size={16} /></Link>
        </div>
        <section className="mt-10">
          <h2 className="text-2xl font-semibold tracking-tight">What to check before ordering</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-3">
            {topic.tips.map((tip) => <li key={tip} className="rounded-2xl border border-[#E7E8D9] bg-white p-5 text-sm leading-6 text-[#59624D]"><CheckCircle2 size={19} className="mb-3 text-[#4F7D32]" />{tip}</li>)}
          </ul>
        </section>
        {listings.length > 0 && <section className="mt-10">
          <h2 className="text-2xl font-semibold tracking-tight">Explore {topic.category} publishers</h2>
          <p className="mt-2 text-sm text-[#59624D]">A selection from the current marketplace. Check the full listing before ordering.</p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {listings.map((site) => <li key={site.domain} className="rounded-2xl border border-[#E7E8D9] bg-white p-5">
              <h3 className="break-words font-semibold">{site.domain}</h3>
              <p className="mt-1 text-sm text-[#59624D]">{site.country || "Country not listed"}</p>
              <p className="mt-3 text-sm font-medium text-[#3D6428]">DA {site.da} · DR {site.dr} · ${site.price}/link</p>
            </li>)}
          </ul>
        </section>}
        <nav aria-label="Other publisher guides" className="mt-10 border-t border-[#E7E8D9] pt-6">
          <h2 className="text-lg font-semibold">Explore other niches</h2>
          <div className="mt-3 flex flex-wrap gap-2">{topicGuides.filter((item) => item.slug !== slug).map((item) => <Link key={item.slug} href={`/topics/${item.slug}`} className="rounded-full border border-[#E7E8D9] bg-white px-4 py-2 text-sm text-[#3D6428] hover:border-[#4F7D32]">{item.category}</Link>)}</div>
        </nav>
      </main>
    </div>
  );
}
