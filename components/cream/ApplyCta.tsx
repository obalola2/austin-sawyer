"use client";

// Every "Apply ..." button on / is one of these: a plain in-page link to the
// Step 2 application card (so it works before hydration; the smooth scroll is
// CSS, cream.css) that fires cta_click with WHICH one it was (cta_source) and
// remembers it for the form's hidden field (lib/cta-source.ts). It opens
// nothing: the form is already on the page, inline.

import { EVENTS, type HomeCtaSource } from "@/config/tracking";
import { rememberCta } from "@/lib/cta-source";
import { track } from "@/lib/track";
import { APPLY_ID } from "./ids";

export default function ApplyCta({
  source,
  className = "d-btn",
  children,
}: {
  source: HomeCtaSource;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={`#${APPLY_ID}`}
      data-cta={source}
      className={className}
      onClick={() => {
        rememberCta(source);
        track(EVENTS.ctaClick, { cta_source: source });
      }}
    >
      {children}
    </a>
  );
}
