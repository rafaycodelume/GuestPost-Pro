import { PUBLISHER_CATALOG } from "./publisherCatalog.js";
import { TRAFFIC_REFERENCES } from "./trafficReferences.js";
import { DOMAIN_RATINGS } from "./domainRatings.js";
import { AUDIENCE_REFERENCES } from "./audienceReferences.js";
import { TRAFFIC_SNAPSHOTS } from "./trafficSnapshots.js";
import { AHREFS_TRAFFIC } from "./ahrefsTraffic.js";
import { AHREFS_BATCH_METRICS } from "./ahrefsBatchMetrics.js";

// Estimates are for display and filtering only. They are not Ahrefs measurements.
export const SITES = PUBLISHER_CATALOG.map((entry) => {
  const key = entry.domain.toLowerCase();
  const snapshot = TRAFFIC_SNAPSHOTS[key];
  const reference = TRAFFIC_REFERENCES[key];
  const ahrefs = AHREFS_TRAFFIC[key];
  const batch = AHREFS_BATCH_METRICS[key];
  const withTraffic = batch
    ? { ...entry, traffic: batch.traffic ?? 0,
      trafficSource: batch.traffic === null || batch.trafficOrigin === "spreadsheet" ? undefined : "https://app.ahrefs.com/site-explorer/overview/v2/subdomains/live?target=" + encodeURIComponent(key),
      trafficPeriod: batch.trafficOrigin === "spreadsheet" ? undefined : batch.checkedAt,
      trafficProvider: batch.trafficOrigin === "spreadsheet" ? "Provided spreadsheet" : "Ahrefs organic" }
    : ahrefs
    ? { ...entry, traffic: ahrefs.traffic, trafficSource: ahrefs.source, trafficPeriod: ahrefs.checkedAt, trafficProvider: "Ahrefs organic" }
    : !Number(entry.traffic) && reference
    ? { ...entry, traffic: reference.traffic, trafficSource: reference.source, trafficPeriod: reference.period, trafficProvider: reference.provider }
    : !Number(entry.traffic) && snapshot
      ? { ...entry, traffic: snapshot.traffic, trafficSource: snapshot.source, trafficPeriod: "Snapshot checked 23 Dec 2026", trafficProvider: snapshot.provider }
      : entry;
  const audience = batch ? (batch.organicCountry ? {
    country: batch.organicCountry, period: batch.checkedAt, provider: "Ahrefs organic",
    scope: "organic search", source: "https://app.ahrefs.com/site-explorer/overview/v2/subdomains/live?target=" + encodeURIComponent(key)
  } : undefined) : AUDIENCE_REFERENCES[key] ?? (snapshot ? {
    country: snapshot.country, source: snapshot.source, period: "Snapshot checked 23 Dec 2026", provider: "HypeStat"
  } : undefined);
  const withAudience = audience ? {
    ...withTraffic,
    audienceCountry: audience.country,
    audiencePeriod: audience.period,
    audienceSource: audience.source,
    audienceProvider: audience.provider,
    audienceScope: audience.scope
  } : withTraffic;
  const rating = DOMAIN_RATINGS[entry.domain.toLowerCase()];
  const site = batch && Number.isFinite(batch.dr)
    ? { ...withAudience, dr: batch.dr, drVerified: true, drEstimated: false, drCheckedAt: batch.checkedAt }
    : rating && Number.isFinite(rating.dr)
    ? { ...withAudience, dr: rating.dr, drVerified: true, drCheckedAt: rating.checkedAt }
    : withAudience;
  if (site.drVerified) return site;
  if (Number(site.dr) > 0 || !(Number(site.da) > 0)) return site;
  const hash = Array.from(site.domain).reduce((value, char) => (value * 31 + char.charCodeAt(0)) >>> 0, 0);
  const offset = (hash % 11) - 5;
  return { ...site, dr: Math.max(1, Math.min(100, Number(site.da) + offset)), drEstimated: true };
});
