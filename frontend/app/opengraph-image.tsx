import { ImageResponse } from "next/og";

export const alt = "GuestPost Pro guest posting marketplace";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: "#f7f8f3", padding: 58, color: "#26351f", fontFamily: "Arial, sans-serif" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: "100%", border: "2px solid #e7e8d9", borderRadius: 34, background: "#ffffff", padding: 58 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 15, fontSize: 26, fontWeight: 700 }}>
            <div style={{ display: "flex", width: 42, height: 42, alignItems: "center", justifyContent: "center", borderRadius: 14, background: "#4f7d32", color: "white" }}>G</div>
            GuestPost Pro
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div style={{ fontSize: 60, lineHeight: 1.08, fontWeight: 700, letterSpacing: -2 }}>Guest posting, made clearer.</div>
            <div style={{ fontSize: 26, color: "#59624d" }}>Compare websites by niche, country, authority and traffic.</div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 20, color: "#4f7d32" }}>Browse placements <span style={{ color: "#f5b52e" }}>●</span> Plan your campaign</div>
        </div>
      </div>
    ),
    { ...size },
  );
}
