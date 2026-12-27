import type { Site } from "@/lib/api";

export default function AudienceMetric({ site }: { site: Pick<Site, "audienceCountry" | "audiencePeriod" | "audienceSource" | "audienceProvider" | "audienceScope"> }) {
  if (!site.audienceCountry) return null;
  const label = `Top audience: ${site.audienceCountry}`;
  return <span className="mt-1 block text-[11px] font-medium text-[#3D6428]" title={`${site.audienceProvider ?? ""} · ${site.audiencePeriod ?? ""}${site.audienceScope ? " · " + site.audienceScope : ""}`}>
    {site.audienceSource ? <a href={site.audienceSource} target="_blank" rel="noreferrer" onClick={event => event.stopPropagation()} className="underline decoration-[#A9C296] underline-offset-2">{label}</a> : label}
{site.audienceScope === "desktop" ? " (desktop)" : site.audienceScope === "organic search" ? " (organic)" : ""}
  </span>;
}
