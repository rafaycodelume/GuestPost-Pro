import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { SITES } from "../backend/src/sites.js";

const dir = process.argv[2];
if (!dir) throw Error("Pass the directory containing the batch CSV files.");
function parseLine(line) {
  return line.split("\t").map(value => value.replace(/^"|"$/g, "").replace(/""/g, '"'));
}
const normalize = value => value.toLowerCase().replace(/^https?:\/\//, "").replace(/\/$/, "");
const catalog = new Set(SITES.map(site => normalize(site.domain)));
const files = readdirSync(dir).filter(file => /^batch_analysis_2026-12-26_.*\.csv$/.test(file)).sort();
const records = new Map();
let unmatched = 0, duplicates = 0;
for (const file of files) {
  const bytes = readFileSync(join(dir, file));
  const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf16le" : "utf8";
  const lines = bytes.toString(encoding).replace(/^\uFEFF/, "").trimEnd().split(/\r?\n/);
  const headers = parseLine(lines.shift());
  for (const column of ["Target", "Domain Rating", "Organic / Traffic"]) {
    if (!headers.includes(column)) throw Error("Missing " + column + " in " + file);
  }
  for (const line of lines) {
    const values = parseLine(line);
    const row = Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""]));
    const domain = normalize(row.Target);
    if (!catalog.has(domain)) { unmatched++; continue; }
    if (records.has(domain)) duplicates++;
    records.set(domain, { row, file });
  }
}
console.log(JSON.stringify({ files: files.length, matched: records.size, duplicates, unmatched,
  absentFromBatch: [...catalog].filter(domain => !records.has(domain)),
  samples: [...records].slice(0, 4).map(([domain, {row}]) => [domain, row["Domain Rating"], row["Organic / Traffic"], row["Organic / Top Countries"]]),
  missingDR: [...records.values()].filter(({row}) => !row["Domain Rating"]).length,
  missingTraffic: [...records.values()].filter(({row}) => !row["Organic / Traffic"]).length
}, null, 2));

if (process.argv.includes("--write")) {
  const metrics = {};
  const regions = new Intl.DisplayNames(["en"], { type: "region", fallback: "none" });
  for (const [domain, { row, file }] of records) {
    const dr = row["Domain Rating"] === "" ? null : Number(row["Domain Rating"]);
    const traffic = row["Organic / Traffic"] === "" ? null : Number(row["Organic / Traffic"]);
    if (dr !== null && (!Number.isFinite(dr) || dr < 0 || dr > 100)) throw Error("Invalid DR: " + domain);
    if (traffic !== null && (!Number.isSafeInteger(traffic) || traffic < 0)) throw Error("Invalid traffic: " + domain);
    const topCode = row["Organic / Top Countries"]?.match(/^\(([a-z]{2}),\s*([\d,]+)\)/i);
    const countryCode = topCode && Number(topCode[2].replace(/,/g, "")) > 0 ? topCode[1].toUpperCase() : null;
    const country = countryCode ? regions.of(countryCode === "UK" ? "GB" : countryCode) : null;
    metrics[domain] = { dr, traffic, organicCountry: country ?? null, checkedAt: "2026-12-26", source: file };
  }
  writeFileSync(new URL("../backend/src/ahrefsBatchMetrics.js", import.meta.url),
    "// Ahrefs Batch Analysis export, 26 December 2026. Organic traffic is estimated.\nexport const AHREFS_BATCH_METRICS = " +
    JSON.stringify(metrics, null, 2) + ";\n");
  console.log("Wrote " + records.size + " matched records.");
}
