import Link from "next/link";
import BrandMark from "./BrandMark";
import BrandWordmark from "./BrandWordmark";
import type { ReactNode } from "react";
import { ArrowLeft, ArrowUpRight } from "lucide-react";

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
    <div className="min-h-screen bg-[#FFFDF7] text-[#26351F]">
      <header className="border-b border-[#E7E8D9] bg-white">
        <div className="mx-auto flex max-w-[1120px] items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 text-base font-bold tracking-tight text-[#26351F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32]">
            <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#4F7D32] text-white"><BrandMark className="h-[19px] w-[19px]" /></span> <BrandWordmark />
          </Link>
          <Link href="/" className="inline-flex items-center gap-2 rounded-full border border-[#E7E8D9] px-3.5 py-2 text-sm font-medium text-[#26351F] transition hover:border-[#4F7D32] hover:bg-[#FFFDF7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32]"><ArrowLeft size={15} /> <span className="hidden sm:inline">Back to marketplace</span><span className="sm:hidden">Marketplace</span></Link>
        </div>
      </header>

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

      <footer className="border-t border-[#E7E8D9] bg-white">
        <div className="mx-auto flex max-w-[1120px] flex-col gap-4 px-4 py-6 text-sm text-[#6D775F] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>© {new Date().getFullYear()} GuestPost Pro</span>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {pages.map(([slug, label]) => <Link key={slug} href={`/${slug}`} className="transition hover:text-[#26351F]">{label}</Link>)}
            <Link href="/" className="inline-flex items-center gap-1 transition hover:text-[#26351F]">Browse marketplace <ArrowUpRight size={13} /></Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

export function InfoSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return <section id={id} className="scroll-mt-8 border-t border-[#E7E8D9] pt-6 first:border-0 first:pt-0"><h2 className="text-xl font-semibold tracking-tight text-[#26351F] sm:text-[22px]">{title}</h2><div className="mt-3 space-y-3 text-[15px] leading-7 text-[#59624D]">{children}</div></section>;
}

export function InfoList({ items }: { items: string[] }) {
  return <ul className="list-disc space-y-2 pl-5 marker:text-[#4F7D32]">{items.map((item) => <li key={item}>{item}</li>)}</ul>;
}
