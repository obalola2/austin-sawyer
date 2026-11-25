// The 16 attribution params every application carries, and the one event_id
// an inline embed uses per page load. Shared by both providers: Typeform gets
// them as hidden fields (lib/typeform.ts), iClosed as query params on the
// widget URL (components/cream/IClosedApplication.tsx). Kept apart from
// lib/typeform.ts so the iClosed page does not bundle the Typeform embed.

import { APPLICATION_FORMS, HIDDEN_FIELDS, type ApplicationForm, type CtaSource, type HiddenField } from "@/config/tracking";
import { getAttribution } from "./attribution";
import { firstCta } from "./cta-source";
import { eventId } from "./track";

/**
 * One event_id per INLINE form per page load. Module scope, so a remount
 * (StrictMode, or the embed being rebuilt) reuses the id and never mints a
 * second one.
 */
const inlineEventIds: Partial<Record<ApplicationForm, string>> = {};

/** The one event_id an INLINE embed uses for this page load (minted on first call). */
export function applicationEventId(form: ApplicationForm): string {
  return (inlineEventIds[form] ??= eventId());
}

/** / reports the first CTA clicked (else the form's fallback); popups are forced. */
export function ctaSourceFor(form: ApplicationForm): CtaSource {
  const spec = APPLICATION_FORMS[form];
  return form === "vsl" ? firstCta() ?? spec.ctaSource : spec.ctaSource;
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
