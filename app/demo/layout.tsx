import type { Metadata, Viewport } from "next";
import DemoTheme from "@/components/demo/DemoTheme";

// /demo and /demo/thank-you share the cream theme (components/demo/) and are
// never indexed.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#F6F3EC",
  width: "device-width",
  initialScale: 1,
};

export default function DemoLayout({ children }: LayoutProps<"/demo">) {
  return <DemoTheme>{children}</DemoTheme>;
}
