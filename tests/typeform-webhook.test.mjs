// End-to-end tests for the Typeform webhook against the production build.
// Meta is left unconfigured on purpose: an accepted submission then answers
// 200 {ok:false, capi:false, reason:"missing config", form, event_id,
// event_source_url}, which is enough to prove the signature check, the
// two-form gate and the event_id / landing_path round trip.
//
//   npm test          (pretest runs `next build`)
//
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHmac } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const PORT = 3136;
const SECRET = "typeform-test-secret";

// NEXT_PUBLIC_* ids present at `next build` are inlined into the server
// bundle and the runtime env is ignored for them, so if .env.local sets a
// form id the test must use THAT value; otherwise the ids below are read at
// runtime from the env passed to `next start`.
const envFile = resolve(process.cwd(), ".env.local");
if (existsSync(envFile)) {
  try {
    process.loadEnvFile(envFile);
  } catch {
    /* unreadable .env.local */
  }
}
const VSL_ID = process.env.NEXT_PUBLIC_TYPEFORM_ID || "tfVslTestForm";
const BIO_ID = process.env.NEXT_PUBLIC_TYPEFORM_ID_BIO || "tfBioTestForm";
assert.notEqual(VSL_ID, BIO_ID, "the two form ids must differ");
// Same rule for the origin behind event_source_url (lib/site-url.ts).
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://apply.example.test";
const ORIGIN = SITE_URL.replace(/\/$/, "");

/* ── app under test ──────────────────────────────────────────────────────── */

function startApp(port, env) {
  return spawn("node_modules/.bin/next", ["start", "-p", String(port)], {
    env: { ...process.env, NEXT_PUBLIC_META_PIXEL_ID: "", META_CAPI_TOKEN: "", NEXT_PUBLIC_SITE_URL: SITE_URL, ...env },
    stdio: ["ignore", "ignore", "inherit"],
  });
}
async function waitFor(url, ms = 30000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    try { const r = await fetch(url, { method: "POST" }); if (r.status === 401) return; } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`app did not start on ${url}`);
}

let app;
before(async () => {
  app = startApp(PORT, { TYPEFORM_WEBHOOK_SECRET: SECRET, NEXT_PUBLIC_TYPEFORM_ID: VSL_ID, NEXT_PUBLIC_TYPEFORM_ID_BIO: BIO_ID });
  await waitFor(`http://localhost:${PORT}/api/webhooks/typeform`);
});
after(() => app?.kill());

/* ── helpers ─────────────────────────────────────────────────────────────── */

const fixture = JSON.parse(readFileSync(new URL("../__fixtures__/typeform-webhook.json", import.meta.url), "utf8"));
let n = 0;
function submission({ formId = VSL_ID, hidden = {}, mutate } = {}) {
  const d = structuredClone(fixture);
  d.form_response.form_id = formId;
  d.form_response.token = `tok_${++n}`;
  Object.assign(d.form_response.hidden, hidden);
  mutate?.(d);
  return JSON.stringify(d);
}
const bioSubmission = ({ hidden = {}, ...rest } = {}) =>
  submission({ formId: BIO_ID, hidden: { cta_source: "ig_bio", landing_path: "/bio", ...hidden }, ...rest });
function sign(body, secret = SECRET) {
  return { "typeform-signature": "sha256=" + createHmac("sha256", secret).update(body).digest("base64") };
}
async function post(body, { headers = sign(body) } = {}) {
  const r = await fetch(`http://localhost:${PORT}/api/webhooks/typeform`, { method: "POST", headers: { "content-type": "application/json", ...headers }, body });
  const text = await r.text();
  let json = null;
  try { json = JSON.parse(text); } catch {}
  return { status: r.status, json, text };
}

/* ── tests ───────────────────────────────────────────────────────────────── */

describe("signature (one secret for both forms)", () => {
  it("401 unsigned", async () => assert.equal((await post(submission(), { headers: {} })).status, 401));
  it("401 signed with another secret, VSL form", async () => {
    const body = submission();
    assert.equal((await post(body, { headers: sign(body, "wrong") })).status, 401);
  });
  it("401 signed with another secret, bio form", async () => {
    const body = bioSubmission();
    assert.equal((await post(body, { headers: sign(body, "wrong") })).status, 401);
  });
  it("401 when the body was altered after signing", async () => {
    const body = submission();
    const h = sign(body);
    assert.equal((await post(body.replace("tok_", "tok-"), { headers: h })).status, 401);
  });
  it("400 on authenticated but unparseable JSON", async () => {
    assert.equal((await post("{not json")).status, 400);
  });
});

describe("form gate", () => {
  it("accepts the VSL form and says so", async () => {
    const r = await post(submission());
    assert.equal(r.status, 200);
    assert.equal(r.json.form, "vsl");
  });
  it("accepts the bio form and says so", async () => {
    const r = await post(bioSubmission());
    assert.equal(r.status, 200);
    assert.equal(r.json.form, "bio");
  });
  it("skips any other form id with 200", async () => {
    assert.deepEqual((await post(submission({ formId: "SOMEOTHERFORM" }))).json, { ok: true, skipped: "unknown_form" });
  });
  it("skips the fixture's placeholder form id", async () => {
    assert.deepEqual((await post(JSON.stringify(fixture))).json, { ok: true, skipped: "unknown_form" });
  });
  it("skips an empty form id (never matches an unset id)", async () => {
    assert.deepEqual((await post(submission({ formId: "" }))).json, { ok: true, skipped: "unknown_form" });
  });
  it("skips a body with no form_response", async () => {
    assert.deepEqual((await post(JSON.stringify({ event_type: "form_response" }))).json, { ok: true, skipped: "unknown_form" });
  });
  it("gates BEFORE the partial check: a partial from a foreign form is unknown_form", async () => {
    const body = submission({ formId: "SOMEOTHERFORM", mutate: (d) => { d.event_type = "form_response_partial"; } });
    assert.deepEqual((await post(body)).json, { ok: true, skipped: "unknown_form" });
  });
});

describe("routes (production build)", () => {
  const get = async (path) => {
    const r = await fetch(`http://localhost:${PORT}${path}`);
    return { status: r.status, html: await r.text() };
  };
  const NOINDEX = /name="robots" content="noindex, nofollow"/;
  it("/ renders the VSL frame and is indexable", async () => {
    const { status, html } = await get("/");
    assert.equal(status, 200);
    assert.match(html, /id="vsl-frame"/);
    assert.doesNotMatch(html, NOINDEX);
  });
  describe("/bio", () => {
    let html;
    before(async () => {
      const r = await get("/bio");
      assert.equal(r.status, 200);
      html = r.html;
    });
    it("nav: wordmark, Approach + Community anchors, an Apply now button", () => {
      assert.match(html, /Quant<span class="text-gold">Farming<\/span>/);
      assert.match(html, /<a href="#approach"[^>]*>Approach<\/a>/);
      assert.match(html, /<a href="#community"[^>]*>Community<\/a>/);
      assert.doesNotMatch(html, /Performance|Resources/);
    });
    it("hero: headline, two-line subhead with the accent word, CTA block, microcopy, US30 card", () => {
      assert.match(html, /Trading is hard when you’re doing it alone\./);
      assert.match(html, /Rules-based systematic trading\. Weekly accountability\.<br\/>A community of traders growing <span class="[^"]*text-accent[^"]*">together\.<\/span>/);
      assert.match(html, /id="bio-cta"/);
      assert.match(html, /Limited spots\. Next cohort starts soon\./);
      assert.match(html, />US30</);
      assert.doesNotMatch(html, /US30[\s\S]{0,600}[+-]?\d+(\.\d+)?%/, "no fabricated percentage near the chart card");
    });
    it("two Apply now buttons, both wired to the bio form", () => {
      const buttons = html.match(/<button[^>]*>Apply now/g) ?? [];
      assert.equal(buttons.length, 2);
    });
    it("#approach: the three feature cards", () => {
      assert.match(html, /<section id="approach"/);
      for (const title of ["Rules-based systematic trading", "Weekly accountability", "Trader community"]) {
        assert.match(html, new RegExp(`<h3[^>]*>${title}</h3>`));
      }
      assert.match(html, /Proven strategies\. Clear rules\. Remove emotion\. Trade with structure\./);
      assert.match(html, /Stay consistent with weekly check-ins, performance reviews, and real accountability\./);
      assert.match(html, /Connect\. Share\. Grow\. Surround yourself with serious traders on the same path\./);
    });
    it("#community: HQ strip", () => {
      assert.match(html, /<section id="community"/);
      assert.match(html, /QuantFarming HQ · Scottsdale, Arizona/);
      assert.match(html, /A community built in the desert\. Focused on discipline, consistency, and long-term growth\./);
    });
    it("footer: Terms, Privacy, the Algo Trades LLC disclaimer", () => {
      assert.match(html, /href="\/terms"/);
      assert.match(html, /href="\/privacy"/);
      assert.match(html, /Algo Trades LLC/);
      assert.match(html, /Educational content only\. Not financial advice/);
    });
    it("no VSL frame, no video, no team section, no em dashes, noindex", () => {
      assert.doesNotMatch(html, /vsl-frame|vidalytics|<video/i);
      assert.doesNotMatch(html, /Meet the team/i);
      assert.doesNotMatch(html, /—/);
      assert.match(html, NOINDEX);
    });
  });
  it("/bio/thank-you: same copy as /thank-you, no video, noindex", async () => {
    const a = await get("/thank-you");
    const b = await get("/bio/thank-you");
    assert.equal(a.status, 200);
    assert.equal(b.status, 200);
    for (const { html } of [a, b]) {
      assert.match(html, /Application received\. Our team will reach out shortly\./);
      assert.match(html, /Every application is reviewed individually\. Keep an eye on your inbox and your phone\. The call may come from a number you don’t recognize\./);
      assert.doesNotMatch(html, /vsl-frame|vidalytics|While you wait/i);
      assert.match(html, NOINDEX);
    }
  });
});

describe("partials, per form", () => {
  it("VSL partial is skipped with the form named", async () => {
    const body = submission({ mutate: (d) => { d.form_response.response_type = "partial"; } });
    assert.deepEqual((await post(body)).json, { ok: true, skipped: "partial", form: "vsl" });
  });
  it("bio partial is skipped with the form named", async () => {
    const body = bioSubmission({ mutate: (d) => { delete d.form_response.submitted_at; } });
    assert.deepEqual((await post(body)).json, { ok: true, skipped: "partial", form: "bio" });
  });
});

describe("Lead relay (Meta unconfigured: decided, not sent)", () => {
  it("VSL: 200, capi false with reason, hidden event_id carried, event_source_url from landing_path", async () => {
    const r = await post(submission());
    assert.equal(r.status, 200);
    assert.equal(r.json.ok, false);
    assert.equal(r.json.capi, false);
    assert.equal(r.json.reason, "missing config");
    assert.equal(r.json.form, "vsl");
    assert.equal(r.json.event_id, fixture.form_response.hidden.event_id);
    assert.equal(r.json.event_source_url, ORIGIN + fixture.form_response.hidden.landing_path);
  });
  it("bio: event_source_url is the forced /bio landing_path", async () => {
    const r = await post(bioSubmission({ hidden: { event_id: "bio-event-id-0001" } }));
    assert.equal(r.json.form, "bio");
    assert.equal(r.json.event_id, "bio-event-id-0001");
    assert.equal(r.json.event_source_url, `${ORIGIN}/bio`);
  });
  it("falls back to tf_<token> when the hidden event_id is missing", async () => {
    const r = await post(submission({ hidden: { event_id: "" }, mutate: (d) => { d.form_response.token = "tok_fallback"; } }));
    assert.equal(r.json.event_id, "tf_tok_fallback");
  });
  it("a landing_path that is not a path falls back to /", async () => {
    const r = await post(submission({ hidden: { landing_path: "javascript:alert(1)" } }));
    assert.equal(r.json.event_source_url, `${ORIGIN}/`);
  });
});
