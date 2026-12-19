"use client";

import { useState } from "react";
import { ArrowRight, Check, Plus } from "lucide-react";
import { createSelection, listSelections, type Site } from "@/lib/api";

export default function TopicListings({ sites }: { sites: Site[] }) {
  const [added, setAdded] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function addToOrder(site: Site) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const { records } = await listSelections();
      if (!records.some((record) => record.value.domain === site.domain)) {
        const { featured: _featured, ...selection } = site;
        await createSelection(selection);
      }
      setAdded((previous) => new Set(previous).add(site.domain));
    } catch {
      setError("Could not save this selection. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {sites.map((site) => <li key={site.domain} className="flex flex-col items-start rounded-2xl border border-[#E7E8D9] bg-white p-5">
        <h3 className="break-all font-semibold">{site.domain}</h3>
        <p className="mt-1 text-sm text-[#59624D]">{site.country || "Country not listed"}</p>
        <p className="mt-3 text-sm font-medium text-[#3D6428]">DA {site.da} · DR {site.dr} · ${site.price}/link</p>
        <button type="button" disabled={busy || added.has(site.domain)} onClick={() => addToOrder(site)} className="topic-action mt-4 inline-flex items-center gap-2 rounded-full bg-[#4F7D32] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#3E6428] disabled:opacity-70">
          {added.has(site.domain) ? <><Check size={15} /> Added to order</> : <><Plus size={15} /> Add to order</>}
        </button>
      </li>)}
    </ul>
    {error && <p role="alert" className="mt-3 text-sm text-[#A92E1C]">{error}</p>}
    {added.size > 0 && <a href="/?checkout=1" className="topic-action mt-5 inline-flex items-center gap-2 rounded-full bg-[#4F7D32] px-5 py-3 text-sm font-semibold text-white hover:bg-[#3E6428]">Review order <ArrowRight size={16} /></a>}
  </>;
}
