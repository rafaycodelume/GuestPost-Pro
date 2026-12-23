import { PUBLISHER_CATALOG } from "./publisherCatalog.js";
import { TRAFFIC_REFERENCES } from "./trafficReferences.js";
import { DOMAIN_RATINGS } from "./domainRatings.js";

// Estimates are for display and filtering only. They are not Ahrefs measurements.
export const SITES = PUBLISHER_CATALOG.map((entry) => {
  const reference = TRAFFIC_REFERENCES[entry.domain.toLowerCase()];
  const withTraffic = !Number(entry.traffic) && reference
    ? { ...entry, traffic: reference.traffic, trafficSource: reference.source, trafficPeriod: reference.period }
    : entry;
  const rating = DOMAIN_RATINGS[entry.domain.toLowerCase()];
  const site = rating && Number.isFinite(rating.dr)
    ? { ...withTraffic, dr: rating.dr, drVerified: true, drCheckedAt: rating.checkedAt }
    : withTraffic;
  if (site.drVerified) return site;
  if (Number(site.dr) > 0 || !(Number(site.da) > 0)) return site;
  const hash = Array.from(site.domain).reduce((value, char) => (value * 31 + char.charCodeAt(0)) >>> 0, 0);
  const offset = (hash % 11) - 5;
  return { ...site, dr: Math.max(1, Math.min(100, Number(site.da) + offset)), drEstimated: true };
});
