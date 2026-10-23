// Close webhook → server-side Meta CAPI Schedule / Purchase.
//
// Subscribed to lead.updated (scripts/close-subscribe.mjs). Only a change of
// status_id to a label in CLOSE_STATUS_EVENTS does anything; everything else
// is acknowledged with 200 and ignored. Every relayed event is gated on the
// lead's Funnel custom field being "Typeform" (trimmed, case-insensitive):
// DM and YouTube leads never came through this site and are skipped with
// reason wrong_lead_type.
//
// READ-ONLY against Close. Nothing here writes to the CRM.
//
// The signature is verified BEFORE anything else runs. A missing
// CLOSE_WEBHOOK_SIGNATURE_KEY rejects every request with 401 (fail closed).
//
// Purchase value comes from the lead's opportunity, never a constant. No
// opportunity, or a 0 / empty value → the Purchase is SKIPPED at info level
// with reason no_opportunity_value. A Purchase with value 0 is never sent.
//
// Retry posture: Close retries non-2xx with backoff for up to 72h. A
// retryable CAPI / Close-read failure returns 503; every retry carries the
// same event_id so Meta collapses duplicates. Non-retryable failures return
// 200 so a bad lead cannot wedge the subscription (Close pauses it after 3
// days of failures).
//
// No `runtime` / `dynamic` exports: Next 16 Cache Components forbids them.

import {
  CLOSE_FIELDS,
  CLOSE_FUNNEL_VALUE,
  CLOSE_STATUS_EVENTS,
  OFFER_CONTENT,
} from "@/config/tracking";
import { getCloseLead, getOpportunityValue, verifyCloseSignature } from "@/lib/close";
import { normalisePhone, sendCapiEvent, sha256, type CapiEvent } from "@/lib/meta-capi";
import { siteUrl } from "@/lib/site-url";

type CloseEvent = {
  id?: string;
  object_type?: string;
  action?: string;
  object_id?: string;
  lead_id?: string;
  date_created?: string;
  changed_fields?: string[];
  data?: { id?: string; status_id?: string; status_label?: string };
  previous_data?: { status_id?: string; status_label?: string };
};

type ClosePayload = { event?: CloseEvent; subscription_id?: string };

/** Per-instance ledger: collapses fast duplicate deliveries of one event. */
const seenEvents = new Set<string>();
const SEEN_LIMIT = 5000;
function rememberEvent(id: string): void {
  if (seenEvents.size >= SEEN_LIMIT) {
    const oldest = seenEvents.values().next().value;
    if (oldest !== undefined) seenEvents.delete(oldest);
  }
  seenEvents.add(id);
}

const SEVEN_DAYS = 7 * 24 * 3600;
/** Meta rejects event_time older than 7 days; fall back to now. */
function eventTime(iso?: string): number {
  const now = Math.floor(Date.now() / 1000);
  const t = iso ? Math.floor(Date.parse(iso) / 1000) : NaN;
  return Number.isFinite(t) && now - t < SEVEN_DAYS && t <= now ? t : now;
}

function splitName(name?: string): { fn?: string; ln?: string } {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return {};
  if (parts.length === 1) return { fn: parts[0] };
  return { fn: parts[0], ln: parts[parts.length - 1] };
}

export async function POST(req: Request): Promise<Response> {
  const sigKey = process.env.CLOSE_WEBHOOK_SIGNATURE_KEY;
  // Raw body FIRST. The HMAC covers the exact bytes Close sent.
  const raw = await req.text();
  const ts = req.headers.get("close-sig-timestamp") ?? "";
  const hash = req.headers.get("close-sig-hash") ?? "";

  if (!sigKey || !verifyCloseSignature(raw, ts, hash, sigKey)) {
    console.warn("[close-webhook] rejected: bad signature", { hasKey: !!sigKey });
    return new Response("bad signature", { status: 401 });
  }

  let body: ClosePayload;
  try {
    body = JSON.parse(raw) as ClosePayload;
  } catch {
    return new Response("bad payload", { status: 400 });
  }

  const ev = body.event ?? {};
  const closeEventId = ev.id ?? "";
  const leadId = ev.lead_id ?? ev.data?.id ?? ev.object_id ?? "";

  const statusChanged =
    ev.object_type === "lead" &&
    ev.action === "updated" &&
    (ev.changed_fields ?? []).some((f) => f === "status_id" || f === "status_label");
  if (!statusChanged || !leadId) {
    return Response.json({ ok: true, skipped: "not_a_status_change" });
  }

  const label = ev.data?.status_label ?? "";
  const eventName = CLOSE_STATUS_EVENTS[label];
  if (!eventName) {
    return Response.json({ ok: true, skipped: "status_not_mapped", status: label });
  }

  if (closeEventId && seenEvents.has(closeEventId)) {
    return Response.json({ ok: true, skipped: "duplicate" });
  }

  if (!process.env.CLOSE_API_KEY) {
    console.error("[close-webhook] CLOSE_API_KEY unset, cannot read the lead; event dropped", {
      event: eventName,
      leadId,
    });
    return Response.json({ ok: false, skipped: "missing config" });
  }

  try {
    const lead = await getCloseLead(leadId);
    if (!lead) return new Response("lead read failed, retry", { status: 503 });

    const funnel = (lead.custom[CLOSE_FIELDS.funnel] ?? "").trim().toLowerCase();
    if (funnel !== CLOSE_FUNNEL_VALUE.toLowerCase()) {
      console.log("[close-webhook] skipped", {
        reason: "wrong_lead_type",
        event: eventName,
        leadId,
        funnel: lead.custom[CLOSE_FIELDS.funnel] ?? "",
      });
      if (closeEventId) rememberEvent(closeEventId);
      return Response.json({ ok: true, skipped: "wrong_lead_type", funnel: lead.custom[CLOSE_FIELDS.funnel] ?? "" });
    }

    const contact = lead.contacts[0];
    const email = contact?.emails.find((e) => e.email)?.email;
    const phone = normalisePhone(contact?.phones.find((p) => p.phone)?.phone);
    const { fn, ln } = splitName(contact?.name);
    const em = sha256(email);
    const ph = sha256(phone);

    const c = lead.custom;
    const attribution = {
      utm_source: c[CLOSE_FIELDS.source],
      utm_medium: c[CLOSE_FIELDS.medium],
      utm_campaign: c[CLOSE_FIELDS.campaign],
      utm_term: c[CLOSE_FIELDS.adset],
      utm_content: c[CLOSE_FIELDS.adName],
      campaign_id: c[CLOSE_FIELDS.campaignId],
      adset_id: c[CLOSE_FIELDS.adsetId],
      ad_id: c[CLOSE_FIELDS.adId],
    };

    const base: Omit<CapiEvent, "event_name" | "event_id"> = {
      event_time: eventTime(ev.date_created),
      event_source_url: `${siteUrl().replace(/\/$/, "")}/`,
      action_source: "system_generated",
      user_data: {
        em: em ? [em] : undefined,
        ph: ph ? [ph] : undefined,
        fn: sha256(fn) ? [sha256(fn)!] : undefined,
        ln: sha256(ln) ? [sha256(ln)!] : undefined,
      },
    };

    let event: CapiEvent;
    if (eventName === "Purchase") {
      const opp = await getOpportunityValue(leadId);
      if (opp === "error") return new Response("opportunity read failed, retry", { status: 503 });
      if (!opp) {
        console.log("[close-webhook] Purchase skipped", {
          reason: "no_opportunity_value",
          leadId,
          status: label,
        });
        if (closeEventId) rememberEvent(closeEventId);
        return Response.json({ ok: true, skipped: "no_opportunity_value" });
      }
      event = {
        ...base,
        event_name: "Purchase",
        // Keyed on lead + opportunity: a retry, or the same deal flipped back
        // to Closed, is one Purchase.
        event_id: `purchase_${leadId}_${opp.opportunityId}`,
        custom_data: {
          value: opp.value,
          currency: opp.currency,
          ...OFFER_CONTENT,
          close_lead_id: leadId,
          close_opportunity_id: opp.opportunityId,
          close_status: label,
          ...attribution,
        },
      };
    } else if (eventName === "DepositPaid") {
      // Custom event, no value: the deposit amount is not the deal value.
      event = {
        ...base,
        event_name: "DepositPaid",
        event_id: `depositpaid_${leadId}_${closeEventId || eventTime(ev.date_created)}`,
        custom_data: { ...OFFER_CONTENT, close_lead_id: leadId, close_status: label, ...attribution },
      };
    } else {
      event = {
        ...base,
        event_name: "Schedule",
        event_id: `schedule_${leadId}_${closeEventId || eventTime(ev.date_created)}`,
        custom_data: { close_lead_id: leadId, close_status: label, ...attribution },
      };
    }

    const summary = {
      event: event.event_name,
      event_id: event.event_id,
      value: event.custom_data?.value,
      currency: event.custom_data?.currency,
    };
    const result = await sendCapiEvent(event);
    if (!result.ok) {
      console.error("[close-webhook] CAPI relay failed", {
        event: event.event_name,
        reason: result.reason,
        retryable: result.retryable,
        event_id: event.event_id,
        leadId,
      });
      if (result.retryable) return new Response("capi send failed, retry", { status: 503 });
      return Response.json({ ok: false, capi: false, reason: result.reason, ...summary });
    }

    if (closeEventId) rememberEvent(closeEventId);
    return Response.json({ ok: true, capi: true, ...summary });
  } catch (err) {
    console.error("[close-webhook] unhandled error, returning 503 for retry", err);
    return new Response("unhandled error", { status: 503 });
  }
}
