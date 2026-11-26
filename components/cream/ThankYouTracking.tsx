"use client";

// Everything /thank-you does in the browser. Same ORDER rule as
// ConfirmedTracking.tsx: iClosed's disqualified redirect can carry the
// applicant's name, email and phone in the query string, so the query is
// stripped from the URL (history.replaceState to the bare path) BEFORE any tag
// is loaded. Then PageView + ViewContent (content_name "thank_you"), each to
// Meta and GA4. No Lead (the iClosed webhook sends it, server side) and no
// Schedule (nothing was booked).

import { useEffect } from "react";
import "@/lib/attribution";
import { EVENTS } from "@/config/tracking";
import { initPixels } from "@/lib/pixels";
import { once } from "@/lib/track";

export default function ThankYouTracking() {
  useEffect(() => {
    if (window.location.search) {
      window.history.replaceState(window.history.state, "", window.location.pathname);
    }
    initPixels();
    once(EVENTS.pageView);
    once(EVENTS.viewContent, { content_name: "thank_you", content_type: "page" });
  }, []);
  return null;
}
