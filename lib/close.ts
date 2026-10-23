// Close CRM client, READ-ONLY. SERVER ONLY. References CLOSE_API_KEY and must
// never be imported from a client component.
//
// This module never writes to Close. Typeform → Close (lead + contact
// creation, attribution fields) is owned by Make. This code only reads the
// lead and its opportunities for the Close → Meta CAPI relay
// (app/api/webhooks/close/route.ts) and verifies Close webhook signatures.

import { createHmac, timingSafeEqual } from "crypto";

if (typeof window !== "undefined") {
  throw new Error("lib/close is server-only and must not be imported by a client component");
}

/** Overridable ONLY for local tests against a mock (tests/close-webhook.test.mjs). */
const BASE = process.env.CLOSE_API_BASE || "https://api.close.com/api/v1";

function authHeader(key: string): string {
  return "Basic " + Buffer.from(`${key}:`).toString("base64");
}

/** `custom.<field id>` keys, empties dropped. Close's lead body shape. */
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
