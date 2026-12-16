"use client";

import countries, { VIEW_BOX } from "world-map-country-shapes";
import { useRef, useState, type HTMLAttributes } from "react";

const countryNames = new Intl.DisplayNames(["en"], { type: "region" });

export default function InteractiveWorldMap(props: HTMLAttributes<HTMLDivElement>) {
  const [hoveredCountry, setHoveredCountry] = useState("");
  const tooltipRef = useRef<HTMLDivElement>(null);
  const { className, style, ...containerProps } = props;
  return (
    <div {...containerProps} className={className} style={style}>
      <svg
        viewBox={VIEW_BOX}
        className="h-full w-full overflow-visible"
        role="img"
        aria-label="Interactive world map. Hover over a country or island to highlight it and see its name."
        onPointerMove={(event) => {
          if (!tooltipRef.current) return;
          const bounds = event.currentTarget.getBoundingClientRect();
          const x = Math.max(12, Math.min(event.clientX - bounds.left + 14, bounds.width - 128));
          const y = Math.max(10, Math.min(event.clientY - bounds.top + 14, bounds.height - 46));
          tooltipRef.current.style.left = `${x}px`;
          tooltipRef.current.style.top = `${y}px`;
        }}
        onPointerLeave={() => setHoveredCountry("")}
      >
        <defs>
          <pattern id="coverage-country-texture" width="18" height="18" patternUnits="userSpaceOnUse">
            <rect width="18" height="18" fill="#EAF1E4" />
            <circle cx="4" cy="4" r="2.1" fill="#75965E" fillOpacity=".38" />
          </pattern>
          <filter id="coverage-hover-shadow" x="-45%" y="-45%" width="190%" height="190%" colorInterpolationFilters="sRGB">
            <feDropShadow dx="0" dy="8" stdDeviation="7" floodColor="#26351F" floodOpacity=".28" />
          </filter>
          <radialGradient id="coverage-map-halo">
            <stop stopColor="#FFD16A" stopOpacity=".18" />
            <stop offset="1" stopColor="#FFD16A" stopOpacity="0" />
          </radialGradient>
        </defs>

        <ellipse cx="1000" cy="505" rx="920" ry="490" fill="url(#coverage-map-halo)" />
        <g className="coverage-world-grid" aria-hidden="true">
          <path d="M65 500h1870M120 400h1760M240 300h1520M420 200h1160M240 600h1520M420 700h1160" />
          <path d="M1000 62c-190 170-190 830 0 878m0-878c190 170 190 830 0 878M760 77c-110 170-110 800 0 848m480-848c110 170 110 800 0 848" />
        </g>
        <g>
          {countries.map(({ id, shape }) => {
            const name = countryNames.of(id) ?? id;
            return (
              <path
                key={id}
                d={shape}
                className="coverage-world-country"
                fill="url(#coverage-country-texture)"
                stroke="#FFFFFF"
                strokeWidth="2.2"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
                onPointerEnter={() => setHoveredCountry(name)}
                onFocus={() => setHoveredCountry(name)}
                onBlur={() => setHoveredCountry("")}
              >
                <title>{name}</title>
              </path>
            );
          })}
        </g>
        <g className="coverage-world-continent-labels" aria-hidden="true">
          <text x="435" y="294">NORTH AMERICA</text>
          <text x="630" y="676">SOUTH AMERICA</text>
          <text x="1050" y="226">EUROPE</text>
          <text x="1068" y="538">AFRICA</text>
          <text x="1470" y="300">ASIA</text>
          <text x="1690" y="620">OCEANIA</text>
        </g>
        <g className="coverage-map-marker-pulses" aria-hidden="true">
          <circle className="coverage-map-pulse" cx="490" cy="340" r="10" /><circle className="coverage-map-pulse" cx="1020" cy="260" r="10" />
          <circle className="coverage-map-pulse" cx="1400" cy="400" r="10" /><circle className="coverage-map-pulse" cx="1700" cy="730" r="10" />
        </g>
        <g className="coverage-map-markers" aria-hidden="true">
          <circle data-coverage-pin="north-america" cx="490" cy="340" r="8" /><circle data-coverage-pin="europe" cx="1020" cy="260" r="8" />
          <circle data-coverage-pin="asia" cx="1400" cy="400" r="8" /><circle data-coverage-pin="oceania" cx="1700" cy="730" r="8" />
        </g>
      </svg>
      {hoveredCountry && <div ref={tooltipRef} className="coverage-map-tooltip pointer-events-none absolute left-3 top-3 z-20 rounded-full border border-white/90 bg-white/95 px-3 py-1.5 text-xs font-semibold text-[#26351F] shadow-[0_8px_24px_rgba(38,53,31,0.16)]">{hoveredCountry}</div>}
    </div>
  );
}
