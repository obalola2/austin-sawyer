// iClosed webhook → server-side Meta CAPI.
//
// This route does NOT write to Close. iClosed → Close is Make's scenario.
//
// AUTH. iClosed webhooks carry no signing secret, so the URL carries a token:
//   /api/webhooks/iclosed?token=<ICLOSED_WEBHOOK_TOKEN>
// compared in constant time BEFORE anything else runs. ICLOSED_WEBHOOK_TOKEN
// unset → every request is rejected 401 (fail closed).
//
// WHAT IS SENT is ICLOSED_WEBHOOK_EVENTS in config/tracking.ts, matched on the
// delivery's `hookType` and (for contacts) `status`:
//   Contact created · Potential     → Lead           event_id param, else <lead_id>-Lead
//   Contact created · Qualified     → QualifiedLead  <lead_id>-QualifiedLead
//   Contact created · Disqualified  → Disqualified   <lead_id>-Disqualified
//   Call booked                     → Schedule       <lead_id>-Schedule
//   Call cancelled / rescheduled / outcome added, and anything else → logged, 200
// "Contact by status" is the same event filtered by stage in iClosed, so it is
// read as "Contact created".
//
// THE PAYLOAD. Field names follow iClosed's webhook article (hookType, status,
// email, phoneNumber, ipAddress, text_reminder_number). It does not document
// the envelope, so values are looked up by name wherever they sit, shallowest
// first. The params our widget URL carried come back in two shapes and both
// are read into one object: as named keys (`lead_id: "…"`) and as numbered
// pairs (`utmKey_3: "lead_id"`, `utmValue_3: "…"`). A named key wins.
//
// ONCE. iClosed fires Contact created at Potential twice per lead (email,
// then phone) and may redeliver; every send is keyed on (event name,
// event_id) and a pair that already went out is answered 200 without a second
// send. The ledger is per server instance; across instances Meta collapses
// the repeat on the same event_id.
//
// HTTP: 401 bad token · 400 unparseable body · 503 only when the CAPI send
// failed in a retryable way (network, 429, 5xx) · 200 for everything else.

import { timingSafeEqual } from "crypto";
import {
  CLOSE_SCHEDULE_CONTENT_NAME,
  EVENTS,
  HIDDEN_FIELDS,
  ICLOSED_WEBHOOK_EVENTS,
  OFFER_CONTENT,
} from "@/config/tracking";
import { normalisePhone, sendCapiEvent, sha256, type CapiEvent } from "@/lib/meta-capi";
import { siteUrl } from "@/lib/site-url";

function tokenMatches(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

const norm = (v: string | undefined | null) => (v ?? "").trim().toLowerCase();

/**
 * Every string / number value in the payload by lower-cased key, breadth
 * first, so a top-level `status` wins over one nested in a sub-object.
 */
function flatten(root: unknown): Map<string, string> {
  const out = new Map<string, string>();
  let level: unknown[] = [root];
  for (let depth = 0; depth < 8 && level.length > 0; depth++) {
    const next: unknown[] = [];
    for (const node of level) {
      if (node === null || typeof node !== "object") continue;
      for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
        if (typeof v === "string" || typeof v === "number") {
          const key = k.toLowerCase();
          if (!out.has(key) && String(v) !== "") out.set(key, String(v));
        } else if (v && typeof v === "object") {
          next.push(v);
        }
      }
    }
    level = next;
  }
  return out;
}

/** Folds utmKey_# / utmValue_# pairs into named keys. A named key already present wins. */
function withNumberedParams(fields: Map<string, string>): Map<string, string> {
  for (const [k, name] of [...fields]) {
    const m = /^utmkey_(\d+)$/.exec(k);
    if (!m) continue;
    const value = fields.get(`utmvalue_${m[1]}`);
    const key = name.trim().toLowerCase();
    if (value && key && !fields.has(key)) fields.set(key, value);
  }
  return fields;
}

const first = (fields: Map<string, string>, ...keys: string[]): string | undefined => {
  for (const k of keys) {
    const v = fields.get(k);
    if (v) return v;
  }
  return undefined;
};

/** (event name, event_id) pairs already sent by this instance. */
const sentEvents = new Set<string>();
const SENT_LIMIT = 5000;
function rememberSent(key: string): void {
  if (sentEvents.size >= SENT_LIMIT) {
    const oldest = sentEvents.values().next().value;
    if (oldest !== undefined) sentEvents.delete(oldest);
  }
  sentEvents.add(key);
}

export async function POST(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const expected = process.env.ICLOSED_WEBHOOK_TOKEN;
  const given = url.searchParams.get("token") ?? "";

  if (!expected || !given || !tokenMatches(given, expected)) {
    console.warn("[iclosed] rejected: bad token", { hasToken: !!expected });
    return new Response("bad token", { status: 401 });
  }

  let body: unknown;
  try {
    body = JSON.parse(await req.text());
  } catch {
    return new Response("bad payload", { status: 400 });
  }

  try {
    const f = withNumberedParams(flatten(body));
    const rawHook = first(f, "hooktype", "hook_type", "event", "trigger") ?? "";
    const hookType = norm(rawHook) === "contact by status" ? "contact created" : norm(rawHook);
    const status = norm(first(f, "status"));

    const rule = ICLOSED_WEBHOOK_EVENTS.find(
      (r) => norm(r.hookType) === hookType && (r.status === null || norm(r.status) === status)
    );
    if (!rule || !rule.metaEvent) {
      console.log("[iclosed] nothing to send for this delivery", { hookType: rawHook, status: status || null });
      return Response.json({ ok: true, skipped: rule ? "log_only" : "unmapped", hookType: rawHook, status: status || null });
    }

    const leadId = first(f, "lead_id");
    const email = first(f, "email", "invitee_email");
    const phone = normalisePhone(first(f, "phonenumber", "phone_number", "phone", "text_reminder_number"));
    if (!leadId && !email) {
      console.warn("[iclosed] no lead_id and no email in the payload, skipped", { hookType: rawHook });
      return Response.json({ ok: true, skipped: "no_identity", hookType: rawHook });
    }

    const em = sha256(email);
    const ph = sha256(phone);
    const ext = sha256(leadId);
    // No lead_id means the widget params did not come back: key on the email
    // so repeats still collapse, and say so, because this id cannot match the
    // browser's or the Close relay's.
    const idBase = leadId ?? `iclosed_${em}`;
    if (!leadId) console.warn("[iclosed] lead_id missing from the payload, event_id falls back to the email hash", { hookType: rawHook });

    const metaEvent: string = rule.metaEvent;
    const eventId =
      metaEvent === EVENTS.lead ? first(f, "event_id") ?? `${idBase}-${EVENTS.lead}` : `${idBase}-${metaEvent}`;
    const ledgerKey = `${metaEvent}:${eventId}`;
    if (sentEvents.has(ledgerKey)) {
      return Response.json({ ok: true, skipped: "duplicate", event: metaEvent, event_id: eventId });
    }

    const attribution: Record<string, string | undefined> = {};
    for (const k of HIDDEN_FIELDS) {
      if (k !== "fbc" && k !== "fbp" && k !== "event_id") attribution[k] = first(f, k);
    }
    const landing = attribution.landing_path;
    // Schedule and Disqualified did not happen on a page: same shape as the Close relay.
    const onSite = metaEvent === EVENTS.lead || metaEvent === EVENTS.qualifiedLead;

    const event: CapiEvent = {
      event_name: metaEvent,
      event_id: eventId,
      ...(onSite
        ? { event_source_url: `${siteUrl().replace(/\/$/, "")}${landing?.startsWith("/") ? landing : "/"}` }
        : { action_source: "system_generated" as const }),
      user_data: {
        em: em ? [em] : undefined,
        ph: ph ? [ph] : undefined,
        external_id: ext ? [ext] : undefined,
        fbc: first(f, "fbc", "_fbc"),
        fbp: first(f, "fbp", "_fbp"),
        // The visitor's own address and browser, when iClosed reports them.
        client_ip_address: first(f, "ipaddress", "ip_address"),
        client_user_agent: first(f, "useragent", "user_agent"),
      },
      custom_data:
        metaEvent === EVENTS.schedule
          ? { ...attribution, content_name: CLOSE_SCHEDULE_CONTENT_NAME }
          : metaEvent === "Disqualified"
            ? { ...attribution, ...OFFER_CONTENT, content_type: "dq" }
            : attribution,
    };

    const result = await sendCapiEvent(event);
    if (!result.ok) {
      console.error("[iclosed] CAPI relay failed", { event: metaEvent, event_id: eventId, reason: result.reason, retryable: result.retryable });
      if (result.retryable) return new Response("capi send failed, retry", { status: 503 });
      return Response.json({ ok: false, capi: false, reason: result.reason, event: metaEvent, event_id: eventId });
    }

    rememberSent(ledgerKey);
    console.log("[iclosed] relayed to CAPI", { event: metaEvent, event_id: eventId, lead_id: leadId });
    return Response.json({ ok: true, capi: true, event: metaEvent, event_id: eventId });
  } catch (err) {
    console.error("[iclosed] unhandled error, returning 503 for retry", err);
    return new Response("unhandled error", { status: 503 });
  }
}
