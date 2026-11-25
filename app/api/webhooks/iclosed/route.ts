// iClosed webhook → server-side Meta CAPI. STUB, behind APPLICATION_PROVIDER =
// "iclosed" (config/tracking.ts): it works end to end, but it has only been
// exercised with hand-made payloads, never a real iClosed delivery.
//
// This route does NOT write to Close.
//
// AUTH. iClosed webhooks carry no signing secret, so the URL carries a token:
//   /api/webhooks/iclosed?token=<ICLOSED_WEBHOOK_TOKEN>&event=<key>
// compared in constant time BEFORE anything else runs. ICLOSED_WEBHOOK_TOKEN
// unset → every request is rejected 401 (fail closed).
//
// WHICH TRIGGER. iClosed sends one webhook per trigger and its payload shape
// is not relied on to say which, so the URL names it: `event` is a key of
// ICLOSED_WEBHOOK_EVENTS. Create four webhooks in iClosed, one per key:
//   contact_qualified      Contact created (Qualified)     → Lead + QualifiedLead
//   contact_disqualified   Contact created (Disqualified)  → Lead + Disqualified
//   call_booked            Call booked                     → Schedule
//   call_cancelled         Call cancelled                  → nothing
//
// EVENT IDS. The Lead reuses the `event_id` the embed was given as a URL
// param (so it merges with a browser Lead if one fired); the others are
// `<lead_id>-<EventName>`, the same ids the Typeform webhook (QualifiedLead)
// and the Close relay (Schedule, Disqualified) use, so Meta collapses a
// duplicate when two systems report the same step.
//
// THE PAYLOAD is read tolerantly: email, phone and the 16 attribution keys are
// looked up by name anywhere in the JSON, because iClosed's field layout has
// not been verified. A delivery with no lead_id and no email is answered 200
// and skipped: there is nothing to key an event on.
//
// HTTP: 401 bad token · 400 unparseable body · 503 only when a CAPI send
// failed in a retryable way · 200 for everything else, including skips.

import { timingSafeEqual } from "crypto";
import {
  CLOSE_SCHEDULE_CONTENT_NAME,
  EVENTS,
  ICLOSED_WEBHOOK_EVENTS,
  OFFER_CONTENT,
  type IclosedWebhookEvent,
} from "@/config/tracking";
import { normalisePhone, sendCapiEvent, sha256, type CapiEvent } from "@/lib/meta-capi";
import { siteUrl } from "@/lib/site-url";

function tokenMatches(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Every string value in the payload, by lower-cased key. The first one found wins. */
function flatten(value: unknown, out: Map<string, string> = new Map(), depth = 0): Map<string, string> {
  if (depth > 8 || value === null || typeof value !== "object") return out;
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (typeof v === "string" || typeof v === "number") {
      const key = k.toLowerCase();
      if (!out.has(key) && String(v) !== "") out.set(key, String(v));
    } else {
      flatten(v, out, depth + 1);
    }
  }
  return out;
}

const first = (fields: Map<string, string>, ...keys: string[]): string | undefined => {
  for (const k of keys) {
    const v = fields.get(k);
    if (v) return v;
  }
  return undefined;
};

export async function POST(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const expected = process.env.ICLOSED_WEBHOOK_TOKEN;
  const given = url.searchParams.get("token") ?? "";

  if (!expected || !given || !tokenMatches(given, expected)) {
    console.warn("[iclosed] rejected: bad token", { hasToken: !!expected });
    return new Response("bad token", { status: 401 });
  }

  const key = url.searchParams.get("event") ?? "";
  if (!Object.hasOwn(ICLOSED_WEBHOOK_EVENTS, key)) {
    console.warn("[iclosed] unknown event key, skipped", { event: key });
    return Response.json({ ok: true, skipped: "unknown_event" });
  }
  const spec = ICLOSED_WEBHOOK_EVENTS[key as IclosedWebhookEvent];

  let body: unknown;
  try {
    body = JSON.parse(await req.text());
  } catch {
    return new Response("bad payload", { status: 400 });
  }

  if (!spec.metaEvent) {
    console.log("[iclosed] no event for this trigger", { event: key });
    return Response.json({ ok: true, skipped: "no_event", event: key });
  }

  try {
    const f = flatten(body);
    const leadId = first(f, "lead_id");
    const email = first(f, "email", "contact_email", "invitee_email");
    const phone = normalisePhone(first(f, "phone", "phone_number", "phonenumber", "contact_phone"));
    if (!leadId && !email) {
      console.warn("[iclosed] no lead_id and no email in the payload, skipped", { event: key });
      return Response.json({ ok: true, skipped: "no_identity", event: key });
    }

    const em = sha256(email);
    const ph = sha256(phone);
    const ext = sha256(leadId);
    const userData: CapiEvent["user_data"] = {
      em: em ? [em] : undefined,
      ph: ph ? [ph] : undefined,
      external_id: ext ? [ext] : undefined,
      fbp: first(f, "fbp"),
      fbc: first(f, "fbc"),
    };
    // The same fallback shape the Close relay uses when a lead has no lead_id.
    const idBase = leadId ?? `iclosed_${em}`;
    const landing = first(f, "landing_path");
    const eventSourceUrl = `${siteUrl().replace(/\/$/, "")}${landing?.startsWith("/") ? landing : "/"}`;
    const attribution = {
      lead_id: leadId,
      cta_source: first(f, "cta_source"),
      utm_source: first(f, "utm_source"),
      utm_medium: first(f, "utm_medium"),
      utm_campaign: first(f, "utm_campaign"),
      utm_content: first(f, "utm_content"),
      utm_term: first(f, "utm_term"),
      campaign_id: first(f, "campaign_id"),
      adset_id: first(f, "adset_id"),
      ad_id: first(f, "ad_id"),
    };

    const events: CapiEvent[] = [];
    if (spec.alsoLead) {
      events.push({
        event_name: EVENTS.lead,
        event_id: first(f, "event_id") ?? `${idBase}-${EVENTS.lead}`,
        event_source_url: eventSourceUrl,
        user_data: userData,
        custom_data: attribution,
      });
    }
    if (spec.metaEvent === "Schedule") {
      // A booking is not a page event: same shape as the Close relay's Schedule.
      events.push({
        event_name: "Schedule",
        event_id: `${idBase}-Schedule`,
        action_source: "system_generated",
        user_data: userData,
        custom_data: { ...attribution, content_name: CLOSE_SCHEDULE_CONTENT_NAME },
      });
    } else if (spec.metaEvent === "Disqualified") {
      events.push({
        event_name: "Disqualified",
        event_id: `${idBase}-Disqualified`,
        action_source: "system_generated",
        user_data: userData,
        custom_data: { ...attribution, ...OFFER_CONTENT, content_type: "dq" },
      });
    } else {
      events.push({
        event_name: EVENTS.qualifiedLead,
        event_id: `${idBase}-${EVENTS.qualifiedLead}`,
        event_source_url: eventSourceUrl,
        user_data: userData,
        custom_data: attribution,
      });
    }

    const sent: { event: string; event_id: string; capi: boolean; reason?: string }[] = [];
    for (const event of events) {
      const result = await sendCapiEvent(event);
      if (!result.ok && result.retryable) {
        console.error("[iclosed] CAPI relay failed, retryable", { event: event.event_name, event_id: event.event_id });
        return new Response("capi send failed, retry", { status: 503 });
      }
      sent.push({
        event: event.event_name,
        event_id: event.event_id,
        capi: result.ok,
        ...(result.ok ? {} : { reason: result.reason }),
      });
    }

    console.log("[iclosed] handled", { event: key, lead_id: leadId, sent });
    return Response.json({ ok: true, event: key, sent });
  } catch (err) {
    console.error("[iclosed] unhandled error, returning 503 for retry", err);
    return new Response("unhandled error", { status: 503 });
  }
}
