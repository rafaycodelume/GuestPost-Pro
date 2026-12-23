import type { Site } from "@/lib/api";
import MetricBrand from "./MetricBrand";

export default function DrMetric({ site }: { site: Pick<Site, "dr" | "drEstimated"> }) {
  if (!site.dr) return <span title="DR not available">—</span>;
  if (site.drEstimated) return <span title="Estimate based on DA. Not an Ahrefs measurement.">{site.dr} <small className="text-[10px] font-normal text-[#6D775F]">est.</small></span>;
  return <><MetricBrand name="ahrefs" /> {site.dr}</>;
}
