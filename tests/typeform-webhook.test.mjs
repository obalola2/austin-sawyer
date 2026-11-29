// End-to-end tests for the Typeform webhook against the production build.
// Meta is left unconfigured on purpose: an accepted submission then answers
// 200 {ok:false, capi:false, reason:"missing config", form, event_id,
// event_source_url}, which is enough to prove the signature check, the
// two-form gate, the event_id / landing_path round trip and the
// QualifiedLead decision. The same server is also used to GET every page
// route: / (the Education + Black Friday page), /confirmed and its
// /demo/confirmed alias, /thank-you, the /demo and /webinar redirects, the
// icons and the share image, the legal pages and the factsheet route (flag
// off). The iClosed webhook has
// its own file, iclosed-webhook.test.mjs, with a mock Meta.
//
//   npm test          (pretest runs `next build`)
//
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHmac } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { CONFIRMED } from "../data/confirmed.ts";
import { HOME } from "../data/home.ts";
import { OFFER, offerState } from "../data/offer.ts";
import { THANKYOU } from "../data/thankyou.ts";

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
// The qualified ending's ref and the iClosed token: same build-time rule.
const QUALIFIED_REF = process.env.NEXT_PUBLIC_TYPEFORM_ENDING_QUALIFIED_REF || "ending_qualified_test";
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
  app = startApp(PORT, { TYPEFORM_WEBHOOK_SECRET: SECRET, NEXT_PUBLIC_TYPEFORM_ID: VSL_ID, NEXT_PUBLIC_TYPEFORM_ID_BIO: BIO_ID, NEXT_PUBLIC_TYPEFORM_ENDING_QUALIFIED_REF: QUALIFIED_REF, FACTSHEET_PUBLIC: "" });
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

describe("signature (one secret for every form)", () => {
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
  // React escapes text and splits adjacent text nodes with <!-- -->.
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");
  const has = (h, t, msg) => assert.ok(h.includes(esc(t)), msg ?? `missing: ${t}`);
  const text = (h) => h.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ");
  const FOOTER = /<footer[\s\S]*?<\/footer>/;
  // The clock decides which offer copy the server printed; the tests follow it.
  const offer = offerState(new Date());

  describe("/ (the Education + Black Friday page)", () => {
    const section = (name) => html.match(new RegExp(`<section[^>]*data-section="${name}"[\\s\\S]*?</section>`))?.[0];
    let html;
    before(async () => {
      const r = await get("/");
      assert.equal(r.status, 200);
      html = r.html.replaceAll("<!-- -->", "");
    });
    it("cream theme, indexable, canonical /, none of the old dark page", () => {
      assert.match(html, /<div class="[^"]*\bdemo\b[^"]*">/);
      assert.match(html, /name="theme-color" content="#F6F3EC"/);
      assert.match(html, new RegExp(`<link rel="canonical" href="${ORIGIN.replace(/[.]/g, "\\.")}/?"`));
      assert.doesNotMatch(html, NOINDEX);
      assert.doesNotMatch(html, /hero-glow|btn-pill|btn-primary|text-gold|text-accent/);
      assert.doesNotMatch(html, /Trading is hard when you/);
    });
    it("social proof row, then the h1 with the italic second half, then the sub", () => {
      has(html, "500+ Traders");
      has(html, "In the community");
      assert.equal(HOME.social.avatars.length, 5, "five team headshots");
      assert.equal((html.match(/<div class="d-avatars"[^>]*>(<img [^>]*src="\/_next\/image\?url=%2Favatars%2F[^"]*"[^>]*>){5}<\/div>/) ?? []).length, 2, "five headshot avatars, no placeholder circles");
      const h1 = `<h1 class="d-h1">What If You Could Learn to Trade Like a Professional... <em>Without Risking Your Own Money And Get Rewarded For It?</em></h1>`;
      assert.ok(html.includes(h1), "h1");
      assert.equal((html.match(/<h1/g) ?? []).length, 1);
      has(html, "Learn from an Arizona-based team of traders. Join us in the room, or join every session live from anywhere.");
      assert.ok(html.indexOf('data-section="social"') < html.indexOf("<h1"));
    });
    it("three stat tiles: the payout split, the strategies tile (not the draft's profit tile), mentorship", () => {
      const strip = html.match(/<dl data-section="stats"[\s\S]*?<\/dl>/)[0];
      const cells = [...strip.matchAll(/<dd class="d-stat-value">([^<]*)<\/dd><dt class="d-stat-label">([^<]*)<\/dt>/g)].map((m) => [m[1], m[2]]);
      assert.deepEqual(cells, [
        ["80%-90%", "PERFORMANCE PAYOUT SPLIT"],
        ["9 Strategies", "AUTOMATED, RUN IN YOUR OWN ACCOUNT"],
        ["Online + In Person", "LIVE MENTORSHIP"],
      ]);
      assert.doesNotMatch(html, /7 Figures|STUDENT PROFITS/i);
    });
    it("Step 1 (#step1): bar, the one video frame, the CTA with the offer line under it", () => {
      const sec = section("step-1");
      assert.match(sec, /^<section id="step1"/);
      assert.match(sec, /<span class="d-steppill">STEP 1<\/span><h2[^>]*>Watch: How Our Traders Get Paid Without Putting Up Their Own Capital<\/h2>/);
      assert.match(sec, /id="vsl-frame"/);
      assert.equal((html.match(/id="vsl-frame"/g) ?? []).length, 1);
      assert.match(sec, /<a href="#apply" data-cta="step1" class="d-btn">Apply for Your Strategy Call<svg/);
      assert.ok(sec.includes(`<p data-offer-line="" class="d-cta-line">${esc(offer.line)}</p>`), "offer line");
      assert.ok(sec.indexOf("vsl-frame") < sec.indexOf('data-cta="step1"'), "CTA under the video");
    });
    it("Step 2 (#apply): bar, the two-step stepper, the four bullets, the application column, the consent line", () => {
      const sec = section("step-2");
      assert.match(sec, /^<section id="apply"/);
      assert.match(sec, /<span class="d-steppill">STEP 2<\/span><h2[^>]*>Complete a Short Application &amp; Book Your Call<\/h2>/);
      assert.match(sec, /<ol class="d-apply-progress"><li aria-current="step">Fill out the form<\/li><li>Book your call<\/li><\/ol>/);
      has(sec, "QuantFarming · Application");
      has(sec, "On your call, we'll cover:");
      assert.deepEqual(HOME.step2.bullets, [
        "Where you're starting from and what you want trading to do for you",
        "How the Harvest Method works, and why it's different from what you've tried",
        "How mentorship runs: full-time coaches, 1 on 1 help, and sessions in person in Arizona and live online.",
        "Whether you're a fit. We only take on traders we believe we can develop.",
      ]);
      for (const b of HOME.step2.bullets) assert.ok(sec.includes(`<li>${esc(b)}</li>`), `bullet: ${b}`);
      // The provider's embed mounts in the browser; the server prints its box
      // (or the notice while the env value is unset). Never a hand-made form.
      assert.match(sec, /data-application-form="(iclosed|unset)"/);
      assert.doesNotMatch(sec, /<button|<form|<input|<select|<textarea/);
      assert.doesNotMatch(sec, /Continue to Book Your Call|Brand new/);
      assert.match(sec, /<p data-consent=""[^>]*>By entering your information, you consent to your data being saved under our <a href="\/terms">Terms<\/a> and <a href="\/privacy">Privacy Policy<\/a>\.<\/p>/);
      assert.ok(sec.indexOf("data-application-form") < sec.indexOf("data-consent"), "consent under the form");
    });
    it("01 · THE PROBLEM: heading, paragraph, the four cards, the pull line with the typo fixed", () => {
      const sec = section("problem");
      has(sec, "01 · THE PROBLEM");
      has(sec, "Trading Alone Is the Most Expensive Way to Learn.");
      has(sec, "Most people learn the hard way. A strategy from YouTube, their own savings on the line, and nobody to tell them what went wrong. It's not a lack of effort. It's a lack of feedback and accountability.");
      assert.deepEqual([...sec.matchAll(/<h3>([^<]*)<\/h3><p>([^<]*)<\/p>/g)].map((m) => [m[1], m[2]]), HOME.problem.cards.map((c) => [esc(c.title), esc(c.body)]));
      assert.equal(HOME.problem.cards.length, 4);
      has(sec, "The fix isn't another course nor depositing your own money. It's a room full of the 1% who'll tell you the truth and hold you accountable.");
      assert.doesNotMatch(html, /deposting/);
    });
    it("02 · THE ROOM: heading, the paragraph without the pending cadence, four list items, the bold close, CTA; the carousel with its one photo", () => {
      const sec = section("room");
      has(sec, "02 · THE ROOM");
      assert.ok(sec.includes("Learn in the Room. <em>Or Join From Anywhere.</em></h2>"));
      assert.equal(HOME.room.cadence, null);
      has(sec, "Our team meets in person in sunny Arizona to trade, review and teach. Can't make it? Every session runs live online too, so you're never learning alone.");
      assert.doesNotMatch(sec, /\{cadence\}|daily \/ weekly|confirm/i);
      assert.deepEqual([...sec.matchAll(/<li>([^<]*)<\/li>/g)].map((m) => m[1]), [
        "In-person group sessions in Arizona",
        "Every session streamed live, with replays",
        "Mentors review your trades and tell you what to fix",
        "A community of traders at every level",
      ]);
      assert.ok(sec.includes("<strong>Alone, a mistake can take months to spot. In the room, someone points it out the same day.</strong>"));
      assert.deepEqual(
        HOME.room.media.map((m) => [m.type, m.src, m.caption]),
        [
          ["image", "/room/02.jpg", "The community at an in-person meetup in Arizona."],
          ["image", "/room/03.jpg", "A team day out above the valley."],
          ["image", "/room/04.jpg", "The system marking a setup on US30. Not a recommendation."],
          ["image", "/room/05.jpg", "An evening session above the valley."],
          ["image", "/room/06.jpg", "Hands-on help during a live session."],
        ]
      );
      assert.deepEqual(HOME.room.media.map((m) => m.caption), HOME.room.captions);
      const carousel = sec.match(/<div data-carousel=""[\s\S]*?<\/ul>/)[0];
      assert.equal((carousel.match(/<img/g) ?? []).length, HOME.room.media.length);
      for (const m of HOME.room.media) {
        assert.ok(existsSync(new URL(`../public${m.src}`, import.meta.url)), `${m.src} on disk`);
        assert.ok(carousel.includes(`<figcaption>${esc(m.caption)}</figcaption>`), m.caption);
      }
      // Several items: arrows, the swipe label, autoplay on.
      assert.match(carousel, /^<div data-carousel="" data-count="5" data-autoplay="true" class="d-carousel">/);
      assert.match(sec, /SWIPE FOR MORE/);
      assert.match(sec, /data-carousel-prev=""[^>]*aria-label="Previous slide"/);
      assert.match(sec, /data-carousel-next=""[^>]*aria-label="Next slide"/);
      assert.match(carousel, /sizes="[^"]*\(min-width: 1024px\)[^"]*"/, "explicit sizes on the slide");
      // Source order is the mobile order: heading block, carousel, list, bold line, CTA.
      const order = ["d-room-head", "data-carousel", "d-dashlist d-dashlist--single", "<strong>Alone", 'data-cta="room"'].map((n) => sec.indexOf(n));
      assert.ok(order.every((n, i) => n > -1 && (i === 0 || n > order[i - 1])), `room order: ${order}`);
      assert.match(sec, /<div class="d-room">/);
      assert.match(sec, /<a href="#apply" data-cta="room" class="d-btn">/);
    });
    it("03 · THE HARVEST METHOD: dark band, heading, paragraph, the inline SVG, the three cards", () => {
      const sec = section("harvest");
      assert.match(sec, /^<section data-section="harvest" class="d-band/);
      has(sec, "03 · THE HARVEST METHOD");
      assert.ok(sec.includes("The Harvest Method: <em>Three Seasons From Zero to Getting Paid.</em></h2>"));
      has(sec, "Every trader we build goes through the same three seasons. No signals. No copy-trading. You learn to read the market yourself, then get paid on how well you trade it.");
      const svg = sec.match(/<svg class="d-harvest-art"[\s\S]*?<\/svg>/)[0];
      assert.deepEqual([...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) => m[1]), ["PLANT", "GROW", "HARVEST"]);
      assert.match(svg, /stroke-dasharray/);
      assert.doesNotMatch(sec, /<img/);
      const cards = [...sec.matchAll(/<span class="d-card-number">(\d\d)<\/span><h3>([^<]*)<\/h3><p>([^<]*)<\/p>/g)].map((m) => [m[1], m[2], m[3]]);
      assert.deepEqual(cards, [
        ["01", "Plant", "Learn the rules, the reasoning and the risk management behind every trade, taught step by step."],
        ["02", "Grow", "Build the skill with daily reps on a practice account, with mentors reviewing every trade. Mistakes cost you nothing here."],
        ["03", "Harvest", "Trade your plan on a funded account and earn performance payouts, with no trading capital of your own."],
      ]);
      assert.doesNotMatch(sec, /partner|provided/i);
    });
    it("04 · WHAT'S INCLUDED: heading, sub, eight items, the 1:1 coaching line in fifth place, CTA", () => {
      const sec = section("included");
      has(sec, "04 · WHAT'S INCLUDED");
      has(sec, "Everything You Need to Learn It Right.");
      has(sec, "Structure, practice, and people who've done it, from your first chart to your own plan.");
      assert.deepEqual([...sec.matchAll(/<li>([^<]*)<\/li>/g)].map((m) => m[1]), [
        "Step-by-step curriculum, from your first chart to a full trade plan",
        "Simulated practice account before your own capital is involved",
        "In-person group sessions in Arizona",
        "Every session live online, plus a full replay library",
        "1:1 coaching with full-time coaches",
        "Trade reviews with mentors",
        "Private community of traders",
        "Optional: our 9 automated strategies, running in your own US regulated brokerage account",
      ]);
      assert.match(sec, /<a href="#apply" data-cta="included" class="d-btn">/);
    });
    it("06 · MEET YOUR MENTOR: the quote block (grammar fixed), heading, four paragraphs, the bold one, the signature; the photo from /public", () => {
      const sec = section("mentor");
      has(sec, "06 · MEET YOUR MENTOR");
      has(sec, "My dream was to trade full time and not have a boss, now I teach others to do the same.");
      has(sec, "SAWYER OLIPHANT");
      assert.ok(sec.includes(`${esc("I Didn't Get the Hedge Fund Job.")} <em>God Had a Bigger Plan.</em></h2>`));
      assert.equal(HOME.mentor.paragraphs.length, 4);
      for (const para of HOME.mentor.paragraphs) assert.ok(sec.includes(`<p>${esc(para)}</p>`), para.slice(0, 40));
      assert.ok(sec.includes(`<p><strong>${esc("That's why I started QuantFarming: a community and family of traders, built on faith, using the same systems and framework I still use today. Nobody here learns alone.")}</strong></p>`));
      has(sec, "Sawyer Oliphant");
      has(sec, "Founder & CEO, QuantFarming");
      assert.equal(HOME.mentor.photo, "/sawyer.jpg");
      assert.ok(existsSync(new URL("../public/sawyer.jpg", import.meta.url)), "public/sawyer.jpg");
      assert.match(sec, /<img alt="Sawyer Oliphant, founder and CEO of QuantFarming"[^>]*width="874" height="1034"[^>]*src="\/_next\/image\?url=%2Fsawyer\.jpg[^"]*"/);
      assert.ok(sec.indexOf("<img") < sec.indexOf("<figure"), "photo above the quote block");
    });
    it("07 · IS THIS FOR YOU?: both cards with three bullets each, the second marked for the gold heading, CTA", () => {
      const sec = section("selective");
      has(sec, "07 · IS THIS FOR YOU?");
      assert.ok(sec.includes(`${esc("We're Selective.")} <em>${esc("Here's Why.")}</em></h2>`));
      const cards = [...sec.matchAll(/<div class="d-card d-fit" data-tone="(yes|no)"><h3>([^<]*)<\/h3><ul>([\s\S]*?)<\/ul>/g)].map((m) => [m[1], m[2], [...m[3].matchAll(/<li>([^<]*)<\/li>/g)].map((x) => x[1])]);
      assert.deepEqual(cards, [
        ["yes", "This is for you if", HOME.selective.yes.items.map(esc)],
        ["no", esc("This isn't for you if"), HOME.selective.no.items.map(esc)],
      ]);
      assert.equal(cards[0][2].length, 3);
      assert.equal(cards[1][2].length, 3);
      assert.match(sec, /<a href="#apply" data-cta="selective" class="d-btn">/);
    });
    it("FAQ: six answered items in order, the hours sentence and the guarantee item still off, CTA with the offer line + risk line", () => {
      const sec = section("faq");
      has(sec, "Questions We Get Asked");
      const pairs = [...sec.matchAll(/<dt>([^<]*)<\/dt><dd>([^<]*)<\/dd>/g)].map((m) => [m[1], m[2]]);
      assert.deepEqual(pairs, [
        ["Do I need trading experience?", "No. We start from the ground up. Experienced traders who want structure are welcome too."],
        [esc("I'm not in Arizona. Can I still join?"), "Yes. Every session runs live online, with replays. The in-person room is a bonus, not a requirement."],
        ["How much time does it take?", "Sessions are recorded, so you can learn around your schedule."],
        ["Do I need money in an account to start?", "No. You practice on a simulated account first. When to go live, and with how much, is always your decision."],
        ["Is this a signals group?", "No. We teach you to read the market and make your own decisions. No copying trades."],
        ["What happens on the call?", esc("A one-on-one walkthrough of the curriculum and mentorship, an honest read on whether it's a fit, and pricing in writing.")],
      ]);
      assert.doesNotMatch(html, /Is there a guarantee/);
      assert.ok(sec.includes(`<p data-offer-line="" class="d-cta-line">${esc(offer.faqLine)}</p>`));
      assert.match(offer.faqLine, /Trading involves risk\.$/);
    });
    it("closer: dark band, label, heading, deadline line and button all from data/offer.ts", () => {
      const sec = section("closer");
      assert.match(sec, new RegExp(`^<section data-section="closer" data-offer="${offer.active ? "active" : "evergreen"}" class="d-band"`));
      has(sec, offer.closer.label);
      assert.ok(sec.includes(`${esc(offer.closer.heading)} <em>${esc(offer.closer.headingEm)}</em></h2>`));
      has(sec, offer.closer.body);
      assert.ok(sec.includes(`<a href="#apply" data-cta="closer" class="d-btn">${esc(offer.closer.button)}<svg`));
      has(sec, "No pressure, no obligation. Trading involves risk.");
    });
    it("PENDING copy is not rendered: null blocks and null items stay off the page", () => {
      // Each assertion pairs the data's state with the page, so filling a
      // null turns the block on and this test says exactly which one moved.
      const off = (cond, re, what) => (cond ? assert.doesNotMatch(html, re, what) : assert.match(html, re, what));
      off(HOME.students.cards.every((c) => c.quote === null || c.video === null), /data-section="students"|Real Students|Individual results vary|d-student/, "students section");
      off(HOME.team.members.every((m) => m.name === null || m.photo === null), /data-section="team"|Meet the QuantFarming Team/, "team section");
      for (const m of HOME.team.members.filter((m) => m.name !== null && m.photo !== null)) {
        assert.ok(html.includes(`<h3>${esc(m.name)}</h3>`), m.name);
        assert.ok(html.includes(`<p class="d-team-role">${esc(m.role)}</p>`), m.role);
        assert.ok(existsSync(new URL(`../public${m.photo}`, import.meta.url)), `${m.photo} on disk`);
      }
      for (const item of HOME.faq.items.filter((i) => i.a === null)) assert.ok(!html.includes(esc(item.q)), `unanswered FAQ: ${item.q}`);
      assert.equal(HOME.included.items.filter((i) => i === null).length, 0, "every included item is filled");
      assert.equal(OFFER.bonus, null);
      assert.doesNotMatch(html, /Black Friday bonus|seat at the next in-person session/i);
    });
    it("no placeholder reaches the DOM: no square bracket, no em dash, in the page or its data", () => {
      const t = text(html);
      assert.doesNotMatch(t, /[[\]]/, "square bracket in the page text");
      assert.doesNotMatch(html, /—/);
      assert.doesNotMatch(JSON.stringify(HOME), /—/);
      const strings = [];
      JSON.stringify(HOME, (_, v) => (typeof v === "string" && strings.push(v), v));
      for (const str of strings) assert.doesNotMatch(str, /[[\]]/, `bracket in data/home.ts: ${str}`);
    });
    it("every Apply button is a link to #apply, each with its own cta_source; the sticky bar is hidden and inert", () => {
      const ctas = [...html.matchAll(/<a href="([^"]*)" data-cta="([^"]*)"/g)].map((m) => [m[1], m[2]]);
      assert.ok(ctas.every(([href]) => href === "#apply"), "every CTA scrolls to #apply");
      const expected = ["step1", "room", "included", "selective", "faq", "closer", "sticky"];
      assert.deepEqual(ctas.map(([, src]) => src), expected);
      // Only Step 1 shows at every width; the four section CTAs are desktop only.
      const showOn = [...html.matchAll(/<div class="d-cta" data-show-on="([^"]*)"><a href="#apply" data-cta="([^"]*)"/g)].map((m) => [m[2], m[1]]);
      assert.deepEqual(showOn, [["step1", "all"], ["room", "desktop"], ["included", "desktop"], ["selective", "desktop"], ["faq", "desktop"]]);
      const bar = html.match(/<div data-sticky-cta=""[\s\S]*?<\/div>/)[0];
      assert.ok(bar.includes(`<p data-sticky-line="" class="d-sticky-line">${esc(offer.line)}</p><a href="#apply" data-cta="sticky"`), "offer line above the sticky button");
      assert.doesNotMatch(html, /d-sticky-spacer/);
      assert.match(bar, /data-shown="false"/);
      assert.match(bar, /\binert\b/);
      assert.match(bar, /<a href="#apply" data-cta="sticky" class="d-btn">Apply for Your Strategy Call<\/a>/);
    });
    it("footer: wordmark, publisher, the three links, Education / Testimonials / Risk, the Meta line; no technology-provider wording", () => {
      const footer = html.match(FOOTER)[0];
      assert.match(footer, /class="d-wordmark"[^>]*>Quant<span>Farming<\/span>/);
      has(footer, "Published by Algo Trades LLC · Arizona");
      assert.match(footer, /<a href="\/terms">Terms<\/a><a href="\/privacy">Privacy<\/a><a href="\/disclosures">Full Disclosures<\/a>/);
      assert.deepEqual([...footer.matchAll(/<p><strong>([^<]*)\.<\/strong> ([^<]*)<\/p>/g)].map((m) => [m[1], m[2]]), [
        ["Education", "QuantFarming provides trading education and software. Nothing on this page is personalized financial, investment, legal or tax advice. We do not take custody of client funds or exercise discretion over any account, and are not registered with any U.S. regulatory authority."],
        ["Testimonials", "Testimonials reflect individual experiences and are not typical. Results vary with effort, experience and market conditions."],
        ["Risk", "Trading is leveraged and carries a substantial risk of loss, and most traders lose money. Any performance referred to in QuantFarming materials is hypothetical and back-tested, not an actual trading record. Past performance, actual or simulated, does not guarantee future results."],
      ]);
      assert.ok(text(footer).includes("This site is not part of Facebook or Meta."));
      assert.doesNotMatch(footer, /technology provider only/);
    });
    it("section order", () => {
      const order = ['data-section="social"', "<h1", 'data-section="stats"', 'data-section="step-1"', 'data-section="step-2"', 'data-section="problem"', 'data-section="room"', 'data-section="harvest"', 'data-section="included"', 'data-section="mentor"', 'data-section="selective"', 'data-section="faq"', 'data-section="closer"', "<footer", "data-sticky-cta"];
      let at = -1;
      for (const m of order) {
        const i = html.indexOf(m);
        assert.ok(i > at, `order: ${m}`);
        at = i;
      }
    });
    it("dollar / percent guard: the discount is the only $, the payout split tile and the pull line's 1% the only %, no return claims", () => {
      const body = text(html.replace(FOOTER, ""));
      // Every $ is the discount amount, never a return.
      const amount = `$${OFFER.discount.toLocaleString("en-US")}`;
      assert.equal(amount, "$1,000");
      const dollars = body.match(/\$[\d,.]*[kKmM]?/g) ?? [];
      assert.deepEqual([...new Set(dollars)], offer.active ? [amount] : [], "dollar figure other than the discount");
      for (const m of body.matchAll(/\$1,000([^.$]{0,24})/g)) assert.match(m[1], /^ (Less|off enrollment)/, `the discount, in a price context: ${m[0]}`);
      // Every % is the payout split tile, or the pull line's "the 1%" (a
      // figure of speech about people, not a rate of return).
      assert.ok(body.includes("a room full of the 1% who"));
      assert.deepEqual((body.replace("a room full of the 1% who", "").match(/[\d.]*%(-[\d.]*%)?/g)) ?? [], ["80%-90%"], "percent sign other than the payout split tile");
      assert.doesNotMatch(body, /\b(CAGR|Sharpe|drawdown|annualized|per (year|month)|ROI|win rate|7 figures|in (student )?profits?)\b/i, "performance wording on /");
      assert.doesNotMatch(body, /\$[\d,.]+\s*(gain|profit|return|made|earned)/i);
      // Same rule in the data: no $ at all (the discount is a number in
      // data/offer.ts), and % only in the first stat tile.
      const { footer, stats, ...rest } = HOME;
      assert.doesNotMatch(JSON.stringify(rest).replace("a room full of the 1% who", ""), /[$%]/, "dollar or percent sign in data/home.ts outside stats, the pull line and footer");
      assert.deepEqual(stats.filter((s) => /[$%]/.test(s.value + s.label)).map((s) => s.label), ["PERFORMANCE PAYOUT SPLIT"]);
      assert.equal(footer.disclosures.length, 3);
    });
  });

  describe("offer clock (data/offer.ts)", () => {
    const end = new Date(OFFER.endsAt).getTime();
    it("the deadline is Nov. 30th, 11:59 PM Arizona time (UTC-7, no DST)", () => {
      assert.equal(OFFER.endsAt, "2026-11-30T23:59:00-07:00");
      assert.equal(new Date(OFFER.endsAt).toISOString(), "2026-12-01T06:59:00.000Z");
    });
    it("before the deadline: every Black Friday line, with the date derived from endsAt", () => {
      const s = offerState(new Date(end - 1));
      assert.equal(s.active, true);
      assert.equal(s.line, "Black Friday pricing ends Nov. 30th.");
      assert.equal(s.faqLine, "Black Friday pricing ends Nov. 30th. Trading involves risk.");
      assert.deepEqual(s.closer, {
        label: "BLACK FRIDAY · PRIVATE STRATEGY CALL",
        heading: "Stop Learning Alone.",
        headingEm: "Start With the Team, for $1,000 Less.",
        body: "Apply by Nov. 30th, 11:59 PM Arizona time to lock in $1,000 off enrollment.",
        button: "Apply Before Black Friday Pricing Ends",
      });
    });
    it("the date is derived, not hardcoded: another endsAt prints another date", () => {
      const s = offerState(new Date("2026-01-01T00:00:00Z"), { ...OFFER, endsAt: "2027-05-02T09:05:00-07:00", discount: 500 });
      assert.equal(s.line, "Black Friday pricing ends May 2nd.");
      assert.equal(s.closer.body, "Apply by May 2nd, 9:05 AM Arizona time to lock in $500 off enrollment.");
      assert.equal(s.closer.headingEm, "Start With the Team, for $500 Less.");
    });
    it("at and after the deadline: the evergreen variant, no Black Friday, no dollar sign", () => {
      for (const now of [end, end + 1, end + 86_400_000]) {
        const s = offerState(new Date(now));
        assert.equal(s.active, false);
        assert.equal(s.line, "Every application is reviewed.");
        assert.equal(s.faqLine, "Every application is reviewed. Trading involves risk.");
        assert.equal(`${s.closer.heading} ${s.closer.headingEm}`, "Stop learning alone. Start with the team.");
        assert.equal(s.closer.body, "Every application is reviewed.");
        assert.doesNotMatch(JSON.stringify(s), /Black Friday|\$|Nov\./i);
      }
    });
  });

  describe("/confirmed (the pre-call page, and its /demo/confirmed alias)", () => {
    let html, main;
    const section = (name) => {
      const m = main.match(new RegExp(`<section data-section="${name}"[\\s\\S]*?</section>`));
      assert.ok(m, `section ${name} is on the page`);
      return m[0];
    };
    before(async () => {
      const r = await get("/confirmed?lead_id=11111111-2222-4333-8444-555555555555&Invitee_email=someone%40example.com");
      assert.equal(r.status, 200);
      html = r.html.replaceAll("<!-- -->", "");
      main = html.match(/<main[\s\S]*?<\/main>/)[0];
    });
    it("header band: STRATEGY CALL, Your call is booked, the two-minutes line, the held-slot callout; none of the old copy", () => {
      const head = html.match(/<header class="d-confirm-head[^"]*"[\s\S]*?<\/header>/)[0];
      assert.ok(head.includes(`<p class="d-label">STRATEGY CALL</p><h1 class="d-h1">Your call is booked.</h1><p class="d-confirm-sub">Before you go, two minutes on what happens next.</p>`));
      assert.ok(head.includes(`<p data-callout="" class="d-prep-callout">Your slot is held once you accept the calendar invite. Unaccepted slots may be released to the next applicant.</p>`));
      assert.doesNotMatch(html, /review queue|within one business day|We review your application|Check your invite|Rewatch the training|Save our number/i);
    });
    it("the header video slot is absent (not a placeholder) while NEXT_PUBLIC_VIDALYTICS_CONFIRMED_ID is unset", () => {
      assert.equal(process.env.NEXT_PUBLIC_VIDALYTICS_CONFIRMED_ID || "", "", "this suite assumes the confirmed video id is not set at build");
      assert.doesNotMatch(html, /data-video-slot|d-prep-video|vsl-frame|player-frame|vidalytics|Video placeholder/i);
    });
    it("section order, with the gated ones absent: 01, 02, 04, 05, 06, 08, closer; no 03, no guarantee, no 07", () => {
      assert.deepEqual([...main.matchAll(/<section data-section="([^"]*)"/g)].map((m) => m[1]), ["seat", "cover", "control", "mentor", "included", "faq", "closer"]);
      assert.deepEqual(
        [...main.matchAll(/class="d-label">(\d\d) · ([^<]*)</g)].map((m) => `${m[1]} ${m[2]}`),
        ["01 CONFIRM YOUR SEAT", "02 WHAT WE&#x27;LL COVER", "04 YOUR ACCOUNT, YOUR CONTROL", "05 WHO YOU&#x27;LL LEARN FROM", "06 WHAT&#x27;S INCLUDED", "08 QUESTIONS BEFORE THE CALL"]
      );
    });
    it("01 confirm your seat: three numbered steps, in order, and only the server-side markup (the iClosed embed is opt-in, client side)", () => {
      const sec = section("seat");
      assert.deepEqual([...sec.matchAll(/<li class="d-card"><span class="d-prep-number" aria-hidden="true">(\d)<\/span><h3>([^<]*)<\/h3><p>([^<]*)<\/p><\/li>/g)].map((m) => [m[1], m[2], m[3]]), [
        ["1", "Check your email", esc("The invite comes from QuantFarming. If it isn't in your inbox, check spam and promotions.")],
        ["2", "Accept the invite", "Click Yes so the time is blocked and reminders are set."],
        ["3", "Be ready at the time", "A member of the team calls the number you gave us. Quiet room, phone on, questions written down."],
      ]);
      assert.equal(CONFIRMED.seat.steps.length, 3);
      assert.doesNotMatch(html, /call-details-widget|app\.iclosed\.io/);
    });
    it("02 what we'll cover: the four Step 2 bullets, read from data/home.ts", () => {
      const sec = section("cover");
      has(sec, HOME.step2.intro);
      assert.deepEqual([...sec.matchAll(/<li>([^<]*)<\/li>/g)].map((m) => m[1]), HOME.step2.bullets.map(esc));
      assert.equal(HOME.step2.bullets.length, 4);
    });
    it("03 due diligence is OFF unless FACTSHEET_PUBLIC is set; the card copy carries no figure and no excerpt", () => {
      assert.doesNotMatch(html, /data-section="factsheet"|\/api\/factsheet|factsheet\.pdf|DUE DILIGENCE|Nine Systematic Strategies/);
      const { number, label, heading, body, button, href, fileName, ...rest } = CONFIRMED.factsheet;
      assert.deepEqual([number, label, heading, body, button, href], ["03", "DUE DILIGENCE", "Nine Systematic Strategies, the factsheet", "The strategy descriptions and methodology, for your own review before the call.", "Download the factsheet", "/api/factsheet"]);
      assert.match(fileName, /\.pdf$/);
      assert.deepEqual(rest, {}, "nothing else is printed on the card");
    });
    it("04 your account, your control: the h2 and three cards", () => {
      const sec = section("control");
      assert.match(sec, /<h2 id="control-title" class="d-h2">Your money never leaves your account\.<\/h2>/);
      assert.deepEqual([...sec.matchAll(/<li class="d-card"><h3>([^<]*)<\/h3><p>([^<]*)<\/p><\/li>/g)].map((m) => [m[1], m[2]]), [
        ["Your own brokerage", "The optional automated strategies run in a US regulated brokerage account in your name."],
        ["Connected by API", esc("Software places trades through the broker's API. QuantFarming never holds client funds.")],
        ["You decide when to go live", "Practice on a simulated account first. When to trade live, and with how much, is always your decision."],
      ]);
    });
    it("05 who you'll learn from: the same mentor block and team grid as /", async () => {
      const sec = section("mentor");
      const home = (await get("/")).html.replaceAll("<!-- -->", "");
      const mentorOf = (h) => h.match(/<div class="d-mentor">[\s\S]*?<p class="d-signature">[\s\S]*?<\/p><\/div><\/div>/)[0];
      const teamOf = (h) => h.match(/<ul class="d-cards d-cards--4 d-team">[\s\S]*?<\/ul>/)?.[0] ?? null;
      assert.equal(mentorOf(sec), mentorOf(home));
      has(sec, HOME.mentor.quote);
      has(sec, HOME.mentor.strong);
      assert.equal(teamOf(sec), teamOf(home), "the team grid is on /confirmed exactly when it is on /");
      assert.ok(teamOf(sec), "the team renders today");
      for (const m of HOME.team.members) has(sec, m.name);
    });
    it("06 what's included: the HOME.included list, in the dash list", () => {
      const sec = section("included");
      assert.match(sec, /<ul class="d-dashlist">/);
      assert.deepEqual([...sec.matchAll(/<li>([^<]*)<\/li>/g)].map((m) => m[1]), HOME.included.items.filter((i) => i !== null).map(esc));
    });
    it("guarantee and 07 students stay hidden until their copy exists", () => {
      assert.equal(CONFIRMED.guarantee, null);
      assert.doesNotMatch(main, /data-section="guarantee"|d-guarantee|guarantee/i);
      assert.equal(HOME.students.cards.filter((c) => c.quote && c.name && c.started && c.now && c.video).length, 0);
      assert.doesNotMatch(html, /data-section="students"|d-student|Real Students/);
    });
    it("08 questions before the call: who calls, cost, reschedule first, then the answered FAQ from /", () => {
      const sec = section("faq");
      const fromHome = HOME.faq.items.filter((i) => i.a !== null).map((i) => [esc(i.q), esc(i.lead ? `${i.lead} ${i.a}` : i.a)]);
      assert.deepEqual([...sec.matchAll(/<dt>([^<]*)<\/dt><dd>([^<]*)<\/dd>/g)].map((m) => [m[1], m[2]]), [
        ["Who will call me?", "A member of the QuantFarming team, at the time you booked."],
        ["Is there a cost for the call?", esc("No. The call is free and there's no obligation.")],
        ["What if I need to reschedule?", "Use the link in your confirmation email."],
        ...fromHome,
      ]);
      assert.ok(fromHome.length >= 6);
      assert.doesNotMatch(sec, /Is there a guarantee\?/);
    });
    it("closer (dark band): See you on the call, the honest-look line, the sign-off; last thing before the footer", () => {
      const sec = section("closer");
      assert.match(sec, /^<section data-section="closer" class="d-band">/);
      assert.ok(sec.includes(`<h2 class="d-h2">See you on the call.</h2>`));
      has(sec, "An honest look at where you are, what the Harvest Method would change, and whether it's a fit. No pressure. Trading involves risk.");
      assert.ok(sec.includes(`<p data-closing="" class="d-prep-signoff">Looking forward to it. Nobody here learns alone.</p>`));
      assert.ok(html.indexOf('data-section="faq"') < html.indexOf('data-section="closer"') && html.indexOf('data-section="closer"') < html.indexOf("<footer"));
    });
    it("no Apply CTA, no sticky bar, no form, no button anywhere: they are already booked", () => {
      assert.doesNotMatch(html, /data-cta=|d-sticky|data-sticky-line|data-offer-line|data-application-form|<form|<button|<iframe|href="[^"]*#apply"/i);
      assert.ok(!text(html).includes(HOME.cta));
      assert.doesNotMatch(text(html), /Black Friday/i);
    });
    it("cream theme, the same footer as /, the query's personal data is not echoed, no bracket, no em dash, no $ or %, noindex", async () => {
      assert.match(html, /<div class="[^"]*\bdemo\b[^"]*">/);
      assert.match(html, /name="theme-color" content="#163B2D"/);
      const home = (await get("/")).html.replaceAll("<!-- -->", "");
      assert.equal(html.match(FOOTER)[0], home.match(FOOTER)[0]);
      assert.doesNotMatch(html, /someone(@|%40)example\.com/);
      assert.doesNotMatch(text(html), /[[\]]/);
      assert.doesNotMatch(html, /—/);
      const strings = [];
      JSON.stringify(CONFIRMED, (_k, v) => (typeof v === "string" && strings.push(v), v));
      for (const str of strings) assert.doesNotMatch(str, /[—[\]$%]/, str);
      assert.doesNotMatch(text(html.replace(FOOTER, "")), /[$%]/);
      assert.match(html, NOINDEX);
    });
    it("tracking: the query is stripped before any tag loads, then PageView, ViewContent, Schedule as <lead_id>-Schedule, confirmed_view; never a Lead", () => {
      const src = readFileSync(new URL("../components/cream/ConfirmedTracking.tsx", import.meta.url), "utf8");
      const body = src.slice(src.indexOf("useEffect(() => {"));
      const at = (s) => { const i = body.indexOf(s); assert.ok(i >= 0, s); return i; };
      assert.ok(at("replaceState") < at("initPixels()"), "the query is stripped before any tag loads");
      assert.ok(at("initPixels()") < at("once(EVENTS.pageView)") && at("once(EVENTS.pageView)") < at("once(EVENTS.viewContent") && at("once(EVENTS.viewContent") < at("EVENTS.schedule,") && at("EVENTS.schedule,") < at("EVENTS.confirmedView,"));
      assert.ok(body.includes("{ eventId: `${leadId}-${EVENTS.schedule}` }"));
      assert.ok(body.includes(`content_name: "confirmed"`));
      assert.doesNotMatch(body, /EVENTS\.(lead|qualifiedLead)\b/);
      const page = readFileSync(new URL("../app/confirmed/page.tsx", import.meta.url), "utf8");
      assert.match(page, /<ConfirmedTracking embedTitle=\{seat\.embedTitle\} \/>/);
      assert.match(page, /<VideoPlayer video="confirmed" tracked=\{false\} \/>/, "the header video never fires vsl_play / vsl_watch_*");
    });
    it("/demo/confirmed serves the same page in place (a rewrite, not a redirect, not a copy)", async () => {
      const r = await fetch(`http://localhost:${PORT}/demo/confirmed`, { redirect: "manual" });
      assert.equal(r.status, 200);
      const alias = (await r.text()).replaceAll("<!-- -->", "");
      assert.equal(alias.match(/<main[\s\S]*?<\/main>/)[0], main);
      assert.ok(alias.includes(`<h1 class="d-h1">Your call is booked.</h1>`));
      assert.match(alias, /<link rel="canonical" href="[^"]*\/confirmed"/);
      assert.equal(existsSync(new URL("../app/demo", import.meta.url)), false, "no app/demo directory");
    });
  });

  describe("retired /demo and /webinar routes", () => {
    const head = (path) => fetch(`http://localhost:${PORT}${path}`, { redirect: "manual" });
    it("/demo → 308 /, query string preserved", async () => {
      const r = await head("/demo?utm_source=meta&fbclid=abc&x=1");
      assert.equal(r.status, 308);
      assert.equal(new URL(r.headers.get("location"), "http://x").pathname, "/");
      assert.equal(new URL(r.headers.get("location"), "http://x").search, "?utm_source=meta&fbclid=abc&x=1");
    });
    it("/demo/thank-you → 308 /thank-you", async () => {
      const r = await head("/demo/thank-you");
      assert.equal(r.status, 308);
      assert.equal(new URL(r.headers.get("location"), "http://x").pathname, "/thank-you");
    });
    it("/webinar and /webinar/thank-you → 308 /, query string preserved; the pages, their data and the calendar file are gone", async () => {
      for (const path of ["/webinar", "/webinar/thank-you"]) {
        const r = await head(`${path}?x=1&utm_source=meta`);
        assert.equal(r.status, 308, path);
        const to = new URL(r.headers.get("location"), "http://x");
        assert.equal(to.pathname, "/", path);
        assert.equal(to.search, "?x=1&utm_source=meta", path);
      }
      assert.equal((await head("/webinar/calendar.ics")).status, 404);
      for (const gone of ["../app/webinar", "../data/webinar.ts", "../lib/webinar.ts"]) assert.equal(existsSync(new URL(gone, import.meta.url)), false, gone);
      const example = readFileSync(new URL("../.env.example", import.meta.url), "utf8");
      assert.doesNotMatch(example, /WEBINAR/i);
    });
  });

  it("/sitemap.xml lists only /; /robots.txt allows the site, closes /api/ and points at the sitemap", async () => {
    const sm = await get("/sitemap.xml");
    assert.equal(sm.status, 200);
    assert.deepEqual([...sm.html.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]), [`${ORIGIN}/`]);
    const rb = await get("/robots.txt");
    assert.match(rb.html, /Allow: \//);
    assert.match(rb.html, /Disallow: \/api\//);
    assert.ok(rb.html.includes(`Sitemap: ${ORIGIN}/sitemap.xml`));
  });
  it("/terms and /privacy: the cream theme, the wordmark, the same footer as /, noindex", async () => {
    const home = (await get("/")).html.replaceAll("<!-- -->", "");
    for (const [path, title] of [["/terms", "Terms of Service"], ["/privacy", "Privacy Policy"]]) {
      const { status, html: raw } = await get(path);
      const html = raw.replaceAll("<!-- -->", "");
      assert.equal(status, 200);
      assert.match(html, /<div class="[^"]*\bdemo\b[^"]*">/);
      assert.match(html, /name="theme-color" content="#F6F3EC"/);
      assert.ok(html.includes(`<h1 class="d-h1">${title}</h1>`));
      assert.equal(html.match(FOOTER)[0], home.match(FOOTER)[0]);
      assert.doesNotMatch(html, /hero-glow|text-gold|link-quiet/);
      assert.doesNotMatch(html, /—/);
      assert.match(html, NOINDEX);
    }
  });
  it("the factsheet has no public URL: /factsheet.pdf is gone and /api/factsheet is 404 while FACTSHEET_PUBLIC is off", async () => {
    assert.equal(existsSync(new URL("../public/factsheet.pdf", import.meta.url)), false);
    assert.equal(existsSync(new URL("../private/factsheet.pdf", import.meta.url)), true);
    for (const path of ["/factsheet.pdf", "/private/factsheet.pdf", "/api/factsheet", "/api/factsheet/"]) {
      const r = await fetch(`http://localhost:${PORT}${path}`, { redirect: "manual" });
      assert.ok([404, 308].includes(r.status), `${path}: ${r.status}`);
      if (r.status === 308) assert.equal((await fetch(`http://localhost:${PORT}${path}`)).status, 404, path);
      assert.doesNotMatch(r.headers.get("content-type") ?? "", /pdf/);
    }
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
  it("/bio/thank-you: the bio form's confirmation (dark theme), no video, noindex", async () => {
    const { status, html } = await get("/bio/thank-you");
    assert.equal(status, 200);
    assert.match(html, /Application received\. Our team will reach out shortly\./);
    assert.match(html, /Every application is reviewed individually\. Keep an eye on your inbox and your phone\. The call may come from a number you don’t recognize\./);
    assert.doesNotMatch(html, /vsl-frame|vidalytics|While you wait/i);
    assert.match(html, NOINDEX);
  });

  describe("/thank-you (completed the iClosed form, did not book)", () => {
    let html;
    before(async () => {
      const r = await get("/thank-you?name=Some%20One&email=someone%40example.com&lead_id=11111111-2222-4333-8444-555555555555");
      assert.equal(r.status, 200);
      html = r.html.replaceAll("<!-- -->", "");
    });
    it("cream theme, the same shell as /confirmed, none of the old dark page", () => {
      assert.match(html, /<div class="[^"]*\bdemo\b[^"]*">/);
      assert.match(html, /name="theme-color" content="#163B2D"/);
      assert.match(html, /<header class="d-confirm-head"><div class="d-wrap d-wrap--hero"><a aria-label="QuantFarming" class="d-wordmark" href="\/">Quant<span>Farming<\/span><\/a>/);
      assert.doesNotMatch(html, /hero-glow|font-display|text-accent|link-quiet/);
      assert.doesNotMatch(html, /Application received\. Our team will reach out shortly/);
    });
    it("header band: APPLICATION, the h1, the reviewed-within-one-business-day line", () => {
      const head = html.match(/<header class="d-confirm-head"[\s\S]*?<\/header>/)[0];
      assert.ok(head.includes(`<p class="d-label">APPLICATION</p><h1 class="d-h1">Thank you. Our team will reach out.</h1>`));
      has(head, "Every application is reviewed by a member of the QuantFarming team. If it's a fit, you'll hear from us by text or call within one business day.");
    });
    it("one card, While you wait: phone on for an Arizona number, watch again links to /#step1", () => {
      const sections = [...html.matchAll(/<section data-section="([^"]*)"/g)].map((m) => m[1]);
      assert.deepEqual(sections, ["wait"]);
      const sec = html.match(/<section data-section="wait"[\s\S]*?<\/section>/)[0];
      assert.match(sec, /<div class="d-invite"><h2 id="wait-title">While you wait<\/h2>/);
      assert.equal((sec.match(/<li>/g) ?? []).length, 2);
      has(sec, "Keep your phone on, and pick up if an Arizona number you don't recognize calls.");
      assert.ok(sec.includes(`<li>Skipped ahead in the training? <a href="/#step1">Watch it again</a>.</li>`));
    });
    it("the same footer as /, no form, no video, no CTA, the query's personal data is not echoed, no bracket, no em dash, no $ or %, noindex", async () => {
      const home = (await get("/")).html.replaceAll("<!-- -->", "");
      assert.equal(html.match(FOOTER)[0], home.match(FOOTER)[0]);
      assert.doesNotMatch(html, /vsl-frame|vidalytics|data-application-form|<iframe|data-cta=|<form|<button/i);
      assert.doesNotMatch(html, /someone(@|%40)example\.com|Some(%20| )One/);
      assert.doesNotMatch(text(html), /[[\]]/);
      assert.doesNotMatch(html, /—/);
      assert.doesNotMatch(JSON.stringify(THANKYOU), /[—[\]$%]/);
      assert.doesNotMatch(text(html.replace(FOOTER, "")), /[$%]/);
      assert.match(html, NOINDEX);
      assert.match(html, /<link rel="canonical" href="[^"]*\/thank-you"/);
    });
    it("tracking: PageView + ViewContent only, after the query is stripped; never a Lead or a Schedule", () => {
      const src = readFileSync(new URL("../components/cream/ThankYouTracking.tsx", import.meta.url), "utf8");
      const body = src.slice(src.indexOf("useEffect(() => {"));
      const at = (s) => { const i = body.indexOf(s); assert.ok(i >= 0, s); return i; };
      assert.ok(at("replaceState") < at("initPixels()"), "the query is stripped before any tag loads");
      assert.ok(at("initPixels()") < at("once(EVENTS.pageView)") && at("once(EVENTS.pageView)") < at("once(EVENTS.viewContent"));
      assert.equal((body.match(/once\(/g) ?? []).length, 2);
      assert.doesNotMatch(body, /EVENTS\.(lead|schedule|qualifiedLead|confirmedView)/);
    });
  });

  describe("icons and the share image", () => {
    const abs = (p) => `${ORIGIN}${p}`.replace(/[.?]/g, "\\$&");
    it("/icon.svg: rounded green square (rx 14), one gold wheat stalk, every stroke at least 3 units of the 64 viewBox", async () => {
      const r = await fetch(`http://localhost:${PORT}/icon.svg`);
      assert.equal(r.status, 200);
      assert.match(r.headers.get("content-type"), /^image\/svg\+xml/);
      const svg = await r.text();
      assert.match(svg, /viewBox="0 0 64 64"/);
      assert.match(svg, /<rect width="64" height="64" rx="14" fill="#163B2D"\/>/);
      assert.match(svg, /stroke="#B98B4E"/);
      assert.equal((svg.match(/<path /g) ?? []).length, 6, "the stem and five grain strokes");
      for (const m of svg.matchAll(/stroke-width="([\d.]+)"/g)) assert.ok(Number(m[1]) >= 3, `stroke ${m[1]}`);
      assert.deepEqual([...new Set(svg.match(/#[0-9A-Fa-f]{6}\b/g))], ["#163B2D", "#B98B4E"]);
    });
    it("/apple-icon is a 180 × 180 PNG and /opengraph-image a 1200 × 630 PNG", async () => {
      for (const [path, w, h] of [["/apple-icon", 180, 180], ["/opengraph-image", 1200, 630]]) {
        const r = await fetch(`http://localhost:${PORT}${path}`);
        assert.equal(r.status, 200, path);
        assert.equal(r.headers.get("content-type"), "image/png", path);
        const png = Buffer.from(await r.arrayBuffer());
        assert.equal(png.subarray(1, 4).toString("latin1"), "PNG", path);
        assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [w, h], path);
      }
    });
    it("/, /confirmed and /thank-you: icon, apple-touch-icon, og:image (1200 × 630) and twitter:image, all absolute on NEXT_PUBLIC_SITE_URL", async () => {
      for (const path of ["/", "/confirmed", "/thank-you"]) {
        const { html } = await get(path);
        assert.match(html, /<link rel="icon" href="\/icon\.svg[^"]*"[^>]*type="image\/svg\+xml"/, `${path}: icon`);
        assert.match(html, /<link rel="apple-touch-icon" href="\/apple-icon[^"]*"[^>]*sizes="180x180"/, `${path}: apple icon`);
        assert.match(html, new RegExp(`<meta property="og:image" content="${abs("/opengraph-image")}[^"]*"`), `${path}: og:image`);
        assert.match(html, /<meta property="og:image:width" content="1200"\/><meta property="og:image:height" content="630"\/>/, `${path}: og size`);
        assert.match(html, new RegExp(`<meta name="twitter:image" content="${abs("/opengraph-image")}[^"]*"`), `${path}: twitter:image`);
      }
    });
  });
});

describe("QualifiedLead (ending ref)", () => {
  const withEnding = (ref, extra = {}) =>
    submission({ ...extra, mutate: (d) => { d.form_response.ending = { id: "end1", ref }; extra.mutate?.(d); } });
  it("the qualified ending: QualifiedLead is decided, event_id <lead_id>-QualifiedLead", async () => {
    const r = await post(withEnding(QUALIFIED_REF));
    assert.equal(r.status, 200);
    assert.equal(r.json.form, "vsl");
    assert.equal(r.json.qualified_event_id, `${fixture.form_response.hidden.lead_id}-QualifiedLead`);
    assert.equal(r.json.event_id, fixture.form_response.hidden.event_id, "the Lead keeps its own id");
  });
  it("any other ending, or none: no QualifiedLead", async () => {
    assert.equal((await post(withEnding("ending_disqualified"))).json.qualified_event_id, null);
    assert.equal((await post(submission())).json.qualified_event_id, null);
  });
  it("no lead_id: falls back to tf_<token>-QualifiedLead", async () => {
    const r = await post(withEnding(QUALIFIED_REF, { hidden: { lead_id: "" }, mutate: (d) => { d.form_response.token = "tok_q"; } }));
    assert.equal(r.json.qualified_event_id, "tf_tok_q-QualifiedLead");
  });
  it("a partial that names the qualified ending is still a partial", async () => {
    const body = withEnding(QUALIFIED_REF, { mutate: (d) => { d.form_response.response_type = "partial"; } });
    assert.deepEqual((await post(body)).json, { ok: true, skipped: "partial", form: "vsl" });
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
