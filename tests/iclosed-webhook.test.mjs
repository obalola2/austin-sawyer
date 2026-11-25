// End-to-end tests for the iClosed webhook against the production build and a
// MOCK Meta Graph API (META_GRAPH_API_URL points the CAPI sender at it), so
// what is asserted is what would actually have been sent: event names, event
// ids, hashed match keys, and that a repeat is sent once. The same server runs
// with FACTSHEET_PUBLIC=true, which is the one place the factsheet route's
// 200 is checked.
//
//   npm test          (pretest builds)
//
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const PORT = 3137;
const META_PORT = 3138;
const TOKEN = "iclosed-test-token";
const PIXEL = "123456789012345";
// NEXT_PUBLIC_SITE_URL is inlined at build when .env.local sets it, so the
// test has to expect THAT value (same rule as typeform-webhook.test.mjs).
const envFile = resolve(process.cwd(), ".env.local");
if (existsSync(envFile)) {
  try { process.loadEnvFile(envFile); } catch { /* unreadable .env.local */ }
}
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://apply.example.test";
const ORIGIN = SITE_URL.replace(/\/$/, "");
const sha = (v) => createHash("sha256").update(v).digest("hex");

/* ── mock Meta ───────────────────────────────────────────────────────────── */

let received = [];
let failNext = 0;
const meta = createServer((req, res) => {
  let raw = "";
  req.on("data", (c) => (raw += c));
  req.on("end", () => {
    if (failNext > 0) { failNext -= 1; res.statusCode = 500; return res.end("{}"); }
    const u = new URL(req.url, "http://x");
    received.push({ path: u.pathname, token: u.searchParams.get("access_token"), ...JSON.parse(raw).data[0] });
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ events_received: 1 }));
  });
});

/* ── app under test ──────────────────────────────────────────────────────── */

let app;
before(async () => {
  await new Promise((r) => meta.listen(META_PORT, r));
  app = spawn("node_modules/.bin/next", ["start", "-p", String(PORT)], {
    env: { ...process.env, ICLOSED_WEBHOOK_TOKEN: TOKEN, NEXT_PUBLIC_META_PIXEL_ID: PIXEL, META_CAPI_TOKEN: "capi-test-token", META_TEST_EVENT_CODE: "", META_GRAPH_API_URL: `http://localhost:${META_PORT}`, NEXT_PUBLIC_SITE_URL: SITE_URL, FACTSHEET_PUBLIC: "true" },
    stdio: ["ignore", "ignore", "inherit"],
  });
  const t0 = Date.now();
  for (;;) {
    try { if ((await fetch(`http://localhost:${PORT}/api/webhooks/iclosed`, { method: "POST" })).status === 401) break; } catch {}
    if (Date.now() - t0 > 30000) throw new Error("app did not start");
    await new Promise((r) => setTimeout(r, 250));
  }
});
after(() => { app?.kill(); meta.close(); });
beforeEach(() => { received = []; failNext = 0; });

/* ── helpers ─────────────────────────────────────────────────────────────── */

let n = 0;
/** A fresh lead per test, so the route's once-only ledger never crosses tests. */
const lead = () => ({ lead_id: `lead-${++n}`, event_id: `ev-${n}` });
/** Shape 1: the widget params as named keys in the tracking data. */
const named = (ids, extra = {}) => ({ utm_source: "meta", utm_campaign: "bf", fbc: "fb.1.1700000000000.IwAR0click", fbp: "fb.1.1700000000000.123456", fbclid: "IwAR0click", cta_source: "step1", landing_path: "/?utm_source=meta", ...ids, ...extra });
/** Shape 2: the same params as utmKey_# / utmValue_# pairs. */
const numbered = (params) => Object.fromEntries(Object.entries(params).flatMap(([k, v], i) => [[`utmKey_${i + 1}`, k], [`utmValue_${i + 1}`, v]]));
const contact = (status, tracking, extra = {}) => ({ hookType: "Contact created", status, email: " Test@Example.com ", phoneNumber: "(480) 555-0100", firstName: "Test", ipAddress: "203.0.113.7", ...tracking, ...extra });
const booked = (tracking) => ({ hookType: "Call booked", invitee: { email: "test@example.com", text_reminder_number: "+14805550100", firstName: "Test" }, event: { type: "Strategy", start_time: "2026-11-27T10:00:00" }, tracking });
async function post(body, token = TOKEN) {
  const q = token === null ? "" : `?token=${encodeURIComponent(token)}`;
  const r = await fetch(`http://localhost:${PORT}/api/webhooks/iclosed${q}`, { method: "POST", headers: { "content-type": "application/json" }, body: typeof body === "string" ? body : JSON.stringify(body) });
  const t = await r.text();
  let json = null;
  try { json = JSON.parse(t); } catch {}
  return { status: r.status, json };
}

/* ── tests ───────────────────────────────────────────────────────────────── */

describe("auth", () => {
  it("401 with no token, a wrong token, and a prefix of the right one; nothing is sent", async () => {
    const body = contact("Potential", named(lead()));
    assert.equal((await post(body, null)).status, 401);
    assert.equal((await post(body, "nope")).status, 401);
    assert.equal((await post(body, TOKEN.slice(0, -1))).status, 401);
    assert.equal(received.length, 0);
  });
  it("400 on an authenticated but unparseable body", async () => {
    assert.equal((await post("{nope")).status, 400);
  });
});

describe("stage mapping", () => {
  it("Contact created · Potential → Lead, event_id = the event_id param, full match keys", async () => {
    const ids = lead();
    const r = await post(contact("Potential", named(ids)));
    assert.deepEqual(r.json, { ok: true, capi: true, event: "Lead", event_id: ids.event_id });
    assert.equal(received.length, 1);
    const e = received[0];
    assert.equal(e.path, `/v21.0/${PIXEL}/events`);
    assert.equal(e.event_name, "Lead");
    assert.equal(e.event_id, ids.event_id);
    assert.equal(e.action_source, "website");
    assert.equal(e.event_source_url, `${ORIGIN}/?utm_source=meta`);
    assert.deepEqual(e.user_data, {
      em: [sha("test@example.com")],
      ph: [sha("14805550100")],
      external_id: [sha(ids.lead_id)],
      fbc: "fb.1.1700000000000.IwAR0click",
      fbp: "fb.1.1700000000000.123456",
      client_ip_address: "203.0.113.7",
    });
    assert.equal(e.custom_data.lead_id, ids.lead_id);
    assert.equal(e.custom_data.cta_source, "step1");
    assert.equal(e.custom_data.fbclid, "IwAR0click");
    assert.equal(e.custom_data.utm_campaign, "bf");
    assert.equal("test_event_code" in e, false);
  });
  it("Potential with no event_id param falls back to <lead_id>-Lead", async () => {
    const ids = lead();
    const r = await post(contact("Potential", named({ lead_id: ids.lead_id })));
    assert.equal(r.json.event_id, `${ids.lead_id}-Lead`);
  });
  it("Contact created · Qualified → QualifiedLead, <lead_id>-QualifiedLead", async () => {
    const ids = lead();
    const r = await post(contact("Qualified", named(ids)));
    assert.deepEqual(r.json, { ok: true, capi: true, event: "QualifiedLead", event_id: `${ids.lead_id}-QualifiedLead` });
    assert.equal(received[0].event_name, "QualifiedLead");
  });
  it("Contact created · Disqualified → Disqualified, <lead_id>-Disqualified, the Close relay's shape", async () => {
    const ids = lead();
    const r = await post(contact("Disqualified", named(ids)));
    assert.equal(r.json.event_id, `${ids.lead_id}-Disqualified`);
    const e = received[0];
    assert.equal(e.event_name, "Disqualified");
    assert.equal(e.action_source, "system_generated");
    assert.equal(e.custom_data.content_type, "dq");
    assert.equal("event_source_url" in e, false);
  });
  it("Call booked → Schedule, <lead_id>-Schedule, email and phone from the invitee block", async () => {
    const ids = lead();
    const r = await post(booked(named(ids)));
    assert.deepEqual(r.json, { ok: true, capi: true, event: "Schedule", event_id: `${ids.lead_id}-Schedule` });
    const e = received[0];
    assert.equal(e.event_name, "Schedule");
    assert.equal(e.action_source, "system_generated");
    assert.equal(e.custom_data.content_name, "sales_call");
    assert.deepEqual(e.user_data.em, [sha("test@example.com")]);
    assert.deepEqual(e.user_data.ph, [sha("14805550100")]);
  });
  it("matching is case-insensitive, and Contact by status reads as Contact created", async () => {
    const ids = lead();
    const r = await post({ ...contact("  qualified ", named(ids)), hookType: "contact BY status" });
    assert.equal(r.json.event, "QualifiedLead");
  });
  it("cancelled, rescheduled and outcome are logged only; other stages and hooks are ignored; all 200, nothing sent", async () => {
    for (const hookType of ["Call cancelled", "Call rescheduled", "Call outcome added", "Outcome added"]) {
      const r = await post({ ...booked(named(lead())), hookType });
      assert.equal(r.status, 200);
      assert.equal(r.json.skipped, "log_only", hookType);
    }
    assert.equal((await post(contact("Strategy call booked", named(lead())))).json.skipped, "unmapped");
    assert.equal((await post({ ...contact("Qualified", named(lead())), hookType: "Contact updated" })).json.skipped, "unmapped");
    assert.equal((await post({ hello: "world" })).json.skipped, "unmapped");
    assert.equal(received.length, 0);
  });
  it("no lead_id and no email: skipped", async () => {
    assert.equal((await post({ hookType: "Call booked", invitee: { firstName: "X" } })).json.skipped, "no_identity");
    assert.equal(received.length, 0);
  });
});

describe("both param shapes", () => {
  it("numbered utmKey_# / utmValue_# pairs give the same event as named keys", async () => {
    const a = lead();
    const b = lead();
    await post(contact("Potential", named(a)));
    await post(contact("Potential", numbered(named(b))));
    assert.equal(received.length, 2);
    const [x, y] = received;
    assert.equal(y.event_id, b.event_id);
    assert.deepEqual(y.user_data, { ...x.user_data, external_id: [sha(b.lead_id)] });
    assert.deepEqual({ ...y.custom_data, lead_id: null }, { ...x.custom_data, lead_id: null });
  });
  it("numbered pairs nested in a sub-object are found too; a named key wins over a pair", async () => {
    const ids = lead();
    const r = await post({ hookType: "Call booked", invitee: { email: "test@example.com" }, tracking: { lead_id: ids.lead_id, ...numbered({ lead_id: "from-the-pair", fbp: "fb.1.1.999" }) } });
    assert.equal(r.json.event_id, `${ids.lead_id}-Schedule`);
    assert.equal(received[0].user_data.fbp, "fb.1.1.999");
  });
});

describe("once only", () => {
  it("Potential fires twice per lead (email, then phone): one Lead is sent", async () => {
    const ids = lead();
    const first = await post(contact("Potential", named(ids), { phoneNumber: undefined }));
    const second = await post(contact("Potential", named(ids)));
    assert.equal(first.json.capi, true);
    assert.deepEqual(second.json, { ok: true, skipped: "duplicate", event: "Lead", event_id: ids.event_id });
    assert.equal(received.length, 1);
  });
  it("the same Call booked delivered twice: one Schedule", async () => {
    const body = booked(named(lead()));
    await post(body);
    assert.equal((await post(body)).json.skipped, "duplicate");
    assert.equal(received.length, 1);
  });
  it("a different event for the same lead is not a duplicate", async () => {
    const ids = lead();
    await post(contact("Potential", named(ids)));
    await post(contact("Qualified", named(ids)));
    await post(booked(named(ids)));
    assert.deepEqual(received.map((e) => e.event_name), ["Lead", "QualifiedLead", "Schedule"]);
  });
  it("a transient Meta failure is 503 and is NOT recorded, so the retry sends", async () => {
    const body = contact("Qualified", named(lead()));
    failNext = 1;
    assert.equal((await post(body)).status, 503);
    assert.equal(received.length, 0);
    assert.equal((await post(body)).json.capi, true);
    assert.equal(received.length, 1);
  });
});

describe("/api/factsheet with FACTSHEET_PUBLIC=true", () => {
  it("200: the whole file from /private, as a PDF download, never indexed or cached", async () => {
    const r = await fetch(`http://localhost:${PORT}/api/factsheet`);
    assert.equal(r.status, 200);
    assert.match(r.headers.get("content-type"), /^application\/pdf/);
    assert.match(r.headers.get("content-disposition"), /^attachment; filename=".+\.pdf"$/);
    assert.match(r.headers.get("x-robots-tag"), /noindex/);
    assert.match(r.headers.get("cache-control"), /no-store/);
    const served = Buffer.from(await r.arrayBuffer());
    assert.equal(served.subarray(0, 5).toString(), "%PDF-");
    assert.ok(served.equals(readFileSync(new URL("../private/factsheet.pdf", import.meta.url))), "served bytes equal private/factsheet.pdf");
  });
  it("still no static URL for it", async () => {
    assert.equal((await fetch(`http://localhost:${PORT}/factsheet.pdf`)).status, 404);
  });
});
