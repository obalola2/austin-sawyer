// track() fires each event to Meta pixel + GA4 + dataLayer (+ TikTok when
// enabled) with a shared event_id. The Lead's event_id also travels through
// Typeform's hidden fields to the webhook, which fires the CAPI twin. Meta
// dedupes on (event_name, event_id). Never regenerate that id.

import { DEBUG, META_EVENT_NAME, META_STANDARD_EVENTS, VENDORS } from "@/config/tracking";
import { getAttribution } from "./attribution";

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    gtag?: (...args: unknown[]) => void;
    ttq?: { track: (name: string, params?: unknown, opts?: unknown) => void };
    dataLayer?: Record<string, unknown>[];
  }
}

export { DEBUG };

/**
 * GA4 standard twins. The Meta-named event is still sent to GA4 verbatim (so
 * reports match Events Manager and raph-lp / julia-lp); these aliases ALSO fire
 * so GA4's built-in reports (Views, Items) are populated. Same payload,
 * same event_id. Only the names below have a standard GA4 counterpart.
 */
const GA4_STANDARD_ALIAS: Record<string, string> = {
  PageView: "page_view",
  ViewContent: "view_item",
  Lead: "generate_lead",
};

export function eventId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `ev_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

/** `ga4Only`: GA4 + dataLayer, nothing to Meta or TikTok (confirmed_view). */
export type TrackOpts = { eventId?: string; ga4Only?: boolean };

export function track(
  name: string,
  params: Record<string, unknown> = {},
  opts: TrackOpts = {}
): string {
  const id = opts.eventId ?? eventId();
  if (typeof window === "undefined") return id;

  const attr = getAttribution();

  // Meta: the pixel reads _fbp/_fbc from cookies itself; lead_id rides along
  // so Events Manager rows can be joined to the CRM.
  // A lead_id passed in params wins (/confirmed reads it from the redirect).
  const metaPayload = { lead_id: attr.lead_id, ...params };

  // GA4 + dataLayer get the FULL attribution-merged payload so reports can be
  // split by campaign. fbclid_at is internal to fbc construction.
  const { fbclid_at: _fbclidAt, ...reportable } = attr;
  void _fbclidAt;
  const payload = { ...reportable, ...params, event_id: id };

  if (!opts.ga4Only && typeof window.fbq === "function") {
    // Meta may know the event under another name (cta_click → CtaClick).
    const metaName = META_EVENT_NAME[name] ?? name;
    const verb = META_STANDARD_EVENTS.has(metaName) ? "track" : "trackCustom";
    window.fbq(verb, metaName, metaPayload, { eventID: id });
  }

  if (typeof window.gtag === "function") {
    window.gtag("event", name, payload);
    const alias = GA4_STANDARD_ALIAS[name];
    if (alias) window.gtag("event", alias, payload);
  }

  // TikTok, scaffolded OFF. Only reached when lib/pixels.ts booted ttq.
  if (!opts.ga4Only && VENDORS.tiktok.enabled && window.ttq) {
    window.ttq.track(name, params, { event_id: id });
  }

  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ event: name, ...payload });

  if (DEBUG) {
     
    console.log(`[track] ${name}`, payload);
  }
  return id;
}

/**
 * Fire-once ledger at MODULE scope: React StrictMode double-invokes effects in
 * dev, and a component-scoped ledger would let a remount refire once-only
 * events.
 */
const fired = new Set<string>();

export function once(
  name: string,
  params: Record<string, unknown> = {},
  opts: TrackOpts = {}
): string | null {
  if (fired.has(name)) return null;
  fired.add(name);
  return track(name, params, opts);
}

export function hasFired(name: string): boolean {
  return fired.has(name);
}
