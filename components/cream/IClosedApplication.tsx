"use client";

// The iClosed scheduler (application + booking in one) embedded in the Step 2
// card on /. iClosed's own widget.js turns any `.iclosed-widget[data-url]`
// node into an iframe, and watches the DOM for new ones.
//
// THE URL is NEXT_PUBLIC_ICLOSED_URL plus the 16 attribution params (empty
// ones omitted). It is built in the browser, once the card is near the
// viewport and the Meta `_fbp` cookie exists (useFormMount): the params are
// frozen into the iframe URL. iClosed stores them and returns them in its
// webhooks and on the /confirmed redirect. Until the URL exists the box shows
// a skeleton of the same height, so nothing shifts.
//
// cta_source is the first CTA clicked, else "direct". The widget usually
// mounts before any click, so when the first CTA is clicked and the visitor
// has NOT yet touched the widget, it is remounted (a new node, a new iframe)
// with the updated URL. Once the iframe has had focus it is left alone:
// remounting would throw away answers in progress. "Had focus" is the window
// losing focus to the iframe (window blur with the iframe as activeElement).
//
// NO browser Lead here: the widget tells the parent page nothing about a
// submission. The Lead comes from iClosed's webhook
// (app/api/webhooks/iclosed). iClosed's native Meta pixel stays OFF.

import { useEffect, useRef, useState } from "react";
import Script from "next/script";
import { APPLICATION_PARAM_KEYS, DEBUG, VENDORS } from "@/config/tracking";
import { applicationEventId, buildHiddenFields } from "@/lib/application-params";
import { onFirstCta } from "@/lib/cta-source";
import { useFormMount } from "./useFormMount";

const WIDGET_SRC = "https://app.iclosed.io/assets/widget.js";

/** The event URL with the 16 params. null when the env value is not a URL. */
function buildUrl(base: string): string | null {
  let url: URL;
  try {
    url = new URL(base);
  } catch {
    console.error("[iclosed] NEXT_PUBLIC_ICLOSED_URL is not a URL, so the scheduler is not mounted.");
    return null;
  }
  const params = buildHiddenFields("vsl", applicationEventId("vsl"));
  // Percent-encoded by hand: the widget decodes with decodeURIComponent, which
  // would leave URLSearchParams' "+" for a space as a literal plus.
  const query = APPLICATION_PARAM_KEYS.filter((k) => params[k] !== "")
    .map((k) => `${k}=${encodeURIComponent(params[k])}`)
    .join("&");
  const existing = url.search.replace(/^\?/, "");
  url.search = [existing, query].filter(Boolean).join("&");
  if (DEBUG) console.log("[iclosed] widget url built", params);
  return url.toString();
}

export default function IClosedApplication({ unsetNotice }: { unsetNotice: string }) {
  const box = useRef<HTMLDivElement>(null);
  const touched = useRef(false);
  const base = VENDORS.iclosedUrl;
  // `mount` counts remounts: a new key is a new DOM node, which widget.js picks up.
  const [widget, setWidget] = useState<{ url: string; mount: number } | null>(null);

  useFormMount(box, base !== "", () => {
    const url = buildUrl(base);
    if (url) setWidget({ url, mount: 0 });
  });

  useEffect(() => {
    if (!base) return;
    const onBlur = () => {
      const active = document.activeElement;
      if (active instanceof HTMLIFrameElement && box.current?.contains(active)) touched.current = true;
    };
    window.addEventListener("blur", onBlur);
    const off = onFirstCta(() => {
      if (touched.current) return;
      // Not mounted yet: the first build will already carry the source.
      setWidget((w) => {
        if (!w) return w;
        const url = buildUrl(base);
        return url ? { url, mount: w.mount + 1 } : w;
      });
    });
    return () => {
      window.removeEventListener("blur", onBlur);
      off();
    };
  }, [base]);

  if (!base) {
    return (
      <div className="d-form d-form--unset" data-application-form="unset">
        <p>{unsetNotice}</p>
      </div>
    );
  }

  return (
    <div ref={box} className="d-form d-form--iclosed" data-application-form="iclosed" data-mounts={widget ? widget.mount + 1 : 0}>
      {widget ? (
        <div key={widget.mount} className="iclosed-widget" data-url={widget.url} title="QuantFarming application" />
      ) : (
        <div className="d-form-skeleton" aria-hidden="true" />
      )}
      <Script src={WIDGET_SRC} strategy="afterInteractive" />
    </div>
  );
}
