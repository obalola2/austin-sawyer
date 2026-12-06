"use client";

// The iClosed scheduler (application + booking in one) embedded in the Step 2
// card on /. iClosed's own widget.js turns any `.iclosed-widget[data-url]`
// node into an iframe, and watches the DOM for new ones.
//
// THE URL is NEXT_PUBLIC_ICLOSED_URL plus the 16 attribution params (empty
// ones omitted). It is built in the browser right after hydration
// (useFormMount): the params are frozen into the iframe URL. iClosed stores
// them and returns them in its webhooks and on the /confirmed redirect. Until
// iClosed's app has rendered inside the iframe the box shows a skeleton with a
// loading line, so the wait reads as loading, not as a blank card.
//
// cta_source is whatever the first CTA click was BEFORE the widget mounted,
// else "direct". The widget is never remounted afterwards: a remount is a
// fresh iframe and a second full load of iClosed's app, which on a phone is
// exactly the moment the visitor arrives at the form. The per-click
// `cta_click` events still carry the source to GA4 and Meta.
//
// NO browser Lead here: the widget tells the parent page nothing about a
// submission. The Lead comes from iClosed's webhook
// (app/api/webhooks/iclosed). iClosed's native Meta pixel stays OFF.

import { useEffect, useRef, useState } from "react";
import Script from "next/script";
import { APPLICATION_PARAM_KEYS, DEBUG, VENDORS } from "@/config/tracking";
import { applicationEventId, buildHiddenFields } from "@/lib/application-params";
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

export default function IClosedApplication({ unsetNotice, loadingNotice }: { unsetNotice: string; loadingNotice: string }) {
  const box = useRef<HTMLDivElement>(null);
  const base = VENDORS.iclosedUrl;
  const [url, setUrl] = useState<string | null>(null);
  // iClosed's widget.js swaps the node for an iframe; `loaded` flips on that
  // iframe's load event, which is when the skeleton under it can go.
  const [loaded, setLoaded] = useState(false);

  useFormMount(box, base !== "", () => {
    const u = buildUrl(base);
    if (u) setUrl(u);
  });

  useEffect(() => {
    const el = box.current;
    if (!el || !url) return;
    let iframe: HTMLIFrameElement | null = null;
    const onLoad = () => setLoaded(true);
    const attach = () => {
      const f = el.querySelector("iframe");
      if (!f || f === iframe) return;
      iframe = f;
      f.addEventListener("load", onLoad, { once: true });
    };
    attach();
    const mo = new MutationObserver(attach);
    mo.observe(el, { childList: true, subtree: true });
    // Belt and braces: never leave the loading line up for more than 15s.
    const t = window.setTimeout(onLoad, 15000);
    return () => {
      mo.disconnect();
      window.clearTimeout(t);
      iframe?.removeEventListener("load", onLoad);
    };
  }, [url]);

  if (!base) {
    return (
      <div className="d-form d-form--unset" data-application-form="unset">
        <p>{unsetNotice}</p>
      </div>
    );
  }

  return (
    <div
      ref={box}
      className="d-form d-form--iclosed"
      data-application-form="iclosed"
      data-mounts={url ? 1 : 0}
      data-loaded={loaded ? "true" : "false"}
    >
      {url ? <div className="iclosed-widget" data-url={url} title="QuantFarming application" /> : null}
      {!loaded ? (
        <div className="d-form-skeleton" aria-live="polite">
          <span className="d-form-skeleton-bar" />
          <span className="d-form-skeleton-bar d-form-skeleton-bar--short" />
          <span className="d-form-skeleton-bar d-form-skeleton-bar--button" />
          <p>{loadingNotice}</p>
        </div>
      ) : null}
      <Script src={WIDGET_SRC} strategy="afterInteractive" />
    </div>
  );
}
