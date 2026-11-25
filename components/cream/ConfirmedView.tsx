"use client";

// /confirmed only: fires `confirmed_view` once, to GA4 and the dataLayer (not
// Meta), with the lead_id from the URL when there is one. The Lead is NOT
// fired here: it already went out when the application was submitted.
// PageView and ViewContent come from <Analytics content="confirmed" />.

import { useEffect } from "react";
import { EVENTS } from "@/config/tracking";
import { once } from "@/lib/track";

export default function ConfirmedView() {
  useEffect(() => {
    const leadId = new URLSearchParams(window.location.search).get("lead_id");
    // track() adds the stored lead_id itself; the URL's wins when present.
    once(EVENTS.confirmedView, leadId ? { lead_id: leadId } : {}, { ga4Only: true });
  }, []);
  return null;
}
