"use client";

import countries, { VIEW_BOX } from "world-map-country-shapes";
import { memo, useRef, type HTMLAttributes } from "react";

const countryNames = new Intl.DisplayNames(["en"], { type: "region" });
const regionCountries = [
  new Set(["US", "CA"]),
  new Set(["GB", "DE", "FR", "ES", "NL"]),
  new Set(["AE", "IN", "PK", "SG", "TH", "ID"]),
  new Set(["AU"]),
];

type InteractiveWorldMapProps = HTMLAttributes<HTMLDivElement> & { activeRegion?: number | null; isVisible?: boolean };

function InteractiveWorldMap(props: InteractiveWorldMapProps) {
  const tooltipRef = useRef<HTMLDivElement>(null);
  const countryNameRef = useRef<HTMLSpanElement>(null);
  const { className, style, activeRegion = null, isVisible = true, ...containerProps } = props;
  const showCountry = (name: string) => {
    if (countryNameRef.current) countryNameRef.current.textContent = name;
    tooltipRef.current?.classList.remove("invisible", "opacity-0");
    tooltipRef.current?.classList.add("visible", "opacity-100");
  };
  const hideCountry = () => {
    tooltipRef.current?.classList.add("invisible", "opacity-0");
    tooltipRef.current?.classList.remove("visible", "opacity-100");
  };
  return (
    <div {...containerProps} className={`${className ?? ""}${isVisible ? "" : " coverage-map-paused"}`} style={style}>
      <svg
        viewBox={VIEW_BOX}
        className="h-full w-full overflow-visible"
        role="img"
        aria-label="Interactive world map. Hover over a country or island to highlight it and see its name."
        onPointerMove={(event) => {
          if (!tooltipRef.current) return;
          const bounds = event.currentTarget.getBoundingClientRect();
          const x = Math.max(12, Math.min(event.clientX - bounds.left + 16, bounds.width - 202));
          const y = Math.max(10, Math.min(event.clientY - bounds.top + 16, bounds.height - 62));
          tooltipRef.current.style.left = `${x}px`;
          tooltipRef.current.style.top = `${y}px`;
        }}
        onPointerLeave={hideCountry}
      >
        <defs>
          <linearGradient id="coverage-land-gradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#E6EEDF" />
            <stop offset=".52" stopColor="#F0F2E7" />
            <stop offset="1" stopColor="#E1EAD9" />
          </linearGradient>
          <pattern id="coverage-country-texture" width="24" height="24" patternUnits="userSpaceOnUse">
            <rect width="24" height="24" fill="url(#coverage-land-gradient)" />
            <circle cx="5" cy="5" r="1.05" fill="#6D895C" fillOpacity=".20" />
            <circle cx="17" cy="16" r=".65" fill="#FFFFFF" fillOpacity=".78" />
          </pattern>
          <filter id="coverage-hover-shadow" x="-45%" y="-45%" width="190%" height="190%" colorInterpolationFilters="sRGB">
            <feDropShadow dx="0" dy="8" stdDeviation="7" floodColor="#26351F" floodOpacity=".28" />
          </filter>
          <radialGradient id="coverage-map-halo">
            <stop stopColor="#FFD16A" stopOpacity=".18" />
            <stop offset="1" stopColor="#FFD16A" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="coverage-map-ocean">
            <stop stopColor="#FFFFFF" stopOpacity=".76" />
            <stop offset=".72" stopColor="#F4F6EF" stopOpacity=".32" />
            <stop offset="1" stopColor="#E7EEE2" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="coverage-map-scan-gradient" x1="0" y1="0" x2="1" y2="0">
            <stop stopColor="#4F7D32" stopOpacity="0" />
            <stop offset=".5" stopColor="#4F7D32" stopOpacity=".12" />
            <stop offset="1" stopColor="#F5B52E" stopOpacity="0" />
          </linearGradient>
          <clipPath id="coverage-map-scan-clip"><ellipse cx="1000" cy="505" rx="925" ry="470" /></clipPath>
        </defs>

        <ellipse cx="1000" cy="505" rx="960" ry="500" fill="url(#coverage-map-ocean)" />
        <ellipse cx="1000" cy="505" rx="920" ry="490" fill="url(#coverage-map-halo)" />
        <g className="coverage-world-grid" aria-hidden="true">
          <path d="M65 500h1870M120 400h1760M240 300h1520M420 200h1160M240 600h1520M420 700h1160" />
          <path d="M1000 62c-190 170-190 830 0 878m0-878c190 170 190 830 0 878M760 77c-110 170-110 800 0 848m480-848c110 170 110 800 0 848" />
        </g>
        <g className="coverage-map-coordinate-labels" aria-hidden="true">
          <text x="112" y="190">60° N</text><text x="112" y="510">0°</text><text x="112" y="830">60° S</text>
          <text x="975" y="940">0° LONGITUDE</text>
        </g>
        <g>
          {countries.map(({ id, shape }) => {
            const name = countryNames.of(id) ?? id;
            return (
              <path
                key={id}
                d={shape}
                className={`coverage-world-country${activeRegion !== null && regionCountries[activeRegion]?.has(id) ? " coverage-world-country-related" : ""}`}
                fill="url(#coverage-country-texture)"
                stroke="#FFFFFF"
                strokeWidth="1.65"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
                onPointerEnter={() => showCountry(name)}
                onFocus={() => showCountry(name)}
                onBlur={hideCountry}
              >
                <title>{name}</title>
              </path>
            );
          })}
        </g>
        <g className="coverage-map-contours" aria-hidden="true">
          <path d="M258 305c60-74 137-82 207-34s83 115 27 167-117 61-178 17-75-90-56-150m29-30c55-47 120-48 173-4s57 83 18 117-86 39-130 10-60-68-61-123" />
          <path d="M530 525c49 34 74 96 63 157s-32 121-17 198m38-337c33 48 46 111 35 173s-34 116-19 170m-93-323c62 40 94 103 81 175" />
          <path d="M834 237c51-50 123-61 184-28s92 80 77 125-64 65-120 51-107-58-141-148m56-22c49-30 101-31 143-4s58 60 47 91-42 41-81 29-76-45-109-116" />
          <path d="M922 385c68-55 145-59 208-10s76 119 33 187-108 100-174 82-99-73-81-152m45-74c54-35 111-32 153 8s46 86 15 126-76 59-119 42-64-55-49-104" />
          <path d="M1194 220c102-64 218-57 302 16s96 164 37 233-157 83-247 37-126-140-92-252m85 12c77-41 158-27 210 39s52 126 6 166-115 47-174 9-80-105-42-214m92 8c50-18 100-4 128 39s22 85-10 108-73 20-105-8-37-77-13-139" />
          <path d="M1570 617c54-32 119-22 162 25s44 98 9 132-92 35-138 1-59-91-33-158m45 8c43-18 85-7 111 29s23 70-2 91-62 21-91-4-37-64-18-116" />
        </g>
        {isVisible && <g className="coverage-map-scan" clipPath="url(#coverage-map-scan-clip)" aria-hidden="true">
          <rect x="-80" y="0" width="160" height="1000" fill="url(#coverage-map-scan-gradient)">
            <animateTransform attributeName="transform" type="translate" from="-150 0" to="2150 0" dur="24s" repeatCount="indefinite" />
          </rect>
        </g>}
        <g className="coverage-world-continent-labels" aria-hidden="true">
          <text x="435" y="294">NORTH AMERICA</text>
          <text x="630" y="676">SOUTH AMERICA</text>
          <text x="1050" y="226">EUROPE</text>
          <text x="1068" y="538">AFRICA</text>
          <text x="1470" y="300">ASIA</text>
          <text x="1690" y="620">OCEANIA</text>
        </g>
        <g className="coverage-map-marker-pulses" aria-hidden="true">
          <circle className={`coverage-map-pulse${activeRegion === 0 ? " coverage-map-pulse-active" : ""}`} cx="490" cy="340" r="10" /><circle className={`coverage-map-pulse${activeRegion === 1 ? " coverage-map-pulse-active" : ""}`} cx="1020" cy="260" r="10" />
          <circle className={`coverage-map-pulse${activeRegion === 2 ? " coverage-map-pulse-active" : ""}`} cx="1400" cy="400" r="10" /><circle className={`coverage-map-pulse${activeRegion === 3 ? " coverage-map-pulse-active" : ""}`} cx="1700" cy="730" r="10" />
        </g>
        <g className="coverage-map-markers" aria-hidden="true">
          <circle className={`coverage-map-marker-halo${activeRegion === 0 ? " coverage-map-marker-halo-active" : ""}`} cx="490" cy="340" r="15" /><circle className={activeRegion === 0 ? "coverage-map-pin-active" : ""} data-coverage-pin="north-america" cx="490" cy="340" r="7" />
          <circle className={`coverage-map-marker-halo${activeRegion === 1 ? " coverage-map-marker-halo-active" : ""}`} cx="1020" cy="260" r="15" /><circle className={activeRegion === 1 ? "coverage-map-pin-active" : ""} data-coverage-pin="europe" cx="1020" cy="260" r="7" />
          <circle className={`coverage-map-marker-halo${activeRegion === 2 ? " coverage-map-marker-halo-active" : ""}`} cx="1400" cy="400" r="15" /><circle className={activeRegion === 2 ? "coverage-map-pin-active" : ""} data-coverage-pin="asia" cx="1400" cy="400" r="7" />
          <circle className={`coverage-map-marker-halo${activeRegion === 3 ? " coverage-map-marker-halo-active" : ""}`} cx="1700" cy="730" r="15" /><circle className={activeRegion === 3 ? "coverage-map-pin-active" : ""} data-coverage-pin="oceania" cx="1700" cy="730" r="7" />
        </g>
      </svg>
      <div ref={tooltipRef} className="coverage-map-tooltip pointer-events-none invisible absolute left-3 top-3 z-20 flex min-w-[174px] items-center gap-2.5 rounded-xl border border-white/90 bg-white/95 px-3 py-2.5 text-[#26351F] opacity-0 shadow-[0_10px_28px_rgba(38,53,31,0.18)] backdrop-blur-sm transition-opacity duration-150"><span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EDF6E7]"><span className="h-2 w-2 rounded-full bg-[#4F7D32] shadow-[0_0_0_4px_rgba(79,125,50,0.12)]" /></span><span className="grid gap-0.5"><span className="text-[9px] font-semibold uppercase tracking-[0.12em] text-[#7B856F]">Country / territory</span><span ref={countryNameRef} className="text-xs font-semibold leading-tight" /></span></div>
    </div>
  );
}

export default memo(InteractiveWorldMap);
