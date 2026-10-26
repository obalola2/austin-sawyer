"use client";

// The ONLY element that opens the application form.
// Stamps data-cta-ready after hydration as proof the client code ran, since a
// dead CTA renders identically to a live one.

import { useEffect, useRef } from "react";
import { APPLICATION_FORMS, EVENTS, type ApplicationForm } from "@/config/tracking";
import { track } from "@/lib/track";
import { openApplication } from "@/lib/typeform";

export default function ApplyButton({ form }: { form: ApplicationForm }) {
  const ref = useRef<HTMLButtonElement>(null);
  const source = APPLICATION_FORMS[form].ctaSource;

  useEffect(() => {
    if (ref.current) ref.current.dataset.ctaReady = source;
  }, [source]);

  const onClick = () => {
    track(EVENTS.ctaClick, { cta_source: source });
    openApplication(form);
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <button ref={ref} type="button" onClick={onClick} className="btn-primary">
        Apply now
      </button>
      <p className="text-sm text-faint">Takes about 2 minutes. Every application gets reviewed.</p>
    </div>
  );
}
