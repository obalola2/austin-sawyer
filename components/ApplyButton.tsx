"use client";

// The ONLY element that opens the application form.
// Stamps data-cta-ready after hydration as proof the client code ran, since a
// dead CTA renders identically to a live one.
//
// Variants: `primary` is the full-width VSL CTA with its microcopy (/), `pill`
// the solid hero pill and `outline` the hairline nav pill (/bio). `button`
// names WHICH control was clicked; it rides on cta_click as `cta_button` and
// nowhere else. cta_source and the hidden fields come from the form, never
// from the button.

import { useEffect, useRef } from "react";
import { APPLICATION_FORMS, EVENTS, type ApplicationForm, type CtaButton } from "@/config/tracking";
import { track } from "@/lib/track";
import { openApplication } from "@/lib/typeform";

type Variant = "primary" | "pill" | "outline";

const CLASS: Record<Variant, string> = {
  primary: "btn-primary",
  pill: "btn-pill",
  outline: "btn-pill btn-pill--outline",
};

export default function ApplyButton({
  form,
  variant = "primary",
  button,
  children = "Apply now",
}: {
  form: ApplicationForm;
  variant?: Variant;
  button?: CtaButton;
  children?: React.ReactNode;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const source = APPLICATION_FORMS[form].ctaSource;

  useEffect(() => {
    if (ref.current) ref.current.dataset.ctaReady = source;
  }, [source]);

  const onClick = () => {
    track(EVENTS.ctaClick, button ? { cta_source: source, cta_button: button } : { cta_source: source });
    openApplication(form);
  };

  const el = (
    <button ref={ref} type="button" onClick={onClick} className={CLASS[variant]}>
      {children}
    </button>
  );

  if (variant !== "primary") return el;

  return (
    <div className="flex flex-col items-center gap-3">
      {el}
      <p className="text-sm text-faint">Takes about 2 minutes. Every application gets reviewed.</p>
    </div>
  );
}
