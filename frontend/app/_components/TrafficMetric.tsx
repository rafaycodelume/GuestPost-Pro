import type { Site } from "@/lib/api";
import MetricBrand from "./MetricBrand";

export default function TrafficMetric({ site, formatted }: { site: Pick<Site, "traffic" | "trafficSource" | "trafficPeriod" | "trafficProvider">; formatted: string }) {
  if (!site.traffic && !site.trafficSource) return <span title="Traffic not available">—</span>;
  if (site.trafficSource) return <span className="inline-flex flex-wrap items-center gap-x-1.5" title={`${site.trafficProvider ?? "Semrush"} estimate, ${site.trafficPeriod ?? ""}`}>
    <strong className="font-medium">{formatted}</strong>
    <span className="text-xs font-normal text-[#6D775F]">/ mo</span>
    <a className="text-[10px] font-normal text-[#59624D] underline" href={site.trafficSource} target="_blank" rel="noreferrer" onClick={event => event.stopPropagation()}>{site.trafficProvider ?? "Semrush"} · {site.trafficPeriod}</a>
  </span>;
  return <><MetricBrand name="ahrefs" /> <strong className="font-medium">{formatted}</strong><span className="ml-1 text-xs font-normal text-[#6D775F]">/ mo</span></>;
}
