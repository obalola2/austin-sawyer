// Typeform POPUP with hidden-field attribution.
//
// All hidden fields in config/tracking.ts HIDDEN_FIELDS must exist on the form
// with EXACTLY those names (Typeform silently drops unrecognised ones).
//
// THE EVENT ID IS MINTED ONCE PER PAGE LOAD (per form). It goes into the
// `event_id` hidden field (→ webhook → CAPI Lead, the source of truth) AND
// into the browser Lead fired from onSubmit below. Meta merges browser +
// server only when event_name AND event_id match, so the popup is built once
// and reopened and never rebuilt with a new id.
//
// THREE FORMS, one module: APPLICATION_FORMS in config/tracking.ts names the
// Typeform id, the forced cta_source and (for /bio and /webinar) the forced
// landing_path. A page opens exactly one form. The webinar form also fires
// its custom submitEvent (WebinarRegistration) next to the Lead, same id.
//
// After the Lead is dispatched, onSubmit closes the popup and sends the top
// window to the form's thankYouPath (/thank-you for the VSL form,
// /bio/thank-you for the bio form, /webinar/thank-you for the webinar form).
// That redirect is UX ONLY: /thank-you fires nothing, the other two fire
// PageView only, and no tracking depends on reaching any of them. Do NOT use Typeform's
// "redirect on completion" setting; the redirect lives here so the Lead is
// guaranteed to go first.

import { createPopup } from "@typeform/embed";
import "@typeform/embed/build/css/popup.css";
import {
  APPLICATION_FORMS,
  DEBUG,
  EVENTS,
  HIDDEN_FIELDS,
  type ApplicationForm,
  type HiddenField,
} from "@/config/tracking";
import { getAttribution } from "./attribution";
import { googleAdsLeadConversion } from "./pixels";
import { eventId, once } from "./track";

type Popup = ReturnType<typeof createPopup>;

/**
 * How long we wait before sending a submitted application to its
 * confirmation page. Same number as raph-lp / julia-lp.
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
const CONFIRMATION_DELAY_MS = 800;

function goToConfirmation(popup: Popup, thankYouPath: string): void {
  if (typeof window === "undefined") return;
  window.setTimeout(() => {
    popup.close();
    // Full navigation on purpose (same as raph-lp): it tears the Typeform
    // overlay down with the page, and this module has no router instance.
    window.location.assign(thankYouPath);
  }, CONFIRMATION_DELAY_MS);
}

/** One popup + one event_id per form, built on first click and reused. */
const popups: Partial<Record<ApplicationForm, { popup: Popup; eventId: string }>> = {};

export function buildHiddenFields(form: ApplicationForm, evId: string): Record<HiddenField, string> {
  const spec = APPLICATION_FORMS[form];
  const attr = getAttribution();
  const hidden: Record<HiddenField, string> = {
    lead_id: attr.lead_id,
    event_id: evId,
    cta_source: spec.ctaSource,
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
    landing_path: spec.landingPath ?? attr.landing_path,
    referrer: attr.referrer,
  };
  // Compile-time: the record above must cover every declared field.
  for (const k of HIDDEN_FIELDS) if (!(k in hidden)) hidden[k] = "";
  return hidden;
}

/** Open the application form. Called ONLY from ApplyButton. */
export function openApplication(form: ApplicationForm): void {
  const spec = APPLICATION_FORMS[form];
  const formId = spec.typeformId;
  if (!formId) {
    // console.ERROR: the visitor clicked and nothing opened. Not a warning.
     
    console.error(`[typeform] ${spec.envKey} is unset, so the CTA is inert. Set it and redeploy.`);
    return;
  }

  const existing = popups[form];
  if (existing) {
    existing.popup.open();
    return;
  }

  const applicationEventId = eventId();
  const hidden = buildHiddenFields(form, applicationEventId);
  const ctaSource = spec.ctaSource;

  if (DEBUG) {
     
    console.log("[typeform] opening popup", { form, event_id: applicationEventId, hidden });
  }

  let popup: Popup;
  try {
    popup = createPopup(formId, {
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
          { eventId: applicationEventId }
        );
        // The form's own custom event (webinar: WebinarRegistration), SAME id.
        if (spec.submitEvent) {
          once(
            spec.submitEvent,
            { cta_source: ctaSource, response_id: responseId ?? "" },
            { eventId: applicationEventId }
          );
        }
        googleAdsLeadConversion(applicationEventId); // no-op while Google Ads is OFF
        if (DEBUG) {
           
          console.log("[typeform] Lead fired with hidden-field event_id", applicationEventId);
        }
        // Only after the Lead has been dispatched. See CONFIRMATION_DELAY_MS.
        goToConfirmation(popup, spec.thankYouPath);
      },
    });
  } catch (err) {
     
    console.error("[typeform] createPopup failed", err);
    return;
  }

  popups[form] = { popup, eventId: applicationEventId };
  popup.open();
}
