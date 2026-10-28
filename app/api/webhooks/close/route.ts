// Close → Meta Conversions API relay.
//
// The Typeform webhook sends Lead when an application lands; this route sends
// Schedule (call booked), DepositPaid (deposit taken) and Purchase
// (closed, value from the lead's opportunity) when a setter moves the lead in
// Close, plus the audience signals NoShow and Disqualified (No Show / NGMI /
// Opt-Out), which only feed exclusion audiences. Same sendCapiEvent,
// action_source system_generated, no event_source_url: none of this happened
// on a page.
//
// This endpoint is PUBLIC. The signature check runs before anything else.
//
// WHAT ARRIVES: one delivery per subscribed event (CLOSE_WEBHOOK_EVENTS, the
// two status-change activities). The delivery names the lead and the new
// status label; the lead is FETCHED to read its custom fields and contact.
// Then, in order: label mapped? (no API call otherwise) → Funnel = Typeform →
// change ≤ 7 days old → event built with event_id `<lead_id>-<EventName>` so
// a re-fired status is ONE conversion. All of that is lib/close.ts, pure.
//
// THE HTTP STATUS IS A RETRY INSTRUCTION. Close retries non-2xx with backoff
// for 72h and PAUSES the subscription after 3 days of total failure. So:
//   401  bad or missing signature. Never retried into success.
//   400  authenticated but unparseable JSON.
//   503  ONLY when the Close read itself was 5xx / 429 / network. A retry
//        fixes that, and the deterministic event_id makes it safe.
//   200  everything the relay DECIDED: skipped, sent, Meta failed, Close
//        said 4xx (lead deleted, bad key), unhandled error. A retry would not
//        change the decision, and 3 days of retries would pause the
//        subscription, which is harder to notice than a log line.
//
// READ-ONLY against Close. Nothing here writes to the CRM.
// No `runtime` / `dynamic` exports: Next 16 Cache Components forbids them.

import {
  fetchCloseLead,
  fetchOpportunityValue,
  planRelay,
  preflight,
  readDelivery,
  verifyCloseSignature,
  type RelayPlan,
} from "@/lib/close";
import { normalisePhone, sendCapiEvent, sha256, type CapiEvent } from "@/lib/meta-capi";

/**
 * Idempotency guard on Close's own event id. Per-instance memory: collapses
 * the fast re-delivery case; the deterministic event_id handles the rest on
 * Meta's side. Remembered BEFORE the lead fetch, forgotten on a transient
 * fetch failure so the retry is not waved through as a duplicate.
 */
const seenEvents = new Set<string>();
const SEEN_LIMIT = 5000;
function rememberEvent(id: string): void {
  if (seenEvents.size >= SEEN_LIMIT) {
    const oldest = seenEvents.values().next().value;
    if (oldest !== undefined) seenEvents.delete(oldest);
  }
  seenEvents.add(id);
}

function logSkip(plan: Extract<RelayPlan, { kind: "skip" }>): void {
  const line = `[close-webhook] skipped: ${plan.reason}`;
  if (plan.reason === "unsubscribed_event") {
    console.warn(line + ". Not a subscribed (object_type, action) pair; check the subscription events.", plan.detail);
    return;
  }
  console.log(line, plan.detail);
}

export async function POST(req: Request): Promise<Response> {
  // Raw body FIRST. The HMAC covers the exact bytes Close sent.
  const raw = await req.text();

  const signatureKey = process.env.CLOSE_WEBHOOK_SIGNATURE_KEY;
  if (!signatureKey) {
    console.error("[close-webhook] CLOSE_WEBHOOK_SIGNATURE_KEY is not set, rejecting (fail closed)");
    return new Response("not configured", { status: 401 });
  }
  if (
    !verifyCloseSignature(
      raw,
      req.headers.get("close-sig-timestamp"),
      req.headers.get("close-sig-hash"),
      signatureKey
    )
  ) {
    console.warn("[close-webhook] rejected: bad signature");
    return new Response("bad signature", { status: 401 });
  }

  // ── everything past this point is authenticated ──────────────────────────
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    console.error("[close-webhook] authenticated request had unparseable JSON");
    return new Response("bad request", { status: 400 });
  }

  try {
    const { event, subscriptionId } = readDelivery(parsed);

    const pre = preflight(event);
    if (pre.kind === "skip") {
      logSkip(pre);
      return Response.json({ ok: true, skipped: pre.reason });
    }

    if (event.id) {
      if (seenEvents.has(event.id)) {
        console.log("[close-webhook] duplicate delivery skipped", { close_event_id: event.id });
        return Response.json({ ok: true, skipped: "duplicate" });
      }
      rememberEvent(event.id);
    }

    const apiKey = process.env.CLOSE_API_KEY;
    if (!apiKey) {
      // Authenticated, mapped, and nothing can be done. 200: no retry sets an env var.
      console.error(
        `[close-webhook] CLOSE_API_KEY is not set, cannot fetch the lead; ${pre.status.event} for "${pre.label}" DROPPED`,
        { lead_id: pre.leadId, close_event_id: event.id }
      );
      return Response.json({ ok: false, skipped: "no_api_key" });
    }

    const fetched = await fetchCloseLead(pre.leadId, apiKey);
    if (!fetched.ok) {
      console.error("[close-webhook] lead fetch failed", {
        lead_id: pre.leadId,
        status: fetched.status,
        error: fetched.error,
        transient: fetched.transient,
      });
      if (fetched.transient) {
        if (event.id) seenEvents.delete(event.id);
        return new Response("upstream unavailable", { status: 503 });
      }
      return Response.json({ ok: false, skipped: "lead_fetch_failed", status: fetched.status });
    }

    const plan = planRelay({ event, lead: fetched.lead });
    if (plan.kind === "skip") {
      logSkip(plan);
      return Response.json({ ok: true, skipped: plan.reason });
    }

    const customData = { ...plan.customData };
    if (plan.valueFromOpportunity) {
      const opp = await fetchOpportunityValue(pre.leadId, apiKey);
      if (!opp.ok) {
        console.error("[close-webhook] opportunity fetch failed", {
          lead_id: pre.leadId,
          status: opp.status,
          error: opp.error,
          transient: opp.transient,
        });
        if (opp.transient) {
          if (event.id) seenEvents.delete(event.id);
          return new Response("upstream unavailable", { status: 503 });
        }
        return Response.json({ ok: false, skipped: "opportunity_fetch_failed", status: opp.status });
      }
      if (!opp.value) {
        console.log("[close-webhook] skipped: no_opportunity_value", {
          lead_id: pre.leadId,
          event: plan.eventName,
          status_label: pre.label,
        });
        return Response.json({ ok: true, skipped: "no_opportunity_value" });
      }
      customData.value = opp.value.value;
      customData.currency = opp.value.currency;
      customData.close_opportunity_id = opp.value.opportunityId;
    }

    const u = plan.userData;
    const em = sha256(u.email);
    const ph = sha256(normalisePhone(u.phone));
    const fn = sha256(u.firstName);
    const ln = sha256(u.lastName);
    const userData: CapiEvent["user_data"] = {
      em: em ? [em] : undefined,
      ph: ph ? [ph] : undefined,
      fn: fn ? [fn] : undefined,
      ln: ln ? [ln] : undefined,
      fbp: u.fbp || undefined,
      fbc: u.fbc || undefined,
    };
    const matchKeys = Object.keys(userData).filter((k) => userData[k as keyof typeof userData]);

    console.log("[close-webhook] relaying", {
      event: plan.eventName,
      event_id: plan.eventId,
      event_time: plan.eventTime,
      status_label: pre.label,
      object_type: event.object_type,
      fields_found: plan.fieldsFound,
      fbc_source: plan.fbcSource,
      match_keys: matchKeys,
      subscription_id: subscriptionId,
    });

    const result = await sendCapiEvent({
      event_name: plan.eventName,
      event_id: plan.eventId,
      event_time: plan.eventTime,
      action_source: "system_generated",
      user_data: userData,
      custom_data: customData,
      // No event_source_url: this did not happen on a page.
    });

    if (!result.ok) {
      // 200 anyway: a retry would not change the decision, and recovery from
      // a Meta failure is a backfill, not a re-delivery.
      console.error(`[close-webhook] ${plan.eventName} send failed, returning 200 to suppress retry`, {
        event_id: plan.eventId,
        reason: result.reason,
      });
    } else {
      console.log("[close-webhook] sent", {
        event: plan.eventName,
        event_id: plan.eventId,
        events_received: result.events_received,
        match_keys: matchKeys,
      });
    }

    return Response.json({
      ok: true,
      capi: {
        ok: result.ok,
        event: plan.eventName,
        event_id: plan.eventId,
        event_time: plan.eventTime,
        value: customData.value,
        currency: customData.currency,
        match_keys: matchKeys,
        fbc_source: plan.fbcSource,
        ...(result.ok ? {} : { reason: result.reason }),
      },
    });
  } catch (err) {
    // 200 on an unhandled error: a retry would replay whatever threw, and
    // three days of that pauses the subscription.
    console.error("[close-webhook] unhandled error, returning 200 to suppress retry", err);
    return Response.json({ ok: false, handled: false });
  }
}
