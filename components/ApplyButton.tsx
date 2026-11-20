"use client";

// The ONLY element that opens the application form.
// Stamps data-cta-ready after hydration as proof the client code ran, since a
// dead CTA renders identically to a live one.
//
// Variants: `primary` is the full-width VSL CTA with its microcopy (/), `pill`
// the solid hero pill and `outline` the hairline nav pill (/bio, /webinar).
// `button` names WHICH control was clicked; it rides on cta_click as
// `cta_button` and nowhere else. cta_source and the hidden fields come from
// the form, never from the button.
//
// `unsetNotice`: when the form's Typeform id env is unset, a click shows this
// text in a small toast instead of doing nothing visible (/webinar before
// registration opens). cta_click still fires; no popup is built.

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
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
  unsetNotice,
  children = "Apply now",
}: {
  form: ApplicationForm;
  variant?: Variant;
  button?: CtaButton;
  unsetNotice?: string;
  children?: React.ReactNode;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const source = APPLICATION_FORMS[form].ctaSource;
  const configured = APPLICATION_FORMS[form].typeformId !== "";
  // A counter, so a second click restarts the toast's timer.
  const [notice, setNotice] = useState(0);

  useEffect(() => {
    if (ref.current) ref.current.dataset.ctaReady = source;
  }, [source]);

  const onClick = () => {
    track(EVENTS.ctaClick, button ? { cta_source: source, cta_button: button } : { cta_source: source });
    openApplication(form); // logs the unset env key and returns when not configured
    if (!configured && unsetNotice) setNotice((n) => n + 1);
  };

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(0), 3200);
    return () => window.clearTimeout(t);
  }, [notice]);

  const el = (
    <>
      <button ref={ref} type="button" onClick={onClick} className={CLASS[variant]}>
        {children}
      </button>
      {notice && unsetNotice
        ? // Portalled to <body>: the sticky nav's backdrop-filter would otherwise
          // become the containing block of this fixed element.
          createPortal(
            <span role="status" className="toast">
              {unsetNotice}
            </span>,
            document.body
          )
        : null}
    </>
  );

  if (variant !== "primary") return el;

  return (
    <div className="flex flex-col items-center gap-3">
      {el}
      <p className="text-sm text-faint">Takes about 2 minutes. Every application gets reviewed.</p>
    </div>
  );
}
