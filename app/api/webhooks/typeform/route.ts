// Typeform webhook → server-side Meta CAPI Lead, plus QualifiedLead when the
// submission landed on the application form's qualified ending.
//
// This route does NOT write to Close. Typeform → Close is owned by Make.
//
// The signature is verified BEFORE anything else runs. The endpoint is public;
// the HMAC check is the only thing in front of it. A missing
// TYPEFORM_WEBHOOK_SECRET rejects every request with 401 (fail closed).
//
// THREE FORMS, ONE WEBHOOK, ONE SECRET. The application form
// (NEXT_PUBLIC_TYPEFORM_ID, inline on /), the bio form
// (NEXT_PUBLIC_TYPEFORM_ID_BIO, /bio) and the webinar form
// (NEXT_PUBLIC_TYPEFORM_ID_WEBINAR, /webinar) all deliver here, each
// configured in Typeform with the same TYPEFORM_WEBHOOK_SECRET. The delivery's form_response.form_id is matched
// against APPLICATION_FORMS; any other form id is 200 + skipped: the
// signature proves it came from our Typeform account, but a form this app
// never opened carries no hidden fields and would relay a Lead nobody saw.
// Every Lead is logged and answered with the form it came from.
//
// QUALIFIED LEAD. Typeform reports the ending the respondent reached as
// form_response.ending.ref. When it equals
// NEXT_PUBLIC_TYPEFORM_ENDING_QUALIFIED_REF, a second CAPI event goes out
// after the Lead: QualifiedLead (custom), event_id `<lead_id>-QualifiedLead`,
// the same user_data as the Lead. Unset ref → never sent. There is no browser
// twin: the id only has to be stable across Typeform's retries, and it uses
// the same `<lead_id>-<Event>` shape as the Close relay. No client IP is sent
// on either event: the request comes from Typeform's servers and the payload
// carries the respondent's user agent but not their address.
//
// Retry posture: the submission token is recorded only AFTER a successful
// send, and a retryable CAPI failure returns 503 so Typeform retries. Safe
// because every retry carries the same event_id (hidden field, or a
// content-derived fallback), so Meta collapses duplicates.
//
// No `runtime` / `dynamic` exports: Next 16 Cache Components forbids them, and
// POST handlers are never cached anyway.

import { createHash, createHmac, timingSafeEqual } from "crypto";
import { APPLICATION_FORMS, EVENTS, VENDORS, type ApplicationForm } from "@/config/tracking";
import { normalisePhone, sendCapiEvent, sha256 } from "@/lib/meta-capi";
import { siteUrl } from "@/lib/site-url";

type TfAnswer = {
  type: string;
  email?: string;
  phone_number?: string;
  text?: string;
  field?: { id?: string; ref?: string; type?: string };
};

type TfPayload = {
  event_type?: string;
  form_response?: {
    form_id?: string;
    token?: string;
    answers?: TfAnswer[];
    hidden?: Record<string, string>;
    metadata?: { user_agent?: string };
    submitted_at?: string;
    response_type?: string;
    staged_at?: string;
    ended?: boolean;
    /** The ending screen the respondent reached. */
    ending?: { id?: string; ref?: string };
  };
};

function verifySignature(raw: string, header: string, secret: string): boolean {
  const expected = "sha256=" + createHmac("sha256", secret).update(raw).digest("base64");
  const a = Buffer.from(header);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Typeform form id → which of our forms it is. Only forms with a configured
 * id are accepted; an unset id accepts nothing (never the empty string).
 */
function formFor(formId: string | undefined): ApplicationForm | null {
  if (!formId) return null;
  for (const [name, spec] of Object.entries(APPLICATION_FORMS)) {
    if (spec.typeformId && spec.typeformId === formId) return name as ApplicationForm;
  }
  return null;
}

/** Per-instance success ledger: collapses fast duplicate deliveries. */
const seenTokens = new Set<string>();
const SEEN_LIMIT = 5000;
function rememberToken(token: string): void {
  if (seenTokens.size >= SEEN_LIMIT) {
    const oldest = seenTokens.values().next().value;
    if (oldest !== undefined) seenTokens.delete(oldest);
  }
  seenTokens.add(token);
}

/** A partial is not a conversion. Any marker is enough to skip. */
function partialMarker(body: TfPayload): string | null {
  const fr = body.form_response ?? {};
  if (body.event_type === "form_response_partial") return "event_type";
  if (fr.response_type === "partial") return "response_type";
  if (fr.ended === false) return "ended";
  if (fr.staged_at) return "staged_at";
  if (!fr.submitted_at) return "submitted_at";
  return null;
}

export async function POST(req: Request): Promise<Response> {
  const secret = process.env.TYPEFORM_WEBHOOK_SECRET;
  // Raw body FIRST. The HMAC covers the exact bytes Typeform sent.
  const raw = await req.text();
  const sig = req.headers.get("typeform-signature") ?? "";

  if (!secret || !sig || !verifySignature(raw, sig, secret)) {
     
    console.warn("[webhook] rejected: bad signature", { hasSecret: !!secret });
    return new Response("bad signature", { status: 401 });
  }

  let body: TfPayload;
  try {
    body = JSON.parse(raw) as TfPayload;
  } catch {
    return new Response("bad payload", { status: 400 });
  }

  const formId = body.form_response?.form_id;
  const form = formFor(formId);
  if (!form) {
     
    console.warn("[webhook] unknown form, CAPI skipped", {
      form_id: formId,
      accepted: Object.keys(APPLICATION_FORMS).filter((k) => APPLICATION_FORMS[k as ApplicationForm].typeformId),
    });
    return Response.json({ ok: true, skipped: "unknown_form" });
  }

  const marker = partialMarker(body);
  if (marker) {
     
    console.log("[webhook] partial submission, CAPI skipped", {
      form,
      lead_id: body.form_response?.hidden?.lead_id,
      marker,
    });
    return Response.json({ ok: true, skipped: "partial", form });
  }

  try {
    const fr = body.form_response ?? {};
    const token = fr.token;
    const answers = fr.answers ?? [];
    const hidden = fr.hidden ?? {};

    if (token && seenTokens.has(token)) {
      return Response.json({ ok: true, skipped: "duplicate", form });
    }

    const find = (type: string) => answers.find((a) => a.type === type);
    const email = find("email")?.email;
    const phone = normalisePhone(find("phone_number")?.phone_number);
    // Optional: a short_text field whose ref is "first_name" / "last_name".
    const byRef = (ref: string) => answers.find((a) => a.field?.ref === ref)?.text;
    const firstName = byRef("first_name");
    const lastName = byRef("last_name");

    // event_id round trip: minted in lib/typeform.ts, carried as a hidden
    // field, returned here. Same id as the browser Lead → Meta merges them.
    let eventId = hidden.event_id;
    if (!eventId) {
      eventId = token
        ? `tf_${token}`
        : `tf_${createHash("sha256").update(raw).digest("hex").slice(0, 32)}`;
       
      console.error(
        "[webhook] hidden.event_id MISSING. This server Lead cannot dedupe against the browser Lead. " +
          "Check the Typeform hidden field is named exactly event_id.",
        { form, fallbackEventId: eventId, lead_id: hidden.lead_id }
      );
    }

     
    console.log("[webhook] Lead received", {
      form,
      form_id: formId,
      cta_source: hidden.cta_source,
      landing_path: hidden.landing_path,
      lead_id: hidden.lead_id,
      event_id: eventId,
      token,
    });

    const landing = hidden.landing_path?.startsWith("/") ? hidden.landing_path : "/";
    const eventSourceUrl = `${siteUrl().replace(/\/$/, "")}${landing}`;
    const em = sha256(email);
    const ph = sha256(phone);
    const fn = sha256(firstName);
    const ln = sha256(lastName);
    const ext = sha256(hidden.lead_id);

    const userData = {
      em: em ? [em] : undefined,
      ph: ph ? [ph] : undefined,
      fn: fn ? [fn] : undefined,
      ln: ln ? [ln] : undefined,
      external_id: ext ? [ext] : undefined,
      fbp: hidden.fbp || undefined,
      fbc: hidden.fbc || undefined,
      // No client_ip_address: this request comes from Typeform's servers.
      client_user_agent: fr.metadata?.user_agent,
    };

    // Decided before anything is sent, so every answer below can report it.
    const qualifiedRef = VENDORS.typeformEndingQualifiedRef;
    const qualified = qualifiedRef !== "" && fr.ending?.ref === qualifiedRef;
    const qualifiedEventId = qualified
      ? `${hidden.lead_id || (token ? `tf_${token}` : eventId)}-${EVENTS.qualifiedLead}`
      : null;

    const result = await sendCapiEvent({
      event_name: "Lead",
      event_id: eventId,
      event_source_url: eventSourceUrl,
      user_data: userData,
      custom_data: {
        lead_id: hidden.lead_id,
        cta_source: hidden.cta_source,
        utm_source: hidden.utm_source,
        utm_medium: hidden.utm_medium,
        utm_campaign: hidden.utm_campaign,
        utm_content: hidden.utm_content,
        utm_term: hidden.utm_term,
        fbclid: hidden.fbclid,
        campaign_id: hidden.campaign_id,
        adset_id: hidden.adset_id,
        ad_id: hidden.ad_id,
        referrer: hidden.referrer,
        landing_path: hidden.landing_path,
      },
    });

    if (!result.ok) {
      console.error("[webhook] CAPI relay failed", {
        form,
        reason: result.reason,
        retryable: result.retryable,
        event_id: eventId,
        lead_id: hidden.lead_id,
        token,
      });
      if (result.retryable) return new Response("capi send failed, retry", { status: 503 });
      return Response.json({
        ok: false,
        capi: false,
        reason: result.reason,
        form,
        event_id: eventId,
        event_source_url: eventSourceUrl,
        qualified_event_id: qualifiedEventId,
      });
    }

     
    console.log("[webhook] Lead relayed to CAPI", { form, event_id: eventId, lead_id: hidden.lead_id });

    if (qualifiedEventId) {
      const q = await sendCapiEvent({
        event_name: EVENTS.qualifiedLead,
        event_id: qualifiedEventId,
        event_source_url: eventSourceUrl,
        user_data: userData,
        custom_data: { lead_id: hidden.lead_id, cta_source: hidden.cta_source, ending_ref: fr.ending?.ref },
      });
      if (!q.ok) {
        console.error("[webhook] QualifiedLead relay failed", {
          form,
          reason: q.reason,
          retryable: q.retryable,
          event_id: qualifiedEventId,
          lead_id: hidden.lead_id,
        });
        // The token is not remembered, so the retry resends both; Meta
        // collapses the repeated Lead on its event_id.
        if (q.retryable) return new Response("capi send failed, retry", { status: 503 });
      } else {
        console.log("[webhook] QualifiedLead relayed to CAPI", { form, event_id: qualifiedEventId, lead_id: hidden.lead_id });
      }
    }

    if (token) rememberToken(token);
    return Response.json({
      ok: true,
      capi: true,
      form,
      event_id: eventId,
      event_source_url: eventSourceUrl,
      qualified_event_id: qualifiedEventId,
    });
  } catch (err) {
     
    console.error("[webhook] unhandled error, returning 503 for retry", err);
    return new Response("unhandled error", { status: 503 });
  }
}
