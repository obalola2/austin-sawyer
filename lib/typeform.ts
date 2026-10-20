// Typeform POPUP with hidden-field attribution.
//
// All hidden fields in config/tracking.ts HIDDEN_FIELDS must exist on the form
// with EXACTLY those names (Typeform silently drops unrecognised ones).
//
// THE EVENT ID IS MINTED ONCE PER PAGE LOAD. It goes into the `event_id`
// hidden field (→ webhook → CAPI Lead, the source of truth) AND into the
// browser Lead fired from onSubmit below. Meta merges browser + server only
// when event_name AND event_id match, so the popup is built once and reopened
// and never rebuilt with a new id.
//
// There is NO redirect. Typeform's native ending screen carries the
// "Application received" message; the visitor closes the popup themselves.

import { createPopup } from "@typeform/embed";
import "@typeform/embed/build/css/popup.css";
import {
  DEBUG,
  EVENTS,
  HIDDEN_FIELDS,
  VENDORS,
  type CtaSource,
  type HiddenField,
} from "@/config/tracking";
import { getAttribution } from "./attribution";
import { googleAdsLeadConversion } from "./pixels";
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
    campaign_id: attr.campaign_id,
    adset_id: attr.adset_id,
    ad_id: attr.ad_id,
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
      "[typeform] NEXT_PUBLIC_TYPEFORM_ID is unset, so the CTA is inert. Set it and redeploy."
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
        // Browser half of the deduplicated Lead, SAME id as the hidden field
        // the webhook will send to CAPI. Immediate, client-side, no navigation
        // follows, so nothing can cancel the beacon.
        once(
          EVENTS.lead,
          { cta_source: ctaSource, response_id: responseId ?? "" },
          { eventId: applicationEventId! }
        );
        googleAdsLeadConversion(applicationEventId!); // no-op while Google Ads is OFF
        if (DEBUG) {
           
          console.log("[typeform] Lead fired with hidden-field event_id", applicationEventId);
        }
      },
    });
  } catch (err) {
    popupInstance = null;
     
    console.error("[typeform] createPopup failed", err);
    return;
  }

  popupInstance.open();
}
