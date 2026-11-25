import { Source_Serif_4 } from "next/font/google";
import "./cream.css";

// The cream theme: /, /confirmed, /terms, /privacy and /disclosures. It is its
// OWN light theme: every colour comes from the --d-* tokens in cream.css,
// scoped to the .demo wrapper, and none of the dark tokens in app/globals.css
// (still used by /bio, /webinar and /thank-you) are read. Source Serif 4 is
// loaded here, so only these routes pay for it; Inter comes from the root
// layout.
const serif = Source_Serif_4({
  subsets: ["latin"],
  weight: ["400", "600"],
  style: ["normal", "italic"],
  variable: "--font-source-serif",
  display: "swap",
});

export default function CreamTheme({ children }: { children: React.ReactNode }) {
  return <div className={`${serif.variable} demo`}>{children}</div>;
}
