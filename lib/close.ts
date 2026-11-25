// Close webhook: signature check, payload shapes, THE DECISION (which Meta
// event a status change becomes, or why none does), and the two Close API
// reads. READ-ONLY against Close. SERVER ONLY.
//
// Nothing in this repo writes to Close. Typeform → Close is owned by Make.
//
// The decision functions (readDelivery, preflight, planRelay) are pure: no
// env, no fetch. The route owns the credentials, the fetches and the HTTP
// status. Close's wire vocabulary (object_type, new_status_label,
// date_created …) lives here; what is OURS (which events, which fields,
// which labels map to which Meta event) lives in config/tracking.ts.

import { createHmac, timingSafeEqual } from "crypto";
import {
  CLOSE_FIELDS,
  RELAY_FUNNELS,
  CLOSE_LEAD_STATUS_EVENTS,
  CLOSE_OPPORTUNITY_STATUS_EVENTS,
  CLOSE_RELAY_MAX_AGE_SECONDS,
  CLOSE_WEBHOOK_EVENTS,
  type CloseStatusEvent,
} from "@/config/tracking";

if (typeof window !== "undefined") {
  throw new Error("lib/close is server-only and must not be imported by a client component");
}

/* ── signature ───────────────────────────────────────────────────────────── */

/**
 * close-sig-hash = hex(HMAC-SHA256(hexdecode(signature_key), timestamp + body)).
 * The key Close returns at subscription creation is a 64-char hex string and
 * MUST be decoded to bytes first; keying on the ASCII string rejects every
 * delivery. Fails closed: no key, no header, odd-length or non-hex key → false.
 */
export function verifyCloseSignature(
  rawBody: string,
  timestamp: string | null | undefined,
  hash: string | null | undefined,
  signatureKeyHex: string | null | undefined
): boolean {
  if (!signatureKeyHex || !timestamp || !hash) return false;
  if (!/^[0-9a-fA-F]+$/.test(signatureKeyHex) || signatureKeyHex.length % 2 !== 0) return false;
  const expected = createHmac("sha256", Buffer.from(signatureKeyHex, "hex"))
    .update(timestamp + rawBody)
    .digest("hex");
  const a = Buffer.from(hash.toLowerCase());
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/* ── the delivery ────────────────────────────────────────────────────────── */

/** `data` of an activity.lead_status_change / activity.opportunity_status_change event. */
export type CloseStatusChangeData = {
  _type?: string;
  id?: string;
  lead_id?: string;
  contact_id?: string | null;
  new_status_id?: string;
  new_status_label?: string;
  old_status_id?: string;
  old_status_label?: string;
  /* opportunity status changes only */
  opportunity_id?: string;
  new_status_type?: string;
  opportunity_value?: number | null;
  opportunity_value_currency?: string | null;
  date_created?: string;
  date_updated?: string;
  activity_at?: string;
};

export type CloseWebhookEvent = {
  id?: string;
  date_created?: string;
  date_updated?: string;
  object_type?: string;
  object_id?: string;
  lead_id?: string;
  action?: string;
  changed_fields?: string[];
  previous_data?: Record<string, unknown>;
  data?: CloseStatusChangeData;
  organization_id?: string;
  user_id?: string | null;
};

/** Null-tolerant: an unexpected body shape reads as an empty event. */
export function readDelivery(parsed: unknown): { event: CloseWebhookEvent; subscriptionId?: string } {
  const d = (parsed && typeof parsed === "object" ? parsed : {}) as {
    event?: unknown;
    subscription_id?: string;
  };
  const event = (d.event && typeof d.event === "object" ? d.event : {}) as CloseWebhookEvent;
  return { event, subscriptionId: d.subscription_id };
}

export function isSubscribedEvent(event: CloseWebhookEvent): boolean {
  return CLOSE_WEBHOOK_EVENTS.some(
    (e) => e.object_type === event.object_type && e.action === event.action
  );
}

/* ── the lead ────────────────────────────────────────────────────────────── */

/** The slice of GET /lead/{id}/ the relay reads. Custom fields arrive as `custom.<cf_id>`. */
export type CloseLead = {
  id?: string;
  status_id?: string;
  status_label?: string;
  contacts?: Array<{
    id?: string;
    name?: string;
    emails?: Array<{ email?: string; type?: string }>;
    phones?: Array<{ phone?: string; type?: string }>;
  }>;
  [customKey: `custom.${string}`]: unknown;
};

export type CloseFieldKey = keyof typeof CLOSE_FIELDS;

/** One of our custom fields, trimmed; a choice field reads as its label. */
export function customField(lead: CloseLead, key: CloseFieldKey): string | undefined {
  const v = lead[`custom.${CLOSE_FIELDS[key]}`];
  if (v === undefined || v === null) return undefined;
  if (Array.isArray(v)) return v.length ? String(v[0]) : undefined;
  const s = String(v).trim();
  return s || undefined;
}

/** Primary contact: the first contact WITH an email, else the first contact. */
export function primaryContact(lead: CloseLead): { email?: string; phone?: string; name?: string } {
  const contacts = Array.isArray(lead.contacts) ? lead.contacts : [];
  const withEmail = contacts.find((c) => c?.emails?.some((e) => e?.email));
  const c = withEmail ?? contacts[0];
  if (!c) return {};
  return {
    email: c.emails?.find((e) => e?.email)?.email?.trim() || undefined,
    phone: c.phones?.find((p) => p?.phone)?.phone?.trim() || undefined,
    name: c.name?.trim() || undefined,
  };
}

/* ── the decision ────────────────────────────────────────────────────────── */

export type SkipReason =
  | "unsubscribed_event"
  | "no_lead_id"
  | "no_status_label"
  | "unmapped_status"
  | "wrong_lead_type"
  | "no_event_time"
  | "stale";

export type RelayPlan =
  | { kind: "skip"; reason: SkipReason; detail?: Record<string, unknown> }
  | {
      kind: "send";
      eventName: string;
      eventId: string;
      /** Unix seconds: the status change, not the delivery. */
      eventTime: number;
      userData: {
        email?: string;
        phone?: string;
        firstName?: string;
        lastName?: string;
        fbp?: string;
        fbc?: string;
      };
      fbcSource: "stored" | "rebuilt" | "none";
      customData: Record<string, unknown>;
      /** The route must read the opportunity and add value + currency, or skip. */
      valueFromOpportunity: boolean;
      fieldsFound: CloseFieldKey[];
    };

export type Preflight =
  | Extract<RelayPlan, { kind: "skip" }>
  | { kind: "fetch"; leadId: string; status: CloseStatusEvent; label: string };

/**
 * `<our lead_id>-<EventName>`, falling back to the Close lead id. Deterministic,
 * so a status set, unset and set again, or a re-delivered webhook, is ONE
 * conversion on Meta's side.
 */
export function relayEventId(ourLeadId: string | undefined, closeLeadId: string, eventName: string): string {
  return `${ourLeadId || closeLeadId}-${eventName}`;
}

/** Stored fbc wins; else `fb.1.<event ms>.<fbclid>` when only the click id exists. */
export function fbcFrom(
  fbc: string | undefined,
  fbclid: string | undefined,
  eventTimeMs: number
): { fbc?: string; source: "stored" | "rebuilt" | "none" } {
  if (fbc) return { fbc, source: "stored" };
  if (fbclid) return { fbc: `fb.1.${eventTimeMs}.${fbclid}`, source: "rebuilt" };
  return { source: "none" };
}

/**
 * Close's event-log timestamps come WITHOUT an offset (2026-10-20T15:04:05.123000)
 * and are UTC. Date.parse reads a naive datetime as LOCAL time, so the Z is
 * added explicitly. A string carrying Z or ±hh:mm is parsed as written.
 */
export function parseCloseDate(value: string | undefined | null): number {
  if (!value) return NaN;
  const s = value.trim();
  const hasOffset = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(s);
  return Date.parse(hasOffset ? s : `${s}Z`);
}

export function splitName(name?: string): { firstName?: string; lastName?: string } {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return {};
  if (parts.length === 1) return { firstName: parts[0] };
  return { firstName: parts[0], lastName: parts[parts.length - 1] };
}

function statusEventFor(objectType: string | undefined, label: string): CloseStatusEvent | undefined {
  if (objectType === "activity.lead_status_change") return CLOSE_LEAD_STATUS_EVENTS[label];
  if (objectType === "activity.opportunity_status_change") return CLOSE_OPPORTUNITY_STATUS_EVENTS[label];
  return undefined;
}

/** Everything decidable WITHOUT the lead: an unmapped label costs no API call. */
export function preflight(event: CloseWebhookEvent): Preflight {
  if (!isSubscribedEvent(event)) {
    return {
      kind: "skip",
      reason: "unsubscribed_event",
      detail: { object_type: event.object_type, action: event.action },
    };
  }
  const leadId = event.lead_id || event.data?.lead_id;
  if (!leadId) return { kind: "skip", reason: "no_lead_id", detail: { event_id: event.id } };

  const label = (event.data?.new_status_label ?? "").trim();
  if (!label) return { kind: "skip", reason: "no_status_label", detail: { lead_id: leadId } };

  const status = statusEventFor(event.object_type, label);
  if (!status) {
    return {
      kind: "skip",
      reason: "unmapped_status",
      detail: { lead_id: leadId, object_type: event.object_type, status_label: label },
    };
  }
  return { kind: "fetch", leadId, status, label };
}

/** THE DECISION, given the delivery and the fetched lead. Pure; `now` is injectable. */
export function planRelay(args: { event: CloseWebhookEvent; lead: CloseLead; now?: number }): RelayPlan {
  const { event, lead } = args;
  const now = args.now ?? Date.now();

  const pre = preflight(event);
  if (pre.kind !== "fetch") return pre;
  const { leadId, status } = pre;

  // The filter FIRST. A DM or YouTube lead is not a misconfiguration, it is a
  // lead that does not qualify: info-level skip.
  const funnel = customField(lead, "funnel");
  const wanted = RELAY_FUNNELS.map((f) => f.toLowerCase());
  if (!wanted.includes((funnel ?? "").toLowerCase())) {
    return {
      kind: "skip",
      reason: "wrong_lead_type",
      detail: { lead_id: leadId, funnel: funnel ?? null, wanted: RELAY_FUNNELS },
    };
  }

  // When: the status change, not the delivery. Never rewritten to now.
  const ms = parseCloseDate(event.date_updated ?? event.date_created);
  if (!Number.isFinite(ms)) {
    return {
      kind: "skip",
      reason: "no_event_time",
      detail: { lead_id: leadId, date_updated: event.date_updated ?? null, date_created: event.date_created ?? null },
    };
  }
  const eventTime = Math.floor(ms / 1000);
  const ageSeconds = Math.floor(now / 1000) - eventTime;
  if (ageSeconds > CLOSE_RELAY_MAX_AGE_SECONDS) {
    return {
      kind: "skip",
      reason: "stale",
      detail: { lead_id: leadId, event_time: eventTime, age_days: +(ageSeconds / 86400).toFixed(1) },
    };
  }

  const eventName = status.event;
  const eventId = relayEventId(customField(lead, "leadId"), leadId, eventName);

  const contact = primaryContact(lead);
  const { fbc, source: fbcSource } = fbcFrom(customField(lead, "fbc"), customField(lead, "fbclid"), ms);
  const fbp = customField(lead, "fbp");

  const customData: Record<string, unknown> = {
    ...(status.customData ?? {}),
    close_lead_id: leadId,
    close_status: pre.label,
    lead_id: customField(lead, "leadId"),
    utm_source: customField(lead, "source"),
    utm_medium: customField(lead, "medium"),
    utm_campaign: customField(lead, "campaign"),
    utm_term: customField(lead, "adset"),
    utm_content: customField(lead, "adName"),
    campaign_id: customField(lead, "campaignId"),
    adset_id: customField(lead, "adsetId"),
    ad_id: customField(lead, "adId"),
  };

  const fieldsFound = (Object.keys(CLOSE_FIELDS) as CloseFieldKey[]).filter(
    (k) => customField(lead, k) !== undefined
  );

  return {
    kind: "send",
    eventName,
    eventId,
    eventTime,
    userData: { email: contact.email, phone: contact.phone, ...splitName(contact.name), fbp, fbc },
    fbcSource,
    customData,
    valueFromOpportunity: !!status.valueFromOpportunity,
    fieldsFound,
  };
}

/* ── Close API reads ─────────────────────────────────────────────────────── */

/** Overridable ONLY for local tests against a mock (tests/close-webhook.test.mjs). */
const BASE = process.env.CLOSE_API_BASE || "https://api.close.com/api/v1";

function authHeader(apiKey: string): string {
  return "Basic " + Buffer.from(`${apiKey}:`).toString("base64");
}

export type CloseReadFailure = {
  ok: false;
  status?: number;
  error: string;
  /** Worth a retry from Close: 5xx / 429 / network. */
  transient: boolean;
};

async function closeGet(path: string, apiKey: string): Promise<{ ok: true; json: unknown } | CloseReadFailure> {
  try {
    const res = await fetch(`${BASE}${path}`, {
      headers: { Authorization: authHeader(apiKey), Accept: "application/json" },
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return {
        ok: false,
        status: res.status,
        error: `Close API HTTP ${res.status}: ${text.slice(0, 300)}`,
        transient: res.status === 429 || res.status >= 500,
      };
    }
    return { ok: true, json: await res.json() };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err), transient: true };
  }
}

/** GET /lead/{id}/ trimmed to what the relay reads. */
export async function fetchCloseLead(
  leadId: string,
  apiKey: string
): Promise<{ ok: true; lead: CloseLead } | CloseReadFailure> {
  const r = await closeGet(
    `/lead/${encodeURIComponent(leadId)}/?_fields=id,status_id,status_label,contacts,custom`,
    apiKey
  );
  if (!r.ok) return r;
  return { ok: true, lead: r.json as CloseLead };
}

export type OpportunityValue = { opportunityId: string; value: number; currency: string };

type CloseOpportunity = {
  id?: string;
  value?: number | null;
  value_currency?: string | null;
  status_type?: "won" | "lost" | "active" | string;
  date_won?: string | null;
  date_updated?: string;
};

/**
 * The lead's opportunity value in currency units (Close stores cents). Won
 * opportunity first (latest date_won), else the most recently updated one.
 * `value: null` when the lead has no opportunity or its value is 0 / empty:
 * the caller must NOT send a purchase event in that case.
 */
export async function fetchOpportunityValue(
  leadId: string,
  apiKey: string
): Promise<{ ok: true; value: OpportunityValue | null } | CloseReadFailure> {
  const fields = "id,value,value_currency,status_type,date_won,date_updated";
  const r = await closeGet(
    `/opportunity/?lead_id=${encodeURIComponent(leadId)}&_fields=${fields}&_limit=100`,
    apiKey
  );
  if (!r.ok) return r;

  const opps = ((r.json as { data?: CloseOpportunity[] }).data ?? []).filter((o) => o.id);
  if (opps.length === 0) return { ok: true, value: null };

  const ts = (s?: string | null) => (s ? parseCloseDate(s) || 0 : 0);
  const won = opps
    .filter((o) => o.status_type === "won")
    .sort((a, b) => ts(b.date_won) - ts(a.date_won) || ts(b.date_updated) - ts(a.date_updated));
  const pick = won[0] ?? [...opps].sort((a, b) => ts(b.date_updated) - ts(a.date_updated))[0];

  const cents = typeof pick.value === "number" ? pick.value : 0;
  if (!(cents > 0)) return { ok: true, value: null };
  return {
    ok: true,
    value: {
      opportunityId: pick.id!,
      value: Math.round(cents) / 100,
      currency: (pick.value_currency || "USD").toUpperCase(),
    },
  };
}
