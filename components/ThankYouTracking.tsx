"use client";

// /thank-you: PageView, then Lead + CompleteRegistration — ONLY when a
// submission handoff is waiting in sessionStorage (see lib/handoff.ts).
//
// Lead carries the event_id minted when the popup opened, the same id the
// webhook relays to CAPI, so Meta merges the browser and server halves.
// The handoff is consumed on read: a refresh or a direct visit fires PageView
// and nothing else.

import { useEffect } from "react";
import "@/lib/attribution";
import { EVENTS } from "@/config/tracking";
import { consumePendingLead } from "@/lib/handoff";
import { googleAdsLeadConversion, initPixels } from "@/lib/pixels";
import { once, track, DEBUG } from "@/lib/track";

export default function ThankYouTracking() {
  useEffect(() => {
    initPixels();
    once(EVENTS.pageView);

    const pending = consumePendingLead();
    if (!pending) {
      if (DEBUG) console.log("[thank-you] no pending submission — conversion events skipped");
      return;
    }

    const params = { cta_source: pending.ctaSource, response_id: pending.responseId };
    // Browser half of the deduplicated Lead — SAME id as the hidden field.
    track(EVENTS.lead, params, { eventId: pending.eventId });
    track(EVENTS.completeRegistration, params, { eventId: `${pending.eventId}-cr` });
    googleAdsLeadConversion(pending.eventId); // no-op while Google Ads is OFF
  }, []);

  return null;
}
