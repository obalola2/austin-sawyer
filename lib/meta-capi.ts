// Server-side Meta Conversions API sender. SERVER ONLY. References
// META_CAPI_TOKEN and must never be imported from a client component.

import { createHash } from "crypto";

if (typeof window !== "undefined") {
  throw new Error("lib/meta-capi is server-only and must not be imported by a client component");
}

const GRAPH_VERSION = "v21.0";

export const sha256 = (v?: string | null): string | undefined =>
  v ? createHash("sha256").update(v.trim().toLowerCase()).digest("hex") : undefined;

/** Digits only, country code included. A bare 10-digit NANP number gets +1. */
export function normalisePhone(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const digits = raw.replace(/\D/g, "");
  if (!digits) return undefined;
  return digits.length === 10 ? `1${digits}` : digits;
}

/** Drops empty entries. Meta counts "" against match quality. */
function prune<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null || v === "") continue;
    if (Array.isArray(v) && v.length === 0) continue;
    out[k] = v;
  }
  return out;
}

export type CapiEvent = {
  event_name: string;
  event_id: string;
  event_time?: number;
  event_source_url?: string;
  /** Default "website". Close-driven Schedule/Purchase send "system_generated". */
  action_source?: "website" | "system_generated" | "phone_call" | "other";
  user_data: {
    em?: string[];
    ph?: string[];
    fn?: string[];
    ln?: string[];
    external_id?: string[];
    fbp?: string;
    fbc?: string;
    client_user_agent?: string;
    /** Only when the source system reports the visitor's own address. */
    client_ip_address?: string;
  };
  custom_data?: Record<string, unknown>;
};

export type CapiResult =
  | { ok: true; events_received: number }
  | { ok: false; reason: string; retryable: boolean };

export async function sendCapiEvent(event: CapiEvent): Promise<CapiResult> {
  const pixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID;
  const token = process.env.META_CAPI_TOKEN;
  const testCode = process.env.META_TEST_EVENT_CODE;

  if (!pixelId || !token) {
     
    console.error("[capi] NEXT_PUBLIC_META_PIXEL_ID or META_CAPI_TOKEN unset, event dropped", {
      event_name: event.event_name,
      event_id: event.event_id,
    });
    return { ok: false, reason: "missing config", retryable: false };
  }

  const user_data = prune(event.user_data);
  const custom_data = prune(event.custom_data ?? {});
  const matchKeys = Object.keys(user_data);

  const payload: Record<string, unknown> = {
    event_name: event.event_name,
    event_time: event.event_time ?? Math.floor(Date.now() / 1000),
    event_id: event.event_id, // ← dedupes against the browser pixel
    action_source: event.action_source ?? "website",
    user_data,
  };
  if (event.event_source_url) payload.event_source_url = event.event_source_url;
  if (Object.keys(custom_data).length) payload.custom_data = custom_data;

  const body: Record<string, unknown> = { data: [payload] };
  if (testCode) body.test_event_code = testCode;

  try {
    // META_GRAPH_API_URL exists for the tests, which point it at a local mock.
    const graph = (process.env.META_GRAPH_API_URL || "https://graph.facebook.com").replace(/\/$/, "");
    const res = await fetch(
      `${graph}/${GRAPH_VERSION}/${pixelId}/events?access_token=${encodeURIComponent(token)}`,
      { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
    );
    if (!res.ok) {
      const text = await res.text();
       
      console.error("[capi] send failed", {
        event_name: event.event_name,
        event_id: event.event_id,
        status: res.status,
        matchKeys,
        response: text,
      });
      const retryable = res.status === 429 || res.status >= 500;
      return { ok: false, reason: `http ${res.status}`, retryable };
    }
    const json = (await res.json()) as { events_received?: number };
     
    console.log("[capi] sent", { event_name: event.event_name, event_id: event.event_id, matchKeys });
    return { ok: true, events_received: json.events_received ?? 1 };
  } catch (err) {
     
    console.error("[capi] network error", err);
    return { ok: false, reason: "network", retryable: true };
  }
}
