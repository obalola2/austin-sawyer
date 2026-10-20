// Typeform POPUP with hidden-field attribution.
//
// All hidden fields in config/tracking.ts HIDDEN_FIELDS must exist on the form
// with EXACTLY those names (Typeform silently drops unrecognised ones).
//
// THE EVENT ID IS MINTED ONCE PER PAGE LOAD. It goes into the `event_id`
// hidden field (→ webhook → CAPI Lead) AND into the browser Lead fired on
// /thank-you. Meta merges browser + server only when event_name AND event_id
// match, so the popup is built once and reopened — never rebuilt with a new id.

import { createPopup } from "@typeform/embed";
import "@typeform/embed/build/css/popup.css";
import {
  DEBUG,
  EVENTS,
  HIDDEN_FIELDS,
  THANK_YOU_PATH,
  VENDORS,
  type CtaSource,
  type HiddenField,
} from "@/config/tracking";
import { getAttribution } from "./attribution";
import { stashPendingLead } from "./handoff";
import { eventId, once } from "./track";

type Popup = ReturnType<typeof createPopup>;

let popupInstance: Popup | null = null;
let applicationEventId: string | null = null;

export function buildHiddenFields(ctaSource: CtaSource, evId: string): Record<HiddenField, string> {
  const attr = getAttribution();
  const hidden: Record<HiddenField, string> = {
    lead_id: attr.lead_id,
    event_id: evId,
    cta_source: ctaSource,
    utm_source: attr.utm_source,
    utm_medium: attr.utm_medium,
    utm_campaign: attr.utm_campaign,
    utm_content: attr.utm_content,
    utm_term: attr.utm_term,
    fbclid: attr.fbclid,
    gclid: attr.gclid,
    ttclid: attr.ttclid,
    fbc: attr.fbc,
    fbp: attr.fbp,
    landing_path: attr.landing_path,
    referrer: attr.referrer,
  };
  // Compile-time: the record above must cover every declared field.
  for (const k of HIDDEN_FIELDS) if (!(k in hidden)) hidden[k] = "";
  return hidden;
}

/** Open the application form. Called ONLY from ApplyButton. */
export function openApplication(ctaSource: CtaSource): void {
  const formId = VENDORS.typeformId;
  if (!formId) {
    // console.ERROR: the visitor clicked and nothing opened. Not a warning.
     
    console.error(
      "[typeform] NEXT_PUBLIC_TYPEFORM_ID is unset — the CTA is inert. Set it and redeploy."
    );
    return;
  }

  if (popupInstance) {
    popupInstance.open();
    return;
  }

  applicationEventId = eventId();
  const hidden = buildHiddenFields(ctaSource, applicationEventId);

  if (DEBUG) {
     
    console.log("[typeform] opening popup", { event_id: applicationEventId, hidden });
  }

  try {
    popupInstance = createPopup(formId, {
      hidden,
      medium: "sawyer-vsl",
      onReady: () => {
        once(EVENTS.applicationStart, { cta_source: ctaSource });
      },
      onSubmit: ({ responseId }) => {
        // Hand the shared id to /thank-you, where Lead + CompleteRegistration
        // fire. The redirect cannot cancel a beacon that has not been sent yet.
        stashPendingLead({
          eventId: applicationEventId!,
          leadId: hidden.lead_id,
          ctaSource,
          responseId: responseId ?? "",
          at: Date.now(),
        });
        window.location.assign(THANK_YOU_PATH);
      },
    });
  } catch (err) {
    popupInstance = null;
     
    console.error("[typeform] createPopup failed", err);
    return;
  }

  popupInstance.open();
}
