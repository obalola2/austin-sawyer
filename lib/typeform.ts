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
// After the Lead is dispatched, onSubmit closes the popup and sends the top
// window to THANK_YOU_PATH. That redirect is UX ONLY: /thank-you mounts no
// analytics and fires nothing, and no tracking depends on reaching it. Do NOT
// use Typeform's "redirect on completion" setting; the redirect lives here so
// the Lead is guaranteed to go first.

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

/**
 * Where a submitted application lands, and how long we wait before sending it
 * there. Same numbers as raph-lp / julia-lp.
 *
 * `fbq('track', 'Lead', …)` dispatches a beacon and returns immediately;
 * navigating in the same tick can cancel that request before it leaves the
 * browser, leaving only the server twin from the webhook. ~800ms is long enough
 * for the pixel and GA4 requests to be on the wire, short enough that the
 * visitor reads it as the form closing into a confirmation.
 *
 * ORDER IS NON-NEGOTIABLE: once(Lead) first, close + navigate second. Never
 * shorten the delay to zero, and never move the redirect into onClose: a
 * closed popup is not a submission.
 */
const THANK_YOU_PATH = "/thank-you";
const CONFIRMATION_DELAY_MS = 800;

function goToConfirmation(): void {
  if (typeof window === "undefined") return;
  window.setTimeout(() => {
    popupInstance?.close();
    // Full navigation on purpose (same as raph-lp): it tears the Typeform
    // overlay down with the page, and this module has no router instance.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(THANK_YOU_PATH);
  }, CONFIRMATION_DELAY_MS);
}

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
        // the webhook will send to CAPI. Immediate, client-side. The redirect
        // below is deferred so nothing can cancel the beacon.
        once(
          EVENTS.lead,
          { cta_source: ctaSource, response_id: responseId ?? "" },
          { eventId: applicationEventId! }
        );
        googleAdsLeadConversion(applicationEventId!); // no-op while Google Ads is OFF
        if (DEBUG) {
           
          console.log("[typeform] Lead fired with hidden-field event_id", applicationEventId);
        }
        // Only after the Lead has been dispatched. See CONFIRMATION_DELAY_MS.
        goToConfirmation();
      },
    });
  } catch (err) {
    popupInstance = null;
     
    console.error("[typeform] createPopup failed", err);
    return;
  }

  popupInstance.open();
}
