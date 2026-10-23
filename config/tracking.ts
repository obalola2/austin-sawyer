/**
 * TRACKING CONFIG, the single source of truth.
 *
 * Every event name, every Typeform hidden-field name, every vendor id and
 * every threshold resolves through this file. Nothing else reads process.env
 * for a tracking value, with one deliberate exception: the server-only CAPI
 * token in lib/meta-capi.ts (that module throws if it reaches the browser).
 *
 * The env reads are written out longhand on purpose. Next inlines
 * `process.env.NEXT_PUBLIC_*` by matching the literal expression text; a
 * computed lookup inlines as `undefined` in the client bundle. Do not loop.
 *
 * Every id falls back to the EMPTY STRING, never a placeholder. Empty means
 * "not configured" and every consumer guards on it.
 */

export const BRAND = "QuantFarming";
export const LEGAL_ENTITY = "Algo Trades LLC";
export const SUPPORT_EMAIL = "support@quantfarmingteam.io";

/* ── vendor ids (public) ─────────────────────────────────────────────────── */

export const VENDORS = {
  metaPixelId: process.env.NEXT_PUBLIC_META_PIXEL_ID ?? "",
  ga4Id: process.env.NEXT_PUBLIC_GA4_ID ?? "",
  typeformId: process.env.NEXT_PUBLIC_TYPEFORM_ID ?? "",
  vidalyticsEmbedId: process.env.NEXT_PUBLIC_VIDALYTICS_ID ?? "",
  vidalyticsAccountId: process.env.NEXT_PUBLIC_VIDALYTICS_ACCOUNT_ID ?? "",
  /** Scaffolded, OFF. Flip `enabled` AND set the id to go live. */
  tiktok: {
    enabled: false,
    pixelId: process.env.NEXT_PUBLIC_TIKTOK_PIXEL_ID ?? "",
  },
  /** Scaffolded, OFF. Google Ads conversion tag (AW-…) + the Lead label. */
  googleAds: {
    enabled: false,
    id: process.env.NEXT_PUBLIC_GOOGLE_ADS_ID ?? "",
    leadLabel: process.env.NEXT_PUBLIC_GOOGLE_ADS_LEAD_LABEL ?? "",
  },
} as const;

export const DEBUG = process.env.NEXT_PUBLIC_TRACK_DEBUG === "true";

/* ── event names ─────────────────────────────────────────────────────────── */

/**
 * Meta STANDARD events go out with fbq('track'); everything else is
 * fbq('trackCustom'). GA4 receives every name verbatim.
 */
export const EVENTS = {
  pageView: "PageView",
  viewContent: "ViewContent",
  vslPlay: "vsl_play",
  vslWatch: (pct: 25 | 50 | 75 | 100) => `vsl_watch_${pct}` as const,
  ctaClick: "cta_click",
  applicationStart: "application_start",
  lead: "Lead",
} as const;

export const META_STANDARD_EVENTS: ReadonlySet<string> = new Set([
  "PageView",
  "ViewContent",
  "Lead",
  "CompleteRegistration",
  "Schedule",
  "Purchase",
]);

/** Watch marks, in order. 100 fires at ≥95% or on `ended`. */
export const WATCH_MARKS = [25, 50, 75, 100] as const;
export const WATCH_COMPLETE_RATIO = 0.95;

/* ── Typeform hidden fields ──────────────────────────────────────────────── */

/**
 * Create ALL of these on the Typeform with EXACTLY these names. Typeform
 * silently drops unrecognised hidden fields. The webhook reads them back.
 */
export const HIDDEN_FIELDS = [
  "lead_id",
  "event_id",
  "cta_source",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "fbclid",
  "campaign_id",
  "adset_id",
  "ad_id",
  "fbc",
  "fbp",
  "landing_path",
  "referrer",
] as const;

export type HiddenField = (typeof HIDDEN_FIELDS)[number];

/** Closed union: a typo here would open an unwatched bucket in reporting. */
export type CtaSource = "hero";

/* ── Close CRM ───────────────────────────────────────────────────────────── */

/**
 * Close lead custom fields, by id (Quant Farming Team org). READ by the
 * Close → CAPI relay: attribution is passed through on downstream events and
 * `funnel` gates which leads are relayed at all. Nothing here writes to Close;
 * Typeform → Close is owned by Make. A renamed field keeps its id.
 */
export const CLOSE_FIELDS = {
  source: "cf_T9yEhFpjy5emHa9gF9jvHJzFw5Z84nE5sfLqEywnECo", // Source       (utm_source)
  medium: "cf_qkrvobNidbAZR4yZFccyBaaT9iwyYdOKet5WDggMblE", // Medium       (utm_medium)
  campaign: "cf_PFtCkuX0vAZvXJiEHITnhAXpUZOubBgCWMsA6BHCRwW", // Campaign     (utm_campaign)
  adset: "cf_YNXkmpfdXnGY5Wjkd5YAnHinICJzOu7hqNmBLm6EQVp", // Ad Set       (utm_term)
  adName: "cf_WtzzcnDlt8wvbu3mleFTkpVZEBA0lc2Gftri4TRGpSL", // Ad Name      (utm_content)
  campaignId: "cf_Sj6GA4JQmyqbFZmo5LUYGp4VStMv5EoKA1SSZ05i5As", // Campaign ID
  adsetId: "cf_K2Vp2IEcoNdqeIphdjkpA0Wbruocr9jHIUAxENUd63C", // Adset ID
  adId: "cf_fpYIElGU3sFvZS0FHrQjvS1Itphk4ujcQmAnq6ijLsA", // Ad ID
  funnel: "cf_Ty6gjCnmBnHkfsdyKx1CXGNJUbpjPrh6WJmP6jtDKzN", // Funnel (choices: DMs | Typeform | YouTube)
} as const;

/**
 * Only leads whose Funnel is this value are relayed to Meta. Compared trimmed
 * and case-insensitively. Anything else skips with reason wrong_lead_type.
 */
export const CLOSE_FUNNEL_VALUE = "Typeform";

/* ── Close → CAPI downstream events ──────────────────────────────────────── */

/**
 * Close lead status label → Meta standard event, relayed by
 * app/api/webhooks/close/route.ts on a lead status change. Labels are matched
 * exactly as Close shows them. A status missing here is ignored (200).
 *
 * Every relayed event is gated on the lead's Funnel === CLOSE_FUNNEL_VALUE.
 *
 * Purchase value is NEVER a constant: it is read from the lead's opportunity
 * (lib/close.ts getOpportunityValue). No opportunity, or value 0 → no Purchase.
 */
export type CloseRelayEvent = "Schedule" | "DepositPaid" | "Purchase";

export const CLOSE_STATUS_EVENTS: Readonly<Record<string, CloseRelayEvent>> = {
  Booked: "Schedule",
  "Deposit Paid": "DepositPaid", // custom event, no value
  Closed: "Purchase",
};

/** content_* on DepositPaid and Purchase. */
export const OFFER_CONTENT = {
  content_name: "qft_coaching",
  content_category: "high_ticket",
} as const;
