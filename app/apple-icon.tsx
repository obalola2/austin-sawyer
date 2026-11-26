import { ImageResponse } from "next/og";

// The home-screen icon: the same mark as app/icon.svg (one gold wheat stalk on
// the brand green), drawn full bleed because iOS rounds the corners itself.
// Keep the paths in step with icon.svg.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#163B2D" }}>
        <svg width="180" height="180" viewBox="0 0 64 64" fill="none" stroke="#B98B4E" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M32 54V20" />
          <path d="M32 20V10" />
          <path d="M32 29L22 19" />
          <path d="M32 29L42 19" />
          <path d="M32 40L22 30" />
          <path d="M32 40L42 30" />
        </svg>
      </div>
    ),
    size
  );
}
