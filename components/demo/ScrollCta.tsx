"use client";

// Every CTA on /demo is one of these: a plain in-page link to the Step 2
// application card (so it works before hydration) that fires cta_click with
// cta_source "demo" and WHICH control it was (cta_button: band | sticky).
// It opens nothing: the form is already on the page, inline.

import { APPLICATION_FORMS, EVENTS, type CtaButton } from "@/config/tracking";
import { track } from "@/lib/track";
import { DEMO_APPLY_ID } from "./ids";

export default function ScrollCta({
  button,
  className,
  children,
}: {
  button: Extract<CtaButton, "band" | "sticky">;
  className: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={`#${DEMO_APPLY_ID}`}
      data-cta={button}
      className={className}
      onClick={() =>
        track(EVENTS.ctaClick, { cta_source: APPLICATION_FORMS.demo.ctaSource, cta_button: button })
      }
    >
      {children}
    </a>
  );
}
