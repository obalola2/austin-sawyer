// Typeform INLINE widget (/) and POPUP (/bio, /webinar), both with
// hidden-field attribution.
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
// Typeform id, the cta_source and (for /bio and /webinar) the forced
// landing_path. A page uses exactly one form. The webinar form also fires
// its custom submitEvent (WebinarRegistration) next to the Lead, same id.
//
// / embeds its form inline in the Step 2 card (mountInlineApplication): same
// hidden fields, same one-id-per-page-load rule. Three differences from the
// popups:
//   · application_start fires on Typeform's "submission start" (first
//     interaction) instead of onReady: an inline form is ready on page load,
//     and that would make application_start equal PageView.
//   · onSubmit fires the Lead and does NOT navigate. The ending screen stays
//     in the card: the disqualified ending is read in place, and the
//     qualified ending's button calls onEndingButtonClick, which hands the
//     ending `ref` to the caller (components/cream/TypeformApplication.tsx →
//     /confirmed?lead_id=…).
//   · cta_source is the last CTA clicked on the page, not a forced constant
//     (lib/cta-source.ts).
//
// POPUPS: after the Lead is dispatched, onSubmit closes the popup and sends
// the top window to the form's thankYouPath (/bio/thank-you for the bio form,
// /webinar/thank-you for the webinar form). That redirect is UX ONLY: both
// fire PageView only, and no tracking depends on reaching either. Do NOT use
// Typeform's "redirect on completion" setting on ANY form: on the popups the
// redirect lives here so the Lead is guaranteed to go first, and on / it
// would replace the ending screens the qualified / disqualified split runs on.

import { createPopup, createWidget } from "@typeform/embed";
import "@typeform/embed/build/css/popup.css";
import "@typeform/embed/build/css/widget.css";
import {
  APPLICATION_FORMS,
  DEBUG,
  EVENTS,
  HIDDEN_FIELDS,
  type ApplicationForm,
  type CtaSource,
  type HiddenField,
} from "@/config/tracking";
import { getAttribution } from "./attribution";
import { lastCta } from "./cta-source";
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

function goToConfirmation(close: (() => void) | null, thankYouPath: string): void {
  if (typeof window === "undefined") return;
  window.setTimeout(() => {
    close?.();
    // Full navigation on purpose (same as raph-lp): it tears the Typeform
    // overlay down with the page, and this module has no router instance.
    window.location.assign(thankYouPath);
  }, CONFIRMATION_DELAY_MS);
}

/** One popup + one event_id per form, built on first click and reused. */
const popups: Partial<Record<ApplicationForm, { popup: Popup; eventId: string }>> = {};
/**
 * One event_id per INLINE form per page load. Module scope, so a remount
 * (StrictMode, or the widget being rebuilt) reuses the id and never mints a
 * second one.
 */
const inlineEventIds: Partial<Record<ApplicationForm, string>> = {};

/** / reports the last CTA clicked (else the form's fallback); popups are forced. */
function ctaSourceFor(form: ApplicationForm): CtaSource {
  const spec = APPLICATION_FORMS[form];
  return form === "vsl" ? lastCta() ?? spec.ctaSource : spec.ctaSource;
}

/** The one event_id an INLINE embed uses for this page load (minted on first call). */
export function applicationEventId(form: ApplicationForm): string {
  return (inlineEventIds[form] ??= eventId());
}

export function buildHiddenFields(form: ApplicationForm, evId: string): Record<HiddenField, string> {
  const spec = APPLICATION_FORMS[form];
  const attr = getAttribution();
  const hidden: Record<HiddenField, string> = {
    lead_id: attr.lead_id,
    event_id: evId,
    cta_source: ctaSourceFor(form),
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

/**
 * The submit path shared by the popup and the inline widget. Browser half of
 * the deduplicated Lead, SAME id as the hidden field the webhook will send to
 * CAPI. Immediate, client-side; the redirect is deferred so nothing can
 * cancel the beacon.
 */
function onSubmitted(
  form: ApplicationForm,
  applicationEventId: string,
  responseId: string | undefined,
  /** Popup: closes it and navigates to thankYouPath. `false` (inline): stay put. */
  close: (() => void) | false
): void {
  const spec = APPLICATION_FORMS[form];
  const ctaSource = ctaSourceFor(form);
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
  if (close) goToConfirmation(close, spec.thankYouPath);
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
        onSubmitted(form, applicationEventId, responseId, () => popup.close());
      },
    });
  } catch (err) {
    console.error("[typeform] createPopup failed", err);
    return;
  }

  popups[form] = { popup, eventId: applicationEventId };
  popup.open();
}

/**
 * Mount the application form INLINE into `container` (Step 2 on /). Called
 * ONLY from components/cream/TypeformApplication.tsx, which waits for the
 * Meta `_fbp` cookie first: the hidden fields are frozen into the iframe URL
 * here, and a first-time visitor has no `_fbp` until the pixel script has run.
 *
 * `onEndingButton` receives the `ref` of the ending whose button was clicked
 * (undefined when Typeform sends none). The submit itself never navigates.
 * Returns the unmount.
 */
export function mountInlineApplication(
  form: ApplicationForm,
  container: HTMLElement,
  onEndingButton: (endingRef: string | undefined) => void
): () => void {
  const spec = APPLICATION_FORMS[form];
  const formId = spec.typeformId;
  if (!formId) {
    console.error(`[typeform] ${spec.envKey} is unset, so the inline form is not mounted. Set it and redeploy.`);
    return () => {};
  }

  const evId = applicationEventId(form);
  const hidden = buildHiddenFields(form, evId);

  if (DEBUG) {
    console.log("[typeform] mounting inline form", { form, event_id: evId, hidden });
  }

  try {
    const widget = createWidget(formId, {
      container,
      hidden,
      medium: "sawyer-vsl",
      // Stay in the card on phones (the default takes over the whole screen).
      inlineOnMobile: true,
      // Never pull the page down to the form on load.
      autoFocus: false,
      // Sit inside the card: no Typeform chrome, the card shows through.
      hideHeaders: true,
      hideFooter: true,
      opacity: 0,
      onStarted: () => {
        once(EVENTS.applicationStart, { cta_source: ctaSourceFor(form) });
      },
      onSubmit: ({ responseId }) => {
        onSubmitted(form, evId, responseId, false);
      },
      onEndingButtonClick: ({ ref }) => {
        if (DEBUG) console.log("[typeform] ending button clicked", { ref });
        onEndingButton(ref);
      },
    });
    return () => widget.unmount();
  } catch (err) {
    console.error("[typeform] createWidget failed", err);
    return () => {};
  }
}
