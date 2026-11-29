"use client";

// Everything /confirmed does in the browser, in one place because the ORDER
// matters.
//
// iClosed redirects here after a booking with its own query string: the
// params our widget URL carried (lead_id, event_id, fbc, fbp, UTMs) AND the
// invitee's name, email and phone. So, before any tag is loaded:
//   1. read lead_id, event_id, fbc, fbp from the query
//   2. history.replaceState to the bare path, so no pixel, GA4 hit or later
//      referrer ever carries the personal data
//   3. restore _fbc / _fbp from the query if this browser has no such cookie
//      (a booking finished in another browser or app)
// and only then: PageView, ViewContent, the browser Schedule with event_id
// `<lead_id>-Schedule` (the id the iClosed webhook and the Close relay use,
// so Meta counts one), and GA4 `confirmed_view`. No Lead here.
//
// It prints nothing, except with NEXT_PUBLIC_ICLOSED_CONFIRMATION_EMBED=true
// and a booking in the query: then iClosed's call-details widget is rendered
// where this component sits (under the three steps of section 01). The widget
// reads the booking from the query, which step 2 has removed from the page
// URL, so the original query is handed to it on its own data-url instead.

import { useEffect, useState } from "react";
import "@/lib/attribution";
import Script from "next/script";
import { CLOSE_SCHEDULE_CONTENT_NAME, EVENTS, VENDORS } from "@/config/tracking";
import { initPixels } from "@/lib/pixels";
import { once } from "@/lib/track";

const WIDGET_SRC = "https://app.iclosed.io/assets/widget.js";
const EMBED_URL = "https://app.iclosed.io/embed";
const META_COOKIE = /^fb\.\d\.\d+\.[\w.-]+$/;

function restoreCookie(name: "_fbc" | "_fbp", value: string | null): void {
  if (!value || !META_COOKIE.test(value) || document.cookie.includes(`${name}=`)) return;
  const expires = new Date(Date.now() + 90 * 864e5).toUTCString();
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${name}=${value}; expires=${expires}; path=/; SameSite=Lax${secure}`;
}

export default function ConfirmedTracking({ embedTitle }: { embedTitle: string }) {
  const [embedUrl, setEmbedUrl] = useState<string | null>(null);

  useEffect(() => {
    const search = window.location.search;
    const q = new URLSearchParams(search);
    const leadId = q.get("lead_id");
    const eventId = q.get("event_id");

    if (search) window.history.replaceState(window.history.state, "", window.location.pathname);
    restoreCookie("_fbc", q.get("fbc") ?? q.get("_fbc"));
    restoreCookie("_fbp", q.get("fbp") ?? q.get("_fbp"));

    initPixels();
    once(EVENTS.pageView);
    once(EVENTS.viewContent, { content_name: "confirmed", content_type: "page" });
    if (leadId) {
      once(
        EVENTS.schedule,
        { content_name: CLOSE_SCHEDULE_CONTENT_NAME, lead_id: leadId },
        { eventId: `${leadId}-${EVENTS.schedule}` }
      );
    }
    once(
      EVENTS.confirmedView,
      { ...(leadId ? { lead_id: leadId } : {}), ...(eventId ? { application_event_id: eventId } : {}) },
      { ga4Only: true }
    );

    // The widget only has something to show when iClosed sent a booking.
    if (VENDORS.iclosedConfirmationEmbed && q.has("invitee_uuid")) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the query string only exists in the browser
      setEmbedUrl(`${EMBED_URL}${search}`);
    }
  }, []);

  if (!embedUrl) return null;

  return (
    <>
      <div className="call-details-widget d-call-details" data-url={embedUrl} title={embedTitle} />
      <Script src={WIDGET_SRC} strategy="afterInteractive" />
    </>
  );
}
