// Typeform webhook → server-side Meta CAPI Lead.
//
// This route does NOT write to Close. Typeform → Close is owned by Make.
//
// The signature is verified BEFORE anything else runs. The endpoint is public;
// the HMAC check is the only thing in front of it. A missing
// TYPEFORM_WEBHOOK_SECRET rejects every request with 401 (fail closed).
//
// Retry posture: the submission token is recorded only AFTER a successful
// send, and a retryable CAPI failure returns 503 so Typeform retries. Safe
// because every retry carries the same event_id (hidden field, or a
// content-derived fallback), so Meta collapses duplicates.
//
// No `runtime` / `dynamic` exports: Next 16 Cache Components forbids them, and
// POST handlers are never cached anyway.

import { createHash, createHmac, timingSafeEqual } from "crypto";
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
    token?: string;
    answers?: TfAnswer[];
    hidden?: Record<string, string>;
    metadata?: { user_agent?: string };
    submitted_at?: string;
    response_type?: string;
    staged_at?: string;
    ended?: boolean;
  };
};

function verifySignature(raw: string, header: string, secret: string): boolean {
  const expected = "sha256=" + createHmac("sha256", secret).update(raw).digest("base64");
  const a = Buffer.from(header);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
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

  const marker = partialMarker(body);
  if (marker) {
     
    console.log("[webhook] partial submission, CAPI skipped", {
      lead_id: body.form_response?.hidden?.lead_id,
      marker,
    });
    return Response.json({ ok: true, skipped: "partial" });
  }

  try {
    const fr = body.form_response ?? {};
    const token = fr.token;
    const answers = fr.answers ?? [];
    const hidden = fr.hidden ?? {};

    if (token && seenTokens.has(token)) {
      return Response.json({ ok: true, skipped: "duplicate" });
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
        { fallbackEventId: eventId, lead_id: hidden.lead_id }
      );
    }

    const landing = hidden.landing_path?.startsWith("/") ? hidden.landing_path : "/";
    const em = sha256(email);
    const ph = sha256(phone);
    const fn = sha256(firstName);
    const ln = sha256(lastName);
    const ext = sha256(hidden.lead_id);

    const result = await sendCapiEvent({
      event_name: "Lead",
      event_id: eventId,
      event_source_url: `${siteUrl().replace(/\/$/, "")}${landing}`,
      user_data: {
        em: em ? [em] : undefined,
        ph: ph ? [ph] : undefined,
        fn: fn ? [fn] : undefined,
        ln: ln ? [ln] : undefined,
        external_id: ext ? [ext] : undefined,
        fbp: hidden.fbp || undefined,
        fbc: hidden.fbc || undefined,
        // No client_ip_address: this request comes from Typeform's servers.
        client_user_agent: fr.metadata?.user_agent,
      },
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
        reason: result.reason,
        retryable: result.retryable,
        event_id: eventId,
        lead_id: hidden.lead_id,
        token,
      });
      if (result.retryable) return new Response("capi send failed, retry", { status: 503 });
    }

    if (!result.ok) return Response.json({ ok: false, capi: false, reason: result.reason });

    if (token) rememberToken(token);
    return Response.json({ ok: true, capi: true });
  } catch (err) {
     
    console.error("[webhook] unhandled error, returning 503 for retry", err);
    return new Response("unhandled error", { status: 503 });
  }
}
