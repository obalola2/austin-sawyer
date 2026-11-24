// End-to-end tests for the Typeform webhook against the production build.
// Meta is left unconfigured on purpose: an accepted submission then answers
// 200 {ok:false, capi:false, reason:"missing config", form, event_id,
// event_source_url}, which is enough to prove the signature check, the
// four-form gate and the event_id / landing_path round trip. The same server
// is also used to GET every page route, incl. /webinar and its calendar file,
// /demo, /demo/thank-you, /disclosures and the factsheet.
//
//   npm test          (pretest runs `next build`)
//
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHmac } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { DEMO } from "../data/demo.ts";
import { WEBINAR } from "../data/webinar.ts";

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
const WEBINAR_ID = process.env.NEXT_PUBLIC_TYPEFORM_ID_WEBINAR || "tfWebinarTestForm";
const DEMO_ID = process.env.NEXT_PUBLIC_TYPEFORM_ID_DEMO || "tfDemoTestForm";
assert.equal(new Set([VSL_ID, BIO_ID, WEBINAR_ID, DEMO_ID]).size, 4, "the four form ids must differ");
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
  app = startApp(PORT, { TYPEFORM_WEBHOOK_SECRET: SECRET, NEXT_PUBLIC_TYPEFORM_ID: VSL_ID, NEXT_PUBLIC_TYPEFORM_ID_BIO: BIO_ID, NEXT_PUBLIC_TYPEFORM_ID_WEBINAR: WEBINAR_ID, NEXT_PUBLIC_TYPEFORM_ID_DEMO: DEMO_ID });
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
const webinarSubmission = ({ hidden = {}, ...rest } = {}) =>
  submission({ formId: WEBINAR_ID, hidden: { cta_source: "webinar", landing_path: "/webinar", ...hidden }, ...rest });
const demoSubmission = ({ hidden = {}, ...rest } = {}) =>
  submission({ formId: DEMO_ID, hidden: { cta_source: "demo", landing_path: "/demo", ...hidden }, ...rest });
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
  it("accepts the webinar form and says so", async () => {
    const r = await post(webinarSubmission());
    assert.equal(r.status, 200);
    assert.equal(r.json.form, "webinar");
  });
  it("401 for the webinar form signed with another secret (same shared secret)", async () => {
    const body = webinarSubmission();
    assert.equal((await post(body, { headers: sign(body, "wrong") })).status, 401);
  });
  it("accepts the demo form and says so", async () => {
    const r = await post(demoSubmission());
    assert.equal(r.status, 200);
    assert.equal(r.json.form, "demo");
  });
  it("401 for the demo form signed with another secret (same shared secret)", async () => {
    const body = demoSubmission();
    assert.equal((await post(body, { headers: sign(body, "wrong") })).status, 401);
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
    it("hero: headline, two-line subhead with the accent word, CTA block, no microcopy, US30 card", () => {
      assert.match(html, /Trading is hard when you’re doing it alone\./);
      assert.match(html, /Rules-based systematic trading\. Weekly accountability\.<br\/>A community of traders growing <span class="[^"]*text-accent[^"]*">together\.<\/span>/);
      assert.match(html, /id="bio-cta"/);
      assert.doesNotMatch(html, /Limited spots/);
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
  describe("/webinar", () => {
    // React escapes text and splits adjacent text nodes with <!-- -->.
    const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");
    const has = (html, text, msg) => assert.ok(html.includes(esc(text)), msg ?? `missing: ${text}`);
    const count = (html, re) => (html.match(re) ?? []).length;
    let html;
    before(async () => {
      const r = await get("/webinar");
      assert.equal(r.status, 200);
      html = r.html.replaceAll("<!-- -->", "");
    });
    it("nav: wordmark, pulsing red-dot Live pill with the date, Save my seat", () => {
      assert.match(html, /Quant<span class="text-gold">Farming<\/span>/);
      assert.match(html, /<header class="site-nav webinar-nav">[\s\S]*?class="rec-dot"[\s\S]*?Live · <\/span>Nov 24[\s\S]*?<button[^>]*btn-pill--outline[^>]*>Save my seat[\s\S]*?<\/header>/);
    });
    it("announcement line above the nav: Black Friday · Free live training, Tue Nov 24", () => {
      assert.equal(WEBINAR.eyebrow, "Black Friday · Free live training");
      assert.match(html, /<p data-announce=""[^>]*>[\s\S]*?Black Friday · Free live training, Tue Nov 24<\/span><\/p><header/);
    });
    it("hero, in order: video, date line, countdown, h1 with the accent word in blue, sub, CTA with microcopy", () => {
      const sec = html.match(/<section data-section="hero"[\s\S]*?<\/section>/)[0];
      assert.equal(WEBINAR.systemName, "[SYSTEM NAME]", "placeholder until Sawyer names the method");
      const h1 = `>See the ${esc(WEBINAR.systemName)} <span class="text-accent">live</span>: the rules-based system QuantFarming traders run without watching charts all day.</h1>`;
      const marks = ['id="vsl-frame"', esc("Tuesday, November 24 · [TIME] ET · Online, free"), "data-countdown", h1, esc(WEBINAR.sub), 'id="hero-cta"', "<button", "Free to attend · Live only"];
      let at = -1;
      for (const m of marks) {
        const i = sec.indexOf(m, at + 1);
        assert.ok(i > at, `hero order: ${m}`);
        at = i;
      }
    });
    it("proof bar directly under the hero: the placeholder line and the inline disclaimer", () => {
      const sec = html.match(/<\/section><section data-section="proofbar"[\s\S]*?<\/section>/);
      assert.ok(sec, "proof bar follows the hero");
      assert.equal(WEBINAR.proofBar.line, "[PROOF LINE]", "placeholder: no invented figure");
      assert.match(sec[0], /<span data-proof-line=""[^>]*>\[PROOF LINE\]<\/span>/);
      assert.ok(sec[0].includes("Results are not typical. Most traders lose money."));
    });
    it("results section: off the page until its image is set", () => {
      assert.equal(WEBINAR.results.image.src, "");
      assert.doesNotMatch(html, /data-section="results"/);
      assert.ok(!html.includes(esc(WEBINAR.results.heading)));
      assert.equal(WEBINAR.results.disclaimer, WEBINAR.disclaimer);
    });
    it("the weekday is derived from startsAt (Nov 24, 2026 is a Tuesday)", () => {
      assert.doesNotMatch(html, /Monday|Mon, /);
      has(html, "Tuesday, Nov 24 at [TIME] ET, and then it’s gone");
    });
    it("countdown renders twice (hero + urgency close): four cells each, placeholders until the client clock runs", () => {
      const timers = html.match(/<div role="timer"[^>]*data-countdown=""[^>]*>([\s\S]*?)<\/div><\/div>/g) ?? [];
      assert.equal(timers.length, 2);
      for (const timer of timers) {
        assert.equal(count(timer, /class="count-cell"/g), 4);
        for (const unit of ["days", "hrs", "min", "sec"]) assert.match(timer, new RegExp(`<small>${unit}</small>`));
        assert.equal(count(timer, />--<\/b>/g), 4);
      }
      const final = html.slice(html.indexOf('data-section="final"'));
      assert.match(final, /data-countdown=""/, "the second countdown is in the final section");
    });
    it("five Save my seat buttons (nav, hero, mid, final, sticky); microcopy under hero, mid and final only", () => {
      assert.equal(count(html, /<button[^>]*>Save my seat/g), 5);
      assert.equal(WEBINAR.ctaMicrocopy, "Free to attend · Live only");
      assert.equal(count(html, /<\/button><p data-cta-microcopy=""[^>]*>Free to attend · Live only<\/p>/g), 3);
      const nav = html.match(/<header[\s\S]*?<\/header>/)[0];
      assert.doesNotMatch(nav, /Free to attend/);
      assert.doesNotMatch(html, /#register|<form/, "no inline registration form");
    });
    it("sticky bar: after the footer, hidden and inert until the hero CTA scrolls away, date left and button right", () => {
      const bar = html.match(/<div data-sticky-cta=""[^>]*>[\s\S]*?<\/button>/);
      assert.ok(bar, "sticky bar present");
      assert.match(bar[0], /^<div data-sticky-cta="" data-shown="false" inert=""/);
      assert.match(bar[0], />Tue Nov 24 · \[TIME\] ET<\/p><button[^>]*btn-pill[^>]*>Save my seat<\/button>$/);
      assert.ok(html.indexOf("data-sticky-cta") > html.indexOf("</footer>"));
      assert.match(html, /<\/footer><div aria-hidden="true" class="sticky-cta-spacer">/);
    });
    it("who it is for: both columns with 4 bullets each, then a CTA", () => {
      const sec = html.match(/<section data-section="fit"[\s\S]*?<\/section>/)[0];
      assert.match(sec, /<h2[^>]*>Read both sides before you decide\.<\/h2>/);
      assert.match(sec, /<h3[^>]*>Take a seat if<\/h3>/);
      assert.match(sec, /<h3[^>]*>Skip this one if<\/h3>/);
      for (const side of [WEBINAR.fit.yes, WEBINAR.fit.no]) {
        assert.equal(side.bullets.length, 4);
        for (const b of side.bullets) has(sec, b);
      }
      assert.equal(count(sec, /<li/g), 8);
      assert.ok(sec.indexOf("<button") > sec.indexOf("Skip this one if"), "CTA under the columns");
    });
    it("Most traders lose money: in the proof bar and the footer disclaimer, not under the stat tiles", () => {
      assert.doesNotMatch(html, /data-risk-line/);
      const stats = html.match(/<section data-section="stats"[\s\S]*?<\/section>/)[0];
      assert.doesNotMatch(stats, /Most traders lose money/);
      const bar = html.match(/<section data-section="proofbar"[\s\S]*?<\/section>/)[0];
      assert.match(bar, /Most traders lose money\./);
      const footer = html.match(/<footer[\s\S]*?<\/footer>/)[0];
      assert.match(footer, /Trading involves substantial risk of loss\.\s+Most traders lose money\.\s+Past performance/);
    });
    it("sections in order: hero, proof bar, host, results stats, fit, disclaimer, what to expect, members, offer, final, footer", () => {
      const order = [...html.matchAll(/data-section="([a-z]+)"/g)].map((m) => m[1]);
      assert.deepEqual(order, ["hero", "proofbar", "host", "stats", "fit", "disclaimer", "learn", "proof", "offer", "final"]);
      assert.ok(html.indexOf("<footer") > html.indexOf('data-section="final"'));
      assert.ok(html.indexOf("data-announce") < html.indexOf("<header"));
    });
    it("our results, out in the open: 4 stat tiles in gold; the top-results list stays off until its 3 rows are filled", () => {
      const sec = html.match(/<section data-section="stats"[\s\S]*?<\/section>/)[0];
      assert.match(sec, /<h2[^>]*>Our results, out in the open\.<\/h2>/);
      has(sec, WEBINAR.track.intro);
      assert.equal(WEBINAR.track.stats.length, 4);
      assert.equal(count(sec, /data-stat=""/g), 4);
      for (const s of WEBINAR.track.stats) {
        const cell = sec.match(new RegExp(`<b class="([^"]*)">${esc(s.value).replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}</b>`));
        assert.ok(cell, `stat value: ${s.value}`);
        assert.match(cell[1], /text-gold/);
        has(sec, s.label);
      }
      assert.equal(WEBINAR.track.top.rows.length, 3);
      assert.ok(WEBINAR.track.top.rows.every((r) => r.label === "" && r.result === ""), "top results ship empty");
      assert.doesNotMatch(html, /data-top-results/);
      assert.ok(!html.includes(esc(WEBINAR.track.top.heading)));
    });
    it("disclaimer block between the fit CTA and what to expect", () => {
      const sec = html.match(/<section data-section="disclaimer"[\s\S]*?<\/section>/)[0];
      assert.equal(count(html, /data-disclaimer=""/g), 1);
      has(sec, WEBINAR.disclaimer);
      assert.match(WEBINAR.disclaimer, /not typical[\s\S]*risk of loss[\s\S]*most traders lose money[\s\S]*Past performance/);
    });
    it("what to expect inside the livestream: 4 modules", () => {
      const sec = html.match(/<section data-section="learn"[\s\S]*?<\/section>/)[0];
      assert.match(sec, /<h2[^>]*>What to expect inside the livestream\.<\/h2>/);
      assert.equal(WEBINAR.learn.cards.length, 4);
      assert.equal(count(sec, /data-learn-card=""/g), 4);
      for (const c of WEBINAR.learn.cards) { has(sec, c.title); has(sec, c.body); }
    });
    it("host: photo slot, large pull quote, Hosted by Sawyer, name, role, bio", () => {
      const sec = html.match(/<section data-section="host"[\s\S]*?<\/section>/)[0];
      assert.match(sec, /<p class="[^"]*mono-label[^"]*">Hosted by Sawyer<\/p>/);
      assert.ok(sec.includes(`<blockquote class="font-display`), "pull quote in the display face");
      has(sec, `“${WEBINAR.host.quote}”`);
      assert.ok(sec.indexOf("[HEADSHOT]") < sec.indexOf("<blockquote"), "photo first");
      has(sec, WEBINAR.host.name);
      has(sec, WEBINAR.host.role);
      has(sec, WEBINAR.host.bio);
    });
    it("members proof: 3 testimonials", () => {
      assert.equal(WEBINAR.proof.heading, "Members who’ve been in the room.");
      has(html, WEBINAR.proof.heading);
      assert.equal(WEBINAR.proof.testimonials.length, 3);
      assert.equal(count(html, /data-testimonial=""/g), 3);
      for (const t of WEBINAR.proof.testimonials) { has(html, t.quote); has(html, t.name); }
    });
    it("members proof: 3 screenshot slots under the testimonials, then the results disclaimer", () => {
      const sec = html.match(/<section data-section="proof"[\s\S]*?<\/section>/)[0];
      assert.equal(WEBINAR.proof.screenshots.length, 3);
      assert.equal(count(sec, /data-screenshot=""/g), 3);
      assert.ok(sec.indexOf('data-screenshot=""') > sec.lastIndexOf('data-testimonial=""'));
      const line = "Testimonials are from members. Results vary. Nothing here is a promise of profit.";
      assert.ok(sec.indexOf(line) > sec.lastIndexOf('data-screenshot=""'), "disclaimer under the grid");
    });
    it("offer, between members and the urgency close: the big gold $1,000 OFF, deadline and terms", () => {
      const sec = html.match(/<section data-section="offer"[\s\S]*?<\/section>/)[0];
      assert.match(sec, /<span class="[^"]*text-gold[^"]*">\$1,000 OFF<\/span>/);
      has(sec, "Black Friday · attendees only");
      has(sec, "$1,000 off the QuantFarming program, live on the call.");
      has(sec, WEBINAR.offer.terms);
      assert.match(WEBINAR.offer.terms, /\[DEADLINE\]/);
      has(sec, "Closes [DEADLINE]");
    });
    it("no dollar-return claims: the offer's discount is the only $ on the page or in the data file", () => {
      const text = (h) => h.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
      const offerHtml = html.match(/<section data-section="offer"[\s\S]*?<\/section>/)[0];
      assert.doesNotMatch(text(html.replace(offerHtml, "")), /\$/, "dollar sign outside the offer block");
      // Inside the offer: every $ is the discount amount, never a return.
      const offerText = text(offerHtml);
      assert.deepEqual([...new Set(offerText.match(/\$[\d,.]+[kKmM]?/g))], [WEBINAR.offer.amount]);
      assert.equal(offerText.match(/\$/g).length, 2, "the heading and the big OFF figure");
      assert.doesNotMatch(offerText, /gain|profit|return|made|earn|grew|growth|→|->/i);
      const { offer, ...rest } = WEBINAR;
      assert.doesNotMatch(JSON.stringify(rest), /\$/, "dollar sign in data/webinar.ts outside offer");
      assert.ok(offer.heading.includes(`${offer.amount} off`));
    });
    it("urgency close and the existing footer", () => {
      const sec = html.match(/<section data-section="final"[\s\S]*?<\/section>/)[0];
      assert.ok(sec.includes("The session streams once. The replay is not guaranteed. Register or miss it."));
      assert.match(sec, /<button[^>]*>Save my seat/);
      assert.ok(sec.includes("Join link sent by email and text."));
      assert.ok(sec.indexOf("data-countdown") < sec.indexOf("<button"), "countdown above the button");
      assert.match(html, /href="\/terms"/);
      assert.match(html, /href="\/privacy"/);
      assert.match(html, /Algo Trades LLC/);
    });
    it("no team section, no em dashes, noindex", () => {
      assert.doesNotMatch(html, /Meet the team/i);
      assert.doesNotMatch(html, /—/);
      assert.match(html, NOINDEX);
    });
  });
  describe("/webinar/thank-you", () => {
    let html;
    before(async () => {
      const r = await get("/webinar/thank-you");
      assert.equal(r.status, 200);
      html = r.html.replaceAll("<!-- -->", "");
    });
    it("You're registered, the date and time, the reminder line", () => {
      assert.match(html, /<h1[^>]*>You’re registered\.<\/h1>/);
      assert.ok(html.includes("Tuesday, November 24 · [TIME] ET"));
      assert.ok(html.includes("Check your phone and inbox for the reminder."));
    });
    it("Add to calendar: a Google link and the .ics download, both from data/webinar.ts", () => {
      const g = html.match(/href="(https:\/\/calendar\.google\.com\/calendar\/render\?[^"]+)"/);
      assert.ok(g, "google link");
      const q = new URL(g[1].replaceAll("&amp;", "&")).searchParams;
      assert.equal(q.get("action"), "TEMPLATE");
      assert.equal(q.get("text"), WEBINAR.calendar.title);
      const iso = (s) => `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 11)}:${s.slice(11, 13)}:${s.slice(13)}`;
      const [from, to] = q.get("dates").split("/").map((s) => Date.parse(iso(s)));
      assert.equal(from, Date.parse(WEBINAR.startsAt));
      assert.equal(to - from, WEBINAR.durationMinutes * 60_000);
      assert.match(html, /<a href="\/webinar\/calendar\.ics" download="[^"]+\.ics"/);
    });
    it("While you wait block with the video frame; no CTA, no em dashes, noindex", () => {
      assert.match(html, /While you wait/);
      assert.match(html, /id="vsl-frame"/);
      assert.doesNotMatch(html, /<button/);
      assert.doesNotMatch(html, /—/);
      assert.match(html, NOINDEX);
    });
  });
  it("/webinar/calendar.ics: a valid single event at the configured start", async () => {
    const r = await fetch(`http://localhost:${PORT}/webinar/calendar.ics`);
    assert.equal(r.status, 200);
    assert.match(r.headers.get("content-type"), /^text\/calendar/);
    assert.match(r.headers.get("content-disposition"), /attachment; filename=".+\.ics"/);
    assert.match(r.headers.get("x-robots-tag"), /noindex/);
    const ics = await r.text();
    const unfolded = ics.replace(/\r\n /g, "");
    assert.match(unfolded, /^BEGIN:VCALENDAR\r\n[\s\S]*END:VCALENDAR\r\n$/);
    assert.equal((unfolded.match(/BEGIN:VEVENT/g) ?? []).length, 1);
    const stamp = new Date(WEBINAR.startsAt).toISOString().replace(/[-:]/g, "").replace(".000", "");
    assert.ok(unfolded.includes(`DTSTART:${stamp}\r\n`), `DTSTART:${stamp}`);
    assert.match(unfolded, /\r\nUID:webinar-[0-9TZ]+@[^\r]+\r\n/);
    for (const line of ics.split("\r\n")) assert.ok(Buffer.byteLength(line) <= 75, `line too long: ${line}`);
  });
  describe("/demo", () => {
    // React escapes text and splits adjacent text nodes with <!-- -->.
    const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");
    const has = (h, t, msg) => assert.ok(h.includes(esc(t)), msg ?? `missing: ${t}`);
    const text = (h) => h.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ");
    const section = (name) => html.match(new RegExp(`<section[^>]*data-section="${name}"[\\s\\S]*?</section>`))?.[0];
    let html;
    before(async () => {
      const r = await get("/demo");
      assert.equal(r.status, 200);
      html = r.html.replaceAll("<!-- -->", "");
    });
    it("its own cream theme: the .demo wrapper, none of the dark site chrome", () => {
      assert.match(html, /<div class="[^"]*\bdemo\b[^"]*">/);
      assert.doesNotMatch(html, /site-nav|hero-glow|btn-pill|btn-primary|text-gold|text-accent/);
      assert.match(html, /name="theme-color" content="#F6F3EC"/);
    });
    it("press strip, broker logo grid and guarantee ship OFF (data unset)", () => {
      assert.equal(DEMO.press.logos.length, 0);
      assert.equal(DEMO.ownership.logos.length, 0);
      assert.equal(DEMO.guarantee, null);
      assert.doesNotMatch(html, /data-section="press"|As Featured In/);
      assert.doesNotMatch(html, /data-logo-grid/);
      assert.doesNotMatch(html, /data-section="guarantee"|d-guarantee/);
    });
    it("social proof row, then the h1 with the italic second half", () => {
      assert.equal(DEMO.social.count, "[XXX]+ Traders");
      has(html, DEMO.social.count);
      has(html, "In the community");
      const h1 = `<h1 id="demo-hero" class="d-h1">What If You Could Run Nine Fully Automated Trading Strategies Across Four Markets... <em>Without Picking Trades, Watching Charts, or Predicting the Market?</em></h1>`;
      assert.ok(html.includes(h1), "h1");
      assert.equal((html.match(/<h1/g) ?? []).length, 1);
      assert.ok(html.indexOf('data-section="social"') < html.indexOf("<h1"));
    });
    it("three stat tiles, no performance figure", () => {
      const strip = html.match(/<dl data-section="stats"[\s\S]*?<\/dl>/)[0];
      const cells = [...strip.matchAll(/<dd class="d-stat-value">([^<]*)<\/dd><dt class="d-stat-label">([^<]*)<\/dt>/g)].map((m) => [m[1], m[2]]);
      assert.deepEqual(cells, [
        ["9", "FULLY AUTOMATED STRATEGIES"],
        ["4", "MARKETS TRADED"],
        ["Your Name", "CAPITAL STAYS IN YOUR OWN ACCOUNT"],
      ]);
    });
    it("Step 1 bar with the video frame under it", () => {
      const sec = section("step-1");
      assert.match(sec, /<span class="d-steppill">STEP 1<\/span><h2[^>]*>Watch the Video Below<\/h2>/);
      assert.match(sec, /id="vsl-frame"/);
      assert.equal((html.match(/id="vsl-frame"/g) ?? []).length, 1);
    });
    it("Step 2 (#apply): bar, what the call covers, the inline form column, the consent line", () => {
      const sec = section("step-2");
      assert.match(sec, /^<section id="apply"/);
      assert.match(sec, /<span class="d-steppill">STEP 2<\/span><h2[^>]*>Complete a Short Application &amp; Book Your Call<\/h2>/);
      has(sec, "QuantFarming · Application");
      assert.equal(DEMO.step2.bullets.length, 4);
      for (const b of DEMO.step2.bullets) assert.ok(sec.includes(`<li>${esc(b)}</li>`), `bullet: ${b}`);
      has(sec, "Ask us anything, no question is off limits");
      // Inline, never a popup button. The id is inlined at build, so the
      // column is either the live mount point or the unset notice.
      assert.match(sec, /data-demo-form="(inline|unset)"/);
      assert.doesNotMatch(sec, /<button/);
      assert.match(sec, /<p data-consent=""[^>]*>By entering your information, you consent to your data being saved under our <a href="\/terms">Terms<\/a> and <a href="\/privacy">Privacy Policy<\/a>\.<\/p>/);
      assert.ok(sec.indexOf("data-demo-form") < sec.indexOf("data-consent"), "consent under the form");
    });
    it("01 · ACCOUNT OWNERSHIP & CONTROL: heading, body, note card, no SIPC claim", () => {
      const sec = section("ownership");
      has(sec, "01 · ACCOUNT OWNERSHIP & CONTROL");
      assert.ok(sec.includes("Your Capital Stays in Your Name. <em>In Your Own Brokerage Account.</em></h2>"));
      has(sec, "The technology connects to your broker to execute trades only. Your funds remain in your own account, never pooled, never in our custody, and never withdrawable by us.");
      assert.match(sec, /<p data-note=""[^>]*>You choose the broker\. Logos are trademarks of their owners and do not imply endorsement\.<\/p>/);
      assert.doesNotMatch(html, /SIPC|FDIC|insured/i);
    });
    it("02 · WHAT'S INCLUDED: heading, body, the eight dash-list items", () => {
      const sec = section("included");
      has(sec, "02 · WHAT'S INCLUDED");
      assert.ok(sec.includes("Systematic Execution, Handled for You. <em>Your Account Stays Yours.</em></h2>"));
      has(sec, "We handle the technical setup so decisions follow a disciplined, rules-based process, reducing reliance on emotional decision-making.");
      assert.equal(DEMO.included.items.length, 8);
      const items = [...sec.matchAll(/<li>([^<]*)<\/li>/g)].map((m) => m[1]);
      assert.deepEqual(items, DEMO.included.items.map(esc));
      for (const placeholder of ["Setup within [X] hours", "Real-time performance dashboard [confirm]", "Dedicated coach [confirm]"]) has(sec, placeholder);
    });
    it("CTA band: label, heading, body, the gold link to #apply, the fine line", () => {
      const sec = section("cta");
      has(sec, "PRIVATE WALKTHROUGH");
      assert.ok(sec.includes("See the System <em>for Yourself.</em></h2>"));
      has(sec, "Complete a short application and choose a time for a one-on-one walkthrough of the strategies, the process, and how it runs inside your own brokerage account.");
      assert.match(sec, /<a href="#apply" data-cta="band" class="d-btn">Apply for a Private Walkthrough<svg/);
      has(sec, "No pressure to move your money. Trading involves risk.");
    });
    it("mobile sticky bar: one link to #apply, hidden and inert until scrolled", () => {
      const bar = html.match(/<div data-sticky-cta=""[\s\S]*?<\/div>/)[0];
      assert.match(bar, /data-shown="false"/);
      assert.match(bar, /\binert\b/);
      assert.match(bar, /<a href="#apply" data-cta="sticky" class="d-btn">Apply for a Private Walkthrough<\/a>/);
      assert.equal((html.match(/data-cta="/g) ?? []).length, 2, "band + sticky, nothing else");
    });
    it("footer: wordmark, publisher, the three links, Performance + General, the Meta line", () => {
      const footer = html.match(/<footer[\s\S]*?<\/footer>/)[0];
      assert.match(footer, /class="d-wordmark"[^>]*>Quant<span>Farming<\/span>/);
      has(footer, "Published by Algo Trades LLC");
      assert.match(footer, /<a href="\/terms">Terms<\/a><a href="\/privacy">Privacy<\/a><a href="\/disclosures">Full Disclosures<\/a>/);
      const t = text(footer);
      for (const phrase of [
        "hypothetical back-tested results",
        "not an actual trading record",
        "does not guarantee future results",
        "most traders lose money",
        "technology provider only",
        "not personalized financial",
        "not registered with any U.S. regulatory authority",
        "Consult a licensed professional",
        "This site is not part of Facebook or Meta.",
      ]) assert.ok(t.includes(phrase), `footer: ${phrase}`);
    });
    it("section order matches the reference page", () => {
      const order = ['data-section="social"', "<h1", 'data-section="stats"', 'data-section="step-1"', 'data-section="step-2"', 'data-section="ownership"', 'data-section="included"', 'data-section="cta"', "<footer", "data-sticky-cta"];
      let at = -1;
      for (const m of order) {
        const i = html.indexOf(m);
        assert.ok(i > at, `order: ${m}`);
        at = i;
      }
    });
    it("no dollar or percent sign outside the footer disclaimers, none in the data file", () => {
      const body = text(html.replace(/<footer[\s\S]*?<\/footer>/, ""));
      assert.doesNotMatch(body, /\$/, "dollar sign on /demo");
      assert.doesNotMatch(body, /%/, "percent sign on /demo");
      assert.doesNotMatch(body, /\b(CAGR|Sharpe|drawdown|annualized|per (year|month))\b/i, "performance wording on /demo");
      const { footer, ...rest } = DEMO;
      assert.doesNotMatch(JSON.stringify(rest), /[$%]/, "dollar or percent sign in data/demo.ts outside footer");
      assert.ok(footer.performance.length > 0);
    });
    it("no em dashes, noindex", () => {
      assert.doesNotMatch(html, /—/);
      assert.doesNotMatch(JSON.stringify(DEMO), /—/);
      assert.match(html, NOINDEX);
    });
  });
  describe("/demo/thank-you", () => {
    let html;
    before(async () => {
      const r = await get("/demo/thank-you");
      assert.equal(r.status, 200);
      html = r.html.replaceAll("<!-- -->", "");
    });
    it("Application received, and the team-will-call copy while no calendar is set", () => {
      assert.match(html, /<h1 class="d-h1">Application received\.<\/h1>/);
      assert.equal(DEMO.booking.calendarUrl, "");
      assert.match(html, /<p data-next-step="call"/);
      assert.ok(html.includes("will call you to schedule your private walkthrough"));
      assert.doesNotMatch(html, /<iframe|data-section="calendar"/);
    });
    it("factsheet block: the full PDF as a download, with the hypothetical disclaimer line", () => {
      const sec = html.match(/<section data-section="factsheet"[\s\S]*?<\/section>/)[0];
      assert.match(sec, /<a href="\/factsheet\.pdf" download="[^"]+\.pdf" class="d-btn">Download the factsheet \(PDF\)<\/a>/);
      assert.match(sec, /<p data-disclaimer=""[^>]*>Hypothetical back-tested performance, not an actual trading record\./);
      assert.ok(sec.includes("neither an indication nor a guarantee of future results"));
    });
    it("cream theme, the demo footer, no form, no video, no CTA, no em dashes, noindex", () => {
      assert.match(html, /<div class="[^"]*\bdemo\b[^"]*">/);
      assert.match(html, /href="\/disclosures"/);
      assert.doesNotMatch(html, /vsl-frame|vidalytics|data-demo-form|data-cta=|<button/i);
      assert.doesNotMatch(html, /—/);
      assert.match(html, NOINDEX);
    });
  });
  it("/factsheet.pdf: the whole file, served as a PDF, never indexed", async () => {
    const r = await fetch(`http://localhost:${PORT}/factsheet.pdf`);
    assert.equal(r.status, 200);
    assert.match(r.headers.get("content-type"), /^application\/pdf/);
    assert.match(r.headers.get("x-robots-tag"), /noindex/);
    const served = Buffer.from(await r.arrayBuffer());
    const onDisk = readFileSync(new URL("../public/factsheet.pdf", import.meta.url));
    assert.equal(served.subarray(0, 5).toString(), "%PDF-");
    assert.ok(served.equals(onDisk), "served bytes equal public/factsheet.pdf");
  });
  it("/disclosures: provider, no custody, not registered, hypothetical; cream theme, noindex", async () => {
    const { status, html } = await get("/disclosures");
    assert.equal(status, 200);
    assert.match(html, /<div class="[^"]*\bdemo\b[^"]*">/);
    for (const phrase of [
      "is a technology provider only",
      "We do not take custody of, hold, receive, control or have access to any client money",
      "do not exercise discretionary authority over any account",
      "We are not registered with",
      "Commodity Futures Trading Commission",
      "not an offer",
      "not an actual trading record",
      "HYPOTHETICAL PERFORMANCE RESULTS HAVE MANY INHERENT LIMITATIONS",
      "substantial risk of",
      "Algo Trades LLC",
    ]) assert.ok(html.replaceAll("<!-- -->", "").includes(phrase), `disclosures: ${phrase}`);
    assert.doesNotMatch(html, /—/);
    assert.match(html, NOINDEX);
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
  it("webinar: event_source_url is the forced /webinar landing_path, hidden event_id carried", async () => {
    const r = await post(webinarSubmission({ hidden: { event_id: "webinar-event-id-0001" } }));
    assert.equal(r.json.form, "webinar");
    assert.equal(r.json.event_id, "webinar-event-id-0001");
    assert.equal(r.json.event_source_url, `${ORIGIN}/webinar`);
  });
  it("demo: event_source_url is the forced /demo landing_path, hidden event_id carried", async () => {
    const r = await post(demoSubmission({ hidden: { event_id: "demo-event-id-0001" } }));
    assert.equal(r.json.form, "demo");
    assert.equal(r.json.event_id, "demo-event-id-0001");
    assert.equal(r.json.event_source_url, `${ORIGIN}/demo`);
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
