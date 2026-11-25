"use client";

// STUB, behind APPLICATION_PROVIDER = "iclosed" (config/tracking.ts). The
// iClosed scheduler embedded inline in the Step 2 card, with the same 16
// attribution keys the Typeform gets as hidden fields appended to its URL as
// query params (iClosed stores custom params and returns them in webhooks).
//
// WHICH PATH FIRES THE LEAD: the webhook (app/api/webhooks/iclosed), on
// "Contact created". The listener below also fires the browser Lead, with the
// SAME event_id, if the embed posts a message that reads as a completed form,
// so Meta would merge the two. That message contract has NOT been verified
// against a live iClosed embed: until it is, treat the webhook as the only
// path. With NEXT_PUBLIC_TRACK_DEBUG=true every message from the iClosed
// origin is logged, which is how to verify it.

import { useRef } from "react";
import { DEBUG, EVENTS, VENDORS } from "@/config/tracking";
import { applicationEventId, buildHiddenFields } from "@/lib/typeform";
import { once } from "@/lib/track";
import { useFormMount } from "./useFormMount";

/** Unverified guess at a "form completed" message. See the header. */
function readsAsCompleted(data: unknown): boolean {
  const name =
    typeof data === "string"
      ? data
      : data && typeof data === "object"
        ? String(
            (data as Record<string, unknown>).event ??
              (data as Record<string, unknown>).type ??
              (data as Record<string, unknown>).name ??
              ""
          )
        : "";
  return /form[\s._-]?(completed|submitted)/i.test(name);
}

export default function IClosedApplication({ unsetNotice }: { unsetNotice: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const url = VENDORS.iclosedUrl;

  useFormMount(ref, url !== "", (el) => {
    let src: URL;
    try {
      src = new URL(url);
    } catch {
      console.error("[iclosed] NEXT_PUBLIC_ICLOSED_URL is not a URL, so the scheduler is not mounted.");
      return;
    }
    const eventId = applicationEventId("vsl");
    const hidden = buildHiddenFields("vsl", eventId);
    for (const [k, v] of Object.entries(hidden)) if (v) src.searchParams.set(k, v);

    const frame = document.createElement("iframe");
    frame.src = src.toString();
    frame.title = "Application";
    frame.loading = "lazy";
    el.replaceChildren(frame);
    el.dataset.formReady = "iclosed";

    const onMessage = (e: MessageEvent) => {
      if (e.origin !== src.origin) return;
      if (DEBUG) console.log("[iclosed] message", e.data);
      if (readsAsCompleted(e.data)) {
        once(EVENTS.lead, { cta_source: hidden.cta_source }, { eventId });
      }
    };
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("message", onMessage);
      el.replaceChildren();
    };
  });

  if (!url) {
    return (
      <div className="d-form d-form--unset" data-application-form="unset">
        <p>{unsetNotice}</p>
      </div>
    );
  }

  return <div ref={ref} className="d-form d-form--frame" data-application-form="iclosed" />;
}
