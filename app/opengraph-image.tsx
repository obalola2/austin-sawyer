import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

// The share image for every route (/, /confirmed, /thank-you inherit it from
// the root segment; metadataBase in app/layout.tsx makes its URL absolute).
// Cream background, the wordmark with "Farming" in gold, one line, one small
// line. No figures. The fonts are read once at module scope (they do not
// depend on the request), so the image is generated at build.
export const alt = "QuantFarming: learn to trade like a professional, without risking your own money.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const HEADLINE = "Learn to trade like a professional, without risking your own money.";
const SMALL = "Live mentorship · Arizona + online";

const font = (file: string) => readFile(join(process.cwd(), "assets", "fonts", file));
const [serifSemiBold, serifRegular, interMedium] = await Promise.all([
  font("SourceSerif4-SemiBold.ttf"),
  font("SourceSerif4-Regular.ttf"),
  font("Inter-Medium.ttf"),
]);

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 84px",
          background: "#F6F3EC",
          color: "#1D1F1C",
          borderBottom: "14px solid #163B2D",
        }}
      >
        <div style={{ display: "flex", fontFamily: "Source Serif 4", fontWeight: 600, fontSize: 54, letterSpacing: "-0.01em", color: "#163B2D" }}>
          Quant<span style={{ color: "#B98B4E" }}>Farming</span>
        </div>
        <div style={{ display: "flex", maxWidth: 960, fontFamily: "Source Serif 4", fontWeight: 400, fontSize: 68, lineHeight: 1.14, letterSpacing: "-0.015em" }}>
          {HEADLINE}
        </div>
        <div style={{ display: "flex", alignItems: "center", fontFamily: "Inter", fontWeight: 500, fontSize: 26, letterSpacing: "0.04em", color: "#5F665F" }}>
          <div style={{ width: 44, height: 3, marginRight: 20, background: "#B98B4E" }} />
          {SMALL}
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Source Serif 4", data: serifSemiBold, style: "normal", weight: 600 },
        { name: "Source Serif 4", data: serifRegular, style: "normal", weight: 400 },
        { name: "Inter", data: interMedium, style: "normal", weight: 500 },
      ],
    }
  );
}
