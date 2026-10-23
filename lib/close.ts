// Close CRM client: lead upsert (Typeform webhook), lead + opportunity reads
// and signature verification (Close webhook). SERVER ONLY. References CLOSE_API_KEY and must never be
// imported from a client component.
//
// One lead per email. If Close already has a lead with the applicant's email
// (a Typeform-side integration, a setter, an earlier application), the
// attribution fields are written onto THAT lead and nothing is created.
// Otherwise a lead + contact is created. Idempotent across Typeform retries
// for the same reason.
//
// Empty values are never written: an update must not blank a field a human
// filled in by hand.

import { createHmac, timingSafeEqual } from "crypto";
import { CLOSE_FIELDS, CLOSE_FUNNEL_VALUE } from "@/config/tracking";

if (typeof window !== "undefined") {
  throw new Error("lib/close is server-only and must not be imported by a client component");
}

/** Overridable ONLY for local tests against a mock (scripts/close-webhook-test.mjs). */
const BASE = process.env.CLOSE_API_BASE || "https://api.close.com/api/v1";

export type CloseLeadInput = {
  email?: string;
  phone?: string;
  firstName?: string;
  lastName?: string;
  submittedAt?: string;
  attribution: {
    utm_source?: string;
    utm_medium?: string;
    utm_campaign?: string;
    utm_content?: string;
    utm_term?: string;
    campaign_id?: string;
    adset_id?: string;
    ad_id?: string;
  };
};

export type CloseResult =
  | { ok: true; action: "created" | "updated"; leadId: string }
  | { ok: false; reason: string; retryable: boolean };

function authHeader(key: string): string {
  return "Basic " + Buffer.from(`${key}:`).toString("base64");
}

/** `custom.<field id>` keys, empties dropped. Close's lead body shape. */
function attributionFields(a: CloseLeadInput["attribution"]): Record<string, string> {
  const pairs: Array<[string, string | undefined]> = [
    [CLOSE_FIELDS.source, a.utm_source],
    [CLOSE_FIELDS.medium, a.utm_medium],
    [CLOSE_FIELDS.campaign, a.utm_campaign],
    [CLOSE_FIELDS.adset, a.utm_term],
    [CLOSE_FIELDS.adName, a.utm_content],
    [CLOSE_FIELDS.campaignId, a.campaign_id],
    [CLOSE_FIELDS.adsetId, a.adset_id],
    [CLOSE_FIELDS.adId, a.ad_id],
  ];
  const out: Record<string, string> = {};
  for (const [id, v] of pairs) if (v) out[`custom.${id}`] = v;
  return out;
}

async function closeFetch(
  key: string,
  path: string,
  init: { method: string; body?: unknown }
): Promise<{ ok: true; json: unknown } | { ok: false; status: number; text: string }> {
  const res = await fetch(`${BASE}${path}`, {
    method: init.method,
    headers: {
      Authorization: authHeader(key),
      Accept: "application/json",
      ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  if (!res.ok) return { ok: false, status: res.status, text: await res.text() };
  return { ok: true, json: await res.json() };
}

type Lookup = { found: string | null } | { error: "retryable" | "permanent" };

/**
 * Advanced Filtering API: leads with a contact whose email matches, then an
 * exact-equality check on the candidates, since text search is tokenised.
 * A 4xx (bad query shape, revoked key) is permanent: log and let the caller
 * create without dedupe, rather than 503-looping every lead forever.
 */
async function findLeadByEmail(key: string, email: string): Promise<Lookup> {
  const body = {
    query: {
      type: "and",
      queries: [
        { type: "object_type", object_type: "lead" },
        {
          type: "has_related",
          this_object_type: "lead",
          related_object_type: "contact",
          related_query: {
            type: "has_related",
            this_object_type: "contact",
            related_object_type: "contact_email",
            related_query: {
              type: "field_condition",
              field: { type: "regular_field", object_type: "contact_email", field_name: "email" },
              condition: { type: "text", mode: "full_words", value: email },
            },
          },
        },
      ],
    },
    _limit: 5,
    results_limit: 5,
    _fields: { lead: ["id"] },
  };
  const r = await closeFetch(key, "/data/search/", { method: "POST", body });
  if (!r.ok) {
    console.error("[close] lead lookup failed", { status: r.status, response: r.text });
    return { error: r.status === 429 || r.status >= 500 ? "retryable" : "permanent" };
  }
  const ids = ((r.json as { data?: Array<{ id?: string }> }).data ?? [])
    .map((d) => d.id)
    .filter((id): id is string => !!id);

  for (const id of ids) {
    const lead = await closeFetch(key, `/lead/${id}/?_fields=id,contacts`, { method: "GET" });
    if (!lead.ok) continue;
    const contacts = (lead.json as { contacts?: Array<{ emails?: Array<{ email?: string }> }> })
      .contacts ?? [];
    const hit = contacts.some((c) =>
      (c.emails ?? []).some((e) => e.email?.trim().toLowerCase() === email)
    );
    if (hit) return { found: id };
  }
  return { found: null };
}

export async function upsertCloseLead(input: CloseLeadInput): Promise<CloseResult> {
  const key = process.env.CLOSE_API_KEY;
  if (!key) return { ok: false, reason: "missing config", retryable: false };

  const email = input.email?.trim().toLowerCase();
  const fields = attributionFields(input.attribution);

  try {
    if (email) {
      const lookup = await findLeadByEmail(key, email);
      if ("error" in lookup && lookup.error === "retryable") {
        return { ok: false, reason: "lookup failed", retryable: true };
      }
      const existing = "found" in lookup ? lookup.found : null;
      if (existing) {
        if (Object.keys(fields).length === 0) {
          return { ok: true, action: "updated", leadId: existing };
        }
        const r = await closeFetch(key, `/lead/${existing}/`, { method: "PUT", body: fields });
        if (!r.ok) {
          console.error("[close] lead update failed", { status: r.status, response: r.text });
          return { ok: false, reason: `http ${r.status}`, retryable: r.status === 429 || r.status >= 500 };
        }
        console.log("[close] lead updated", { leadId: existing, fields: Object.keys(fields).length });
        return { ok: true, action: "updated", leadId: existing };
      }
    }

    const fullName = [input.firstName, input.lastName].filter(Boolean).join(" ").trim();
    const contact: Record<string, unknown> = {};
    if (fullName) contact.name = fullName;
    if (email) contact.emails = [{ type: "office", email }];
    if (input.phone) contact.phones = [{ type: "mobile", phone: input.phone }];

    const body: Record<string, unknown> = {
      name: fullName || email || "Typeform applicant",
      contacts: [contact],
      ...fields,
      [`custom.${CLOSE_FIELDS.funnel}`]: CLOSE_FUNNEL_VALUE,
    };
    if (input.submittedAt) body[`custom.${CLOSE_FIELDS.leadCameIn}`] = input.submittedAt;

    const r = await closeFetch(key, "/lead/", { method: "POST", body });
    if (!r.ok) {
      console.error("[close] lead create failed", { status: r.status, response: r.text });
      return { ok: false, reason: `http ${r.status}`, retryable: r.status === 429 || r.status >= 500 };
    }
    const leadId = (r.json as { id?: string }).id ?? "";
    console.log("[close] lead created", { leadId, fields: Object.keys(fields).length });
    return { ok: true, action: "created", leadId };
  } catch (err) {
    console.error("[close] network error", err);
    return { ok: false, reason: "network", retryable: true };
  }
}

/* ── Reads used by the Close → CAPI webhook ──────────────────────────────── */

export type CloseLead = {
  id: string;
  status_label?: string;
  contacts: Array<{
    name?: string;
    emails: Array<{ email?: string }>;
    phones: Array<{ phone?: string }>;
  }>;
  custom: Record<string, string>;
};

/** Full lead: contacts (match keys) + custom fields (attribution passthrough). */
export async function getCloseLead(leadId: string): Promise<CloseLead | null> {
  const key = process.env.CLOSE_API_KEY;
  if (!key) return null;
  const r = await closeFetch(key, `/lead/${leadId}/`, { method: "GET" });
  if (!r.ok) {
    console.error("[close] lead read failed", { leadId, status: r.status, response: r.text });
    return null;
  }
  const raw = r.json as Record<string, unknown>;
  const custom: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (k.startsWith("custom.") && typeof v === "string") custom[k.slice("custom.".length)] = v;
  }
  const contacts = Array.isArray(raw.contacts) ? (raw.contacts as Array<Record<string, unknown>>) : [];
  return {
    id: String(raw.id ?? leadId),
    status_label: typeof raw.status_label === "string" ? raw.status_label : undefined,
    contacts: contacts.map((c) => ({
      name: typeof c.name === "string" ? c.name : undefined,
      emails: Array.isArray(c.emails) ? (c.emails as Array<{ email?: string }>) : [],
      phones: Array.isArray(c.phones) ? (c.phones as Array<{ phone?: string }>) : [],
    })),
    custom,
  };
}

export type OpportunityValue = { opportunityId: string; value: number; currency: string };

type CloseOpportunity = {
  id?: string;
  value?: number | null;
  value_currency?: string | null;
  status_type?: "won" | "lost" | "active";
  date_won?: string | null;
  date_updated?: string;
};

/**
 * The lead's opportunity value, in currency units (Close stores cents).
 * Won opportunity first (latest date_won), else the most recently updated
 * one. null when the lead has no opportunity or its value is 0 / empty:
 * the caller must NOT send a Purchase in that case.
 */
export async function getOpportunityValue(
  leadId: string
): Promise<OpportunityValue | null | "error"> {
  const key = process.env.CLOSE_API_KEY;
  if (!key) return "error";
  const fields = "id,value,value_currency,status_type,date_won,date_updated";
  const r = await closeFetch(
    key,
    `/opportunity/?lead_id=${encodeURIComponent(leadId)}&_fields=${fields}&_limit=100`,
    { method: "GET" }
  );
  if (!r.ok) {
    console.error("[close] opportunity read failed", { leadId, status: r.status, response: r.text });
    return "error";
  }
  const opps = ((r.json as { data?: CloseOpportunity[] }).data ?? []).filter((o) => o.id);
  if (opps.length === 0) return null;

  const ts = (s?: string | null) => (s ? Date.parse(s) || 0 : 0);
  const won = opps
    .filter((o) => o.status_type === "won")
    .sort((a, b) => ts(b.date_won) - ts(a.date_won) || ts(b.date_updated) - ts(a.date_updated));
  const pick =
    won[0] ?? [...opps].sort((a, b) => ts(b.date_updated) - ts(a.date_updated))[0];

  const cents = typeof pick.value === "number" ? pick.value : 0;
  if (!(cents > 0)) return null;
  return {
    opportunityId: pick.id!,
    value: Math.round(cents) / 100,
    currency: (pick.value_currency || "USD").toUpperCase(),
  };
}

/**
 * Close webhook signature: close-sig-hash = hex(HMAC-SHA256(hexdecode(key),
 * close-sig-timestamp + raw body)). The key is the subscription's
 * signature_key, returned once at creation.
 */
export function verifyCloseSignature(
  raw: string,
  timestamp: string,
  hash: string,
  signatureKeyHex: string
): boolean {
  if (!timestamp || !hash || !/^[0-9a-f]+$/i.test(signatureKeyHex)) return false;
  const expected = createHmac("sha256", Buffer.from(signatureKeyHex, "hex"))
    .update(timestamp + raw)
    .digest("hex");
  const a = Buffer.from(hash.toLowerCase());
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
