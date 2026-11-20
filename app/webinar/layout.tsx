import type { Metadata } from "next";
import { JetBrains_Mono } from "next/font/google";

// JetBrains Mono is only used by the webinar routes (eyebrows, labels, the
// countdown), so it is loaded here instead of the root layout. The wrapper is
// display: contents: it carries the font variable (and the .webinar scope for
// globals.css) without becoming a box in the body's flex column.
const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-jetbrains",
  display: "swap",
});

// Both /webinar and /webinar/thank-you are never indexed.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function WebinarLayout({ children }: LayoutProps<"/webinar">) {
  return <div className={`${mono.variable} webinar contents`}>{children}</div>;
}
