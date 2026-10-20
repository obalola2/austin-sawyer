"use client";

// The ONLY element that opens the application form.
// Stamps data-cta-ready after hydration as proof the client code ran — a
// dead CTA renders identically to a live one.

import { useEffect, useRef } from "react";
import { EVENTS, type CtaSource } from "@/config/tracking";
import { track } from "@/lib/track";
import { openApplication } from "@/lib/typeform";

export default function ApplyButton({ source }: { source: CtaSource }) {
  const ref = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (ref.current) ref.current.dataset.ctaReady = source;
  }, [source]);

  const onClick = () => {
    track(EVENTS.ctaClick, { cta_source: source });
    openApplication(source);
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <button ref={ref} type="button" onClick={onClick} className="btn-primary">
        Apply to work with us
        <span aria-hidden="true" className="ml-2 inline-block transition-transform duration-200 group-hover:translate-x-0.5">
          →
        </span>
      </button>
      <p className="text-sm text-faint">Free training first · every application is reviewed</p>
    </div>
  );
}
