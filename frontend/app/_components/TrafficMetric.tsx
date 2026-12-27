import type { Site } from "@/lib/api";

export default function TrafficMetric({ site, formatted }: { site: Pick<Site, "traffic" | "trafficSource">; formatted: string }) {
  if (!site.traffic && !site.trafficSource) return <span>—</span>;
  return <span className="inline-flex items-center gap-1">
    <strong className="font-medium">{formatted}</strong>
    <span className="text-xs font-normal text-[#6D775F]">/ mo</span>
  </span>;
}
