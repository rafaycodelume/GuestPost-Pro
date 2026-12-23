"use client";

import { Check, Plus } from "lucide-react";
import { type Site } from "@/lib/api";
import { useTopicCart } from "./TopicChrome";
import MetricBrand from "./MetricBrand";
import DrMetric from "./DrMetric";
import AudienceMetric from "./AudienceMetric";

export default function TopicListings({ sites }: { sites: Site[] }) {
  const { domains, pending, ready, toggle } = useTopicCart();

  return <>
    <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {sites.map((site) => <li key={site.domain} className="flex flex-col items-start rounded-2xl border border-[#E7E8D9] bg-white p-5">
        <h3 className="break-all font-semibold">{site.domain}</h3>
        <p className="mt-1 text-sm text-[#59624D]">{site.country || "Country not listed"}</p>
        <AudienceMetric site={site} />
        <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-[#3D6428]"><span className="inline-flex items-center gap-1"><MetricBrand name="moz" /> DA {site.da}</span><span className="inline-flex items-center gap-1">DR <DrMetric site={site} /></span><span>· ${site.price}/link</span></p>
        <button type="button" disabled={!ready || pending.has(site.domain)} aria-pressed={domains.has(site.domain)} onClick={() => void toggle(site)} className="topic-action mt-4 inline-flex items-center gap-2 rounded-full bg-[#4F7D32] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#3E6428] disabled:opacity-70">
          {domains.has(site.domain) ? <><Check size={15} /> Added to order</> : <><Plus size={15} /> Add to order</>}
        </button>
      </li>)}
    </ul>
    {sites.some(site => site.drVerified) && <p className="mt-3 text-xs text-[#59624D]"><a href="https://ahrefs.com/" target="_blank" rel="noreferrer" className="underline">Domain Rating by Ahrefs</a></p>}
  </>;
}
