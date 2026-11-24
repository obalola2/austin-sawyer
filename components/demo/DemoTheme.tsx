import { Source_Serif_4 } from "next/font/google";
import "./demo.css";

// The cream theme for /demo, /demo/thank-you and /disclosures. It is its OWN
// light theme: every colour comes from the --d-* tokens in demo.css, scoped to
// the .demo wrapper, and none of the site's dark tokens are used. Source
// Serif 4 is loaded here, so only these routes pay for it; Inter comes from
// the root layout.
const serif = Source_Serif_4({
  subsets: ["latin"],
  weight: ["400", "600"],
  style: ["normal", "italic"],
  variable: "--font-source-serif",
  display: "swap",
});

export default function DemoTheme({ children }: { children: React.ReactNode }) {
  return <div className={`${serif.variable} demo`}>{children}</div>;
}
