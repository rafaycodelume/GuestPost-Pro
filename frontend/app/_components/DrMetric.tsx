import type { Site } from "@/lib/api";
import MetricBrand from "./MetricBrand";

export default function DrMetric({ site }: { site: Pick<Site, "dr" | "drEstimated" | "drVerified" | "drCheckedAt"> }) {
  if (site.drVerified) return <span title={`Domain Rating by Ahrefs · checked ${site.drCheckedAt ?? ""}`}><MetricBrand name="ahrefs" /> {site.dr}<a href="https://ahrefs.com/" target="_blank" rel="noreferrer" className="ml-1 text-[10px] font-normal text-[#6D775F]">Domain Rating by Ahrefs</a></span>;
  if (!site.dr) return <span title="DR not available">—</span>;
  if (site.drEstimated) return <span title="Estimate based on DA. Not an Ahrefs measurement.">{site.dr} <small className="text-[10px] font-normal text-[#6D775F]">est.</small></span>;
  return <><MetricBrand name="ahrefs" /> {site.dr}</>;
}
