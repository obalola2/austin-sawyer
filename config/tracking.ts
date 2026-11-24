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
  /** The VSL form (/). */
  typeformId: process.env.NEXT_PUBLIC_TYPEFORM_ID ?? "",
  /** The /bio form. A SEPARATE Typeform with the same 16 hidden fields. */
  typeformIdBio: process.env.NEXT_PUBLIC_TYPEFORM_ID_BIO ?? "",
  /** The /webinar registration form. A THIRD Typeform, same 16 hidden fields. */
  typeformIdWebinar: process.env.NEXT_PUBLIC_TYPEFORM_ID_WEBINAR ?? "",
  /** The /demo application form, embedded INLINE. A FOURTH Typeform, same 16 hidden fields. */
  typeformIdDemo: process.env.NEXT_PUBLIC_TYPEFORM_ID_DEMO ?? "",
  vidalyticsEmbedId: process.env.NEXT_PUBLIC_VIDALYTICS_ID ?? "",
  vidalyticsAccountId: process.env.NEXT_PUBLIC_VIDALYTICS_ACCOUNT_ID ?? "",
  /** The /webinar hero video. Its own embed snippet; set BOTH or NEITHER. */
  vidalyticsWebinarEmbedId: process.env.NEXT_PUBLIC_VIDALYTICS_WEBINAR_ID ?? "",
  vidalyticsWebinarAccountId: process.env.NEXT_PUBLIC_VIDALYTICS_WEBINAR_ACCOUNT_ID ?? "",
  /** The /demo Step 1 video. Its own embed snippet; set BOTH or NEITHER. */
  vidalyticsDemoEmbedId: process.env.NEXT_PUBLIC_VIDALYTICS_DEMO_ID ?? "",
  vidalyticsDemoAccountId: process.env.NEXT_PUBLIC_VIDALYTICS_DEMO_ACCOUNT_ID ?? "",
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
  /**
   * Custom, browser only. Fired from the webinar popup's onSubmit right after
   * the Lead, with the SAME event_id, so webinar sign-ups can be told apart
   * from applications in Events Manager and GA4.
   */
  webinarRegistration: "WebinarRegistration",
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
export type CtaSource = "hero" | "ig_bio" | "webinar" | "demo";

/**
 * Which control on the page was clicked. Rides on cta_click as `cta_button`
 * ONLY (event params); never a hidden field, never part of cta_source.
 */
export type CtaButton = "hero" | "nav" | "mid" | "final" | "sticky" | "band";

/* ── application forms ───────────────────────────────────────────────────── */

/**
 * One entry per Typeform. A page opens exactly one of these (/demo embeds its
 * form inline instead of opening a popup, see lib/typeform.ts); the webhook
 * accepts submissions from every one with a configured id and skips the rest.
 *
 * `ctaSource` is FORCED into the hidden field regardless of where the click
 * came from; `landingPath` (when set) overrides the captured first-touch
 * landing_path, so a /bio applicant is attributed to /bio even if the visitor
 * first landed on / weeks ago. `thankYouPath` is where the popup's onSubmit
 * sends the visitor AFTER the browser Lead has fired (UX only, see
 * lib/typeform.ts). `submitEvent` (when set) is one extra CUSTOM browser event
 * fired with the Lead on submit, sharing its event_id.
 */
export const APPLICATION_FORMS = {
  vsl: {
    typeformId: VENDORS.typeformId,
    envKey: "NEXT_PUBLIC_TYPEFORM_ID",
    ctaSource: "hero",
    landingPath: null,
    thankYouPath: "/thank-you",
    submitEvent: null,
  },
  bio: {
    typeformId: VENDORS.typeformIdBio,
    envKey: "NEXT_PUBLIC_TYPEFORM_ID_BIO",
    ctaSource: "ig_bio",
    landingPath: "/bio",
    thankYouPath: "/bio/thank-you",
    submitEvent: null,
  },
  webinar: {
    typeformId: VENDORS.typeformIdWebinar,
    envKey: "NEXT_PUBLIC_TYPEFORM_ID_WEBINAR",
    ctaSource: "webinar",
    landingPath: "/webinar",
    thankYouPath: "/webinar/thank-you",
    submitEvent: EVENTS.webinarRegistration,
  },
  demo: {
    typeformId: VENDORS.typeformIdDemo,
    envKey: "NEXT_PUBLIC_TYPEFORM_ID_DEMO",
    ctaSource: "demo",
    landingPath: "/demo",
    thankYouPath: "/demo/thank-you",
    submitEvent: null,
  },
} as const satisfies Record<
  string,
  {
    typeformId: string;
    envKey: string;
    ctaSource: CtaSource;
    landingPath: string | null;
    thankYouPath: string;
    submitEvent: string | null;
  }
>;

export type ApplicationForm = keyof typeof APPLICATION_FORMS;

/* ── Close CRM: what the Close → Meta relay keys on ─────────────────────── */

/**
 * Nothing in this repo writes to Close. Typeform → Close is owned by Make.
 * CLOSE_API_KEY (server only, read in app/api/webhooks/close/route.ts) is
 * used to GET the lead and its opportunities. The signature key is read there
 * too. This file is imported by client components: no secrets here.
 *
 * scripts/close-webhook-register.mjs imports CLOSE_WEBHOOK_EVENTS from this
 * file directly (Node strips the types), so the subscription Close holds and
 * the (object_type, action) pairs the route accepts are ONE list.
 */

/**
 * The events the subscription is created with, and the only ones the route
 * acts on. A status change is its own object type in Close, an activity
 * created once per transition carrying old/new status labels. Subscribing to
 * lead:updated instead would deliver every edit to every lead.
 */
export const CLOSE_WEBHOOK_EVENTS = [
  { object_type: "activity.lead_status_change", action: "created" },
  { object_type: "activity.opportunity_status_change", action: "created" },
] as const;

/**
 * Lead custom fields the relay READS, by id (Quant Farming Team org). Close
 * returns them as top-level `custom.<cf_id>` keys. A renamed field keeps its
 * id; a recreated one gets a new id and reads as absent.
 */
export const CLOSE_FIELDS = {
  /** "Funnel" (choices: DMs | Typeform | YouTube). THE filter, see CLOSE_FUNNEL_VALUE. */
  funnel: "cf_Ty6gjCnmBnHkfsdyKx1CXGNJUbpjPrh6WJmP6jtDKzN",
  /** Meta click identity, written by Make from the Typeform hidden fields. */
  fbc: "cf_lx4Pi6rYoLqnrg9hmcQ6q4JLZPfdP9ijR4yqpo0WrkZ",
  fbp: "cf_Dqs8GevJafl4F42updS1RJmQhS1gE3EYqi5EUFjlmGG",
  fbclid: "cf_P7woY9UCjOyGaXc9rVW3eqRDAmbzWzDmGZLd1HhjhlV",
  /** Our first-touch lead_id hidden field. Keys the relay event_id. */
  leadId: "cf_CkOuoSnFuSWK5xQTI5JB0UUgSHQkCMTGSaJ0pIOjvlG",
  /** The page-load event_id the browser Lead carried. Logged, never reused. */
  eventId: "cf_kcmZB2PH2Pf5FUmUzfkGNbesjYGBF7ebBznINcQ63O8",
  /** Attribution, passed through on custom_data. */
  source: "cf_T9yEhFpjy5emHa9gF9jvHJzFw5Z84nE5sfLqEywnECo", // Source       (utm_source)
  medium: "cf_qkrvobNidbAZR4yZFccyBaaT9iwyYdOKet5WDggMblE", // Medium       (utm_medium)
  campaign: "cf_PFtCkuX0vAZvXJiEHITnhAXpUZOubBgCWMsA6BHCRwW", // Campaign     (utm_campaign)
  adset: "cf_YNXkmpfdXnGY5Wjkd5YAnHinICJzOu7hqNmBLm6EQVp", // Ad Set       (utm_term)
  adName: "cf_WtzzcnDlt8wvbu3mleFTkpVZEBA0lc2Gftri4TRGpSL", // Ad Name      (utm_content)
  campaignId: "cf_Sj6GA4JQmyqbFZmo5LUYGp4VStMv5EoKA1SSZ05i5As", // Campaign ID
  adsetId: "cf_K2Vp2IEcoNdqeIphdjkpA0Wbruocr9jHIUAxENUd63C", // Adset ID
  adId: "cf_fpYIElGU3sFvZS0FHrQjvS1Itphk4ujcQmAnq6ijLsA", // Ad ID
} as const;

/**
 * THE FILTER, one condition: only leads whose Funnel is this value are relayed,
 * compared trimmed and case-insensitively. A DM or YouTube lead never saw the
 * pixel. Anything else skips with reason wrong_lead_type.
 */
export const CLOSE_FUNNEL_VALUE = "Typeform";

/**
 * A status change older than this is NOT relayed (skip: stale). Meta rejects
 * event_time more than 7 days back, and a backfill of old closes would land
 * as fresh conversions on whatever ad runs this week.
 */
export const CLOSE_RELAY_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

/** content_name on every relayed Schedule. */
export const CLOSE_SCHEDULE_CONTENT_NAME = "sales_call";
/** content_name / content_category on DepositPaid, Purchase and the audience signals. */
export const OFFER_CONTENT = {
  content_name: "qft_coaching",
  content_category: "high_ticket",
} as const;

export type CloseStatusEvent = {
  /** A Meta event name, standard or custom; the sender passes either through verbatim. */
  event: string;
  /** Static custom_data for the event. The sender drops empties. */
  customData?: Readonly<Record<string, string | number>>;
  /**
   * Read value + currency from the lead's OPPORTUNITY via the Close API: won
   * one first (latest date_won), else most recently updated. Cents → units.
   * No opportunity, or value 0 / empty → the event is SKIPPED
   * (no_opportunity_value). Never a constant, never 0.
   */
  valueFromOpportunity?: boolean;
};

/**
 * LEAD status label → Meta event. Matched on the label Close puts in
 * new_status_label, exactly as spelled in the CRM. Unmapped labels skip.
 * Every relayed event is also gated on Funnel === CLOSE_FUNNEL_VALUE.
 */
export const CLOSE_LEAD_STATUS_EVENTS: Readonly<Record<string, CloseStatusEvent>> = {
  Booked: {
    event: "Schedule",
    customData: { content_name: CLOSE_SCHEDULE_CONTENT_NAME },
  },
  /** A deposit is not the deal: its own custom name, the offer labels, NO value. */
  "Deposit Paid": {
    event: "DepositPaid",
    customData: OFFER_CONTENT,
  },
  /** Standard Purchase: value + currency from the opportunity, offer labels. */
  Closed: {
    event: "Purchase",
    customData: OFFER_CONTENT,
    valueFromOpportunity: true,
  },
  /*
   * Audience signals. Not optimization events: they exist so Meta can build
   * EXCLUSION audiences from them (docs/TRACKING.md "Audiences"). Never pick
   * NoShow or Disqualified as a campaign's optimization event.
   */
  /** Booked and did not show up for the call. */
  "No Show": {
    event: "NoShow",
    customData: OFFER_CONTENT,
  },
  /**
   * NGMI and Opt-Out are two REASONS for one outcome and share the event name
   * on purpose (one audience, one event_id per lead); content_type keeps the
   * reason. NGMI: the setter/closer disqualified the lead.
   */
  NGMI: {
    event: "Disqualified",
    customData: { ...OFFER_CONTENT, content_type: "dq" },
  },
  /** Opt-Out: the lead asked to stop contact. */
  "Opt-Out": {
    event: "Disqualified",
    customData: { ...OFFER_CONTENT, content_type: "opt_out" },
  },
};

/**
 * OPPORTUNITY status label → Meta event. EMPTY on purpose: the subscription
 * delivers activity.opportunity_status_change and every one is skipped as
 * unmapped_status until a row is added here.
 */
export const CLOSE_OPPORTUNITY_STATUS_EVENTS: Readonly<Record<string, CloseStatusEvent>> = {};
