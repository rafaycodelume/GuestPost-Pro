import Link from "next/link";
import TopicChrome from "./TopicChrome";
import type { ReactNode } from "react";

const pages = [
  ["about", "About"],
  ["contact", "Contact"],
  ["privacy", "Privacy"],
  ["terms", "Terms"],
  ["disclaimer", "Disclaimer"],
] as const;

export function InfoPage({
  title,
  eyebrow,
  summary,
  active,
  children,
}: {
  title: string;
  eyebrow: string;
  summary: string;
  active: (typeof pages)[number][0];
  children: ReactNode;
}) {
  return (
    <TopicChrome>
      <main className="mx-auto max-w-[960px] px-4 pb-16 pt-10 sm:px-6 sm:pt-14">
        <div className="mb-7 max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#4F7D32]">{eyebrow}</p>
          <h1 className="mt-3 text-3xl font-semibold leading-tight tracking-[-0.035em] text-[#26351F] sm:text-[42px]">{title}</h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#59624D] sm:text-lg">{summary}</p>
        </div>

        <nav aria-label="Company and policy pages" className="mb-6 flex flex-wrap gap-2">
          {pages.map(([slug, label]) => (
            <Link key={slug} href={`/${slug}`} aria-current={active === slug ? "page" : undefined} className={`rounded-full border px-3.5 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32] ${active === slug ? "border-[#4F7D32] bg-[#4F7D32] text-white" : "border-[#E7E8D9] bg-white text-[#59624D] hover:border-[#4F7D32] hover:text-[#26351F]"}`}>{label}</Link>
          ))}
        </nav>

        <article className="rounded-3xl border border-[#E7E8D9] bg-white px-5 py-7 shadow-[0_8px_30px_rgba(38,53,31,0.04)] sm:px-9 sm:py-10">
          <p className="mb-7 text-xs text-[#6D775F]">Last updated: December 12, 2026</p>
          <div className="info-prose">{children}</div>
        </article>
      </main>

    </TopicChrome>
  );
}

export function InfoSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return <section id={id} className="scroll-mt-8 border-t border-[#E7E8D9] pt-6 first:border-0 first:pt-0"><h2 className="text-xl font-semibold tracking-tight text-[#26351F] sm:text-[22px]">{title}</h2><div className="mt-3 space-y-3 text-[15px] leading-7 text-[#59624D]">{children}</div></section>;
}

export function InfoList({ items }: { items: string[] }) {
  return <ul className="list-disc space-y-2 pl-5 marker:text-[#4F7D32]">{items.map((item) => <li key={item}>{item}</li>)}</ul>;
}
