// End-to-end tests for the Close → Meta relay against a MOCK Close API and
// the production build. Meta is left unconfigured on purpose: the route then
// answers with the event it WOULD have sent (capi.event, event_id, event_time,
// value, currency, match_keys, fbc_source), which is what these read.
//
//   npm test          (pretest runs `next build`)
//
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHmac } from "node:crypto";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { CLOSE_FIELDS } from "../config/tracking.ts";

const PORT = 3133;
const MOCK_PORT = 3134;
const SIG_KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
const F = CLOSE_FIELDS;

/* ── mock Close ──────────────────────────────────────────────────────────── */

const CONTACT = { name: "Test Applicant", emails: [{ email: "test@example.com", type: "office" }], phones: [{ phone: "+14805551234", type: "mobile" }] };
const NO_EMAIL_CONTACT = { name: "Spouse Person", emails: [], phones: [{ phone: "+14805550000", type: "mobile" }] };
const TF = (extra = {}) => ({ [`custom.${F.funnel}`]: "Typeform", ...extra });
const LEADS = {
  lead_TYPEFORM: TF({ [`custom.${F.leadId}`]: "11111111-2222-4333-8444-555555555555", [`custom.${F.fbc}`]: "fb.1.1760980000000.IwAR0stored", [`custom.${F.fbp}`]: "fb.1.1760980000000.1234567890", [`custom.${F.fbclid}`]: "IwAR0stored", [`custom.${F.source}`]: "meta", [`custom.${F.campaignId}`]: "120210000000000001" }),
  lead_NOLEADID: TF({ [`custom.${F.fbp}`]: "fb.1.1.2" }),
  lead_FBCLID_ONLY: TF({ [`custom.${F.fbclid}`]: "IwAR0click" }),
  lead_NO_META_IDS: TF(),
  lead_SPACED: { [`custom.${F.funnel}`]: "  typeform " },
  lead_ICLOSED: { [`custom.${F.funnel}`]: "iClosed", [`custom.${F.leadId}`]: "99999999-2222-4333-8444-555555555555" },
  lead_DMS: { [`custom.${F.funnel}`]: "DMs" },
  lead_YOUTUBE: { [`custom.${F.funnel}`]: "YouTube" },
  lead_NOFUNNEL: {},
  lead_NOOPP: TF(),
  lead_ZERO: TF(),
  lead_SECOND_CONTACT: TF(),
  lead_OPP_500: TF(),
  lead_OPP_404: TF(),
};
const CONTACTS = { lead_SECOND_CONTACT: [NO_EMAIL_CONTACT, CONTACT] };
const OPPS = {
  lead_NOOPP: [],
  lead_ZERO: [{ id: "oppo_Z", value: 0, value_currency: "USD", status_type: "won", date_won: "2026-10-22", date_updated: "2026-10-22T10:00:00" }],
  default: [
    { id: "oppo_ACTIVE", value: 999900, value_currency: "USD", status_type: "active", date_won: null, date_updated: "2026-10-23T12:00:00" },
    { id: "oppo_WON", value: 500000, value_currency: "usd", status_type: "won", date_won: "2026-10-22", date_updated: "2026-10-22T10:00:00" },
  ],
};
const writes = [];
let flakyCalls = 0;
const mock = createServer((req, res) => {
  const u = new URL(req.url, "http://x");
  const out = (o, code = 200) => { res.statusCode = code; res.setHeader("content-type", "application/json"); res.end(JSON.stringify(o)); };
  if (req.method !== "GET") { writes.push(`${req.method} ${u.pathname}`); return out({ error: "relay must be read-only" }, 405); }
  if (!req.headers.authorization?.startsWith("Basic ")) return out({ error: "no auth" }, 401);
  if (u.pathname.startsWith("/lead/")) {
    const id = u.pathname.split("/")[2];
    if (id === "lead_500") return out({ error: "boom" }, 500);
    if (id === "lead_FLAKY") { flakyCalls += 1; if (flakyCalls === 1) return out({ error: "boom" }, 503); return out({ id, ...TF(), contacts: [CONTACT] }); }
    const l = LEADS[id];
    if (!l) return out({ error: "not found" }, 404);
    return out({ id, status_label: "Closed", contacts: CONTACTS[id] ?? [CONTACT], ...l });
  }
  if (u.pathname === "/opportunity/") {
    const l = u.searchParams.get("lead_id");
    if (l === "lead_OPP_500") return out({ error: "boom" }, 500);
    if (l === "lead_OPP_404") return out({ error: "nf" }, 404);
    return out({ data: OPPS[l] ?? OPPS.default });
  }
  out({ error: "nf" }, 404);
});

/* ── app under test ──────────────────────────────────────────────────────── */

function startApp(port, env) {
  return spawn("node_modules/.bin/next", ["start", "-p", String(port)], {
    env: { ...process.env, CLOSE_API_BASE: `http://localhost:${MOCK_PORT}`, NEXT_PUBLIC_META_PIXEL_ID: "", META_CAPI_TOKEN: "", ...env },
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
  await new Promise((r) => mock.listen(MOCK_PORT, r));
  app = startApp(PORT, { CLOSE_API_KEY: "api_test", CLOSE_WEBHOOK_SIGNATURE_KEY: SIG_KEY });
  await waitFor(`http://localhost:${PORT}/api/webhooks/close`);
});
after(() => { app?.kill(); mock.close(); });

/* ── helpers ─────────────────────────────────────────────────────────────── */

const fixture = JSON.parse(readFileSync(new URL("../__fixtures__/close-status-webhook.json", import.meta.url), "utf8"));
let n = 0;
const naiveNow = (offsetMs = 0) => new Date(Date.now() - offsetMs).toISOString().replace("Z", "000"); // 2026-..T..:..:..123000, no offset
function delivery({ leadId = "lead_TYPEFORM", status = "Closed", objectType, action, date = naiveNow(), eventId } = {}) {
  const d = structuredClone(fixture);
  d.event.id = eventId ?? `ev_test_${++n}`;
  d.event.lead_id = d.event.data.lead_id = leadId;
  d.event.data.new_status_label = status;
  d.event.date_created = d.event.date_updated = date;
  if (objectType) d.event.object_type = objectType;
  if (action) d.event.action = action;
  return JSON.stringify(d);
}
function sign(body, key = SIG_KEY) {
  const ts = String(Math.floor(Date.now() / 1000));
  return { "close-sig-timestamp": ts, "close-sig-hash": createHmac("sha256", Buffer.from(key, "hex")).update(ts + body).digest("hex") };
}
async function post(body, { headers = sign(body), port = PORT } = {}) {
  const r = await fetch(`http://localhost:${port}/api/webhooks/close`, { method: "POST", headers: { "content-type": "application/json", ...headers }, body });
  const text = await r.text();
  let json = null;
  try { json = JSON.parse(text); } catch {}
  return { status: r.status, json, text };
}

/* ── tests ───────────────────────────────────────────────────────────────── */

describe("signature", () => {
  it("401 unsigned", async () => assert.equal((await post(delivery(), { headers: {} })).status, 401));
  it("401 bad hash", async () => {
    const body = delivery();
    assert.equal((await post(body, { headers: { "close-sig-timestamp": "1", "close-sig-hash": "00".repeat(32) } })).status, 401);
  });
  it("401 signature over a different timestamp", async () => {
    const body = delivery();
    const h = sign(body);
    h["close-sig-timestamp"] = String(Number(h["close-sig-timestamp"]) + 1);
    assert.equal((await post(body, { headers: h })).status, 401);
  });
  it("401 keyed on the hex STRING instead of its bytes", async () => {
    const body = delivery();
    const ts = String(Math.floor(Date.now() / 1000));
    const bad = createHmac("sha256", SIG_KEY).update(ts + body).digest("hex");
    assert.equal((await post(body, { headers: { "close-sig-timestamp": ts, "close-sig-hash": bad } })).status, 401);
  });
  it("400 on authenticated but unparseable JSON", async () => {
    const body = "{not json";
    assert.equal((await post(body)).status, 400);
  });
});

describe("odd-length / unset signature key (second server)", () => {
  const PORT2 = 3135;
  let app2;
  before(async () => { app2 = startApp(PORT2, { CLOSE_API_KEY: "api_test", CLOSE_WEBHOOK_SIGNATURE_KEY: SIG_KEY + "a" }); await waitFor(`http://localhost:${PORT2}/api/webhooks/close`); });
  after(() => app2?.kill());
  it("rejects every delivery when the configured key has odd length, even one signed with that key", async () => {
    const body = delivery();
    const r = await post(body, { port: PORT2, headers: sign(body, SIG_KEY + "a0") });
    assert.equal(r.status, 401);
  });
});

describe("preflight (no lead fetch)", () => {
  it("skips a plain lead:updated as unsubscribed_event", async () => {
    const r = await post(delivery({ objectType: "lead", action: "updated" }));
    assert.deepEqual(r.json, { ok: true, skipped: "unsubscribed_event" });
  });
  it("skips the deletion of a status-change activity", async () => {
    assert.deepEqual((await post(delivery({ action: "deleted" }))).json, { ok: true, skipped: "unsubscribed_event" });
  });
  it("skips a delivery naming no lead", async () => {
    const d = JSON.parse(delivery()); delete d.event.lead_id; delete d.event.data.lead_id;
    assert.deepEqual((await post(JSON.stringify(d))).json, { ok: true, skipped: "no_lead_id" });
  });
  it("skips a blank status label", async () => {
    assert.deepEqual((await post(delivery({ status: "  " }))).json, { ok: true, skipped: "no_status_label" });
  });
  it("skips an unmapped label BEFORE any fetch (unknown lead id never 404s)", async () => {
    assert.deepEqual((await post(delivery({ leadId: "lead_DOES_NOT_EXIST", status: "Ghosted" }))).json, { ok: true, skipped: "unmapped_status" });
  });
  it("opportunity status changes are subscribed but the table is empty: unmapped_status", async () => {
    assert.deepEqual((await post(delivery({ objectType: "activity.opportunity_status_change", status: "Won" }))).json, { ok: true, skipped: "unmapped_status" });
  });
  it("tolerates a body that is not a delivery at all", async () => {
    assert.deepEqual((await post("[]")).json, { ok: true, skipped: "unsubscribed_event" });
  });
});

describe("status map", () => {
  it("Closed → Purchase (standard) with the WON opportunity's value in units and currency upper-cased", async () => {
    const r = await post(delivery({ status: "Closed" }));
    assert.equal(r.status, 200);
    assert.equal(r.json.ok, true);
    assert.equal(r.json.capi.event, "Purchase");
    assert.equal(r.json.capi.value, 5000); // 500000 cents, won; the 9999 active one is ignored
    assert.equal(r.json.capi.currency, "USD");
    assert.equal(r.json.capi.ok, false); // Meta unconfigured in tests, still 200
  });
  it("Deposit Paid → DepositPaid, no value", async () => {
    const r = await post(delivery({ status: "Deposit Paid" }));
    assert.equal(r.json.capi.event, "DepositPaid");
    assert.equal(r.json.capi.value, undefined);
    assert.equal(r.json.capi.currency, undefined);
  });
  it("Booked → Schedule, no value", async () => {
    const r = await post(delivery({ status: "Booked" }));
    assert.equal(r.json.capi.event, "Schedule");
    assert.equal(r.json.capi.value, undefined);
  });
  it("No Show → NoShow, offer labels, no value", async () => {
    const r = await post(delivery({ status: "No Show" }));
    assert.equal(r.json.capi.event, "NoShow");
    assert.equal(r.json.capi.value, undefined);
  });
  it("NGMI and Opt-Out → Disqualified, no value", async () => {
    for (const status of ["NGMI", "Opt-Out"]) {
      const r = await post(delivery({ status }));
      assert.equal(r.json.capi.event, "Disqualified", status);
      assert.equal(r.json.capi.value, undefined, status);
    }
  });
  it("matches the label exactly as the CRM spells it", async () => {
    assert.deepEqual((await post(delivery({ status: "closed" }))).json, { ok: true, skipped: "unmapped_status" });
    assert.deepEqual((await post(delivery({ status: "No show" }))).json, { ok: true, skipped: "unmapped_status" });
    assert.deepEqual((await post(delivery({ status: "Opt Out" }))).json, { ok: true, skipped: "unmapped_status" });
  });
});

describe("event_id: <lead_id>-<EventName>, collapsing repeats", () => {
  it("uses the stored Typeform lead_id when present", async () => {
    const r = await post(delivery({ status: "Closed" }));
    assert.equal(r.json.capi.event_id, "11111111-2222-4333-8444-555555555555-Purchase");
  });
  it("falls back to the Close lead id", async () => {
    const r = await post(delivery({ leadId: "lead_NOLEADID", status: "Booked" }));
    assert.equal(r.json.capi.event_id, "lead_NOLEADID-Schedule");
  });
  it("the same status fired twice on one lead (two Close events) is ONE event_id", async () => {
    const a = await post(delivery({ status: "Booked" }));
    const b = await post(delivery({ status: "Booked" }));
    assert.equal(a.json.capi.event_id, b.json.capi.event_id);
  });
  it("three statuses on one lead are three distinct event_ids", async () => {
    const ids = new Set();
    for (const s of ["Booked", "Deposit Paid", "Closed"]) ids.add((await post(delivery({ status: s }))).json.capi.event_id);
    assert.equal(ids.size, 3);
  });
  it("the audience signals use the same scheme; NGMI and Opt-Out collapse to ONE Disqualified event_id", async () => {
    assert.equal((await post(delivery({ status: "No Show" }))).json.capi.event_id, "11111111-2222-4333-8444-555555555555-NoShow");
    const ngmi = (await post(delivery({ status: "NGMI" }))).json.capi.event_id;
    const optOut = (await post(delivery({ status: "Opt-Out" }))).json.capi.event_id;
    assert.equal(ngmi, "11111111-2222-4333-8444-555555555555-Disqualified");
    assert.equal(optOut, ngmi);
  });
});

describe("match keys", () => {
  it("sends em, ph, fn, ln, fbp and the STORED fbc", async () => {
    const r = await post(delivery({ status: "Booked" }));
    assert.deepEqual([...r.json.capi.match_keys].sort(), ["em", "fbc", "fbp", "fn", "ln", "ph"]);
    assert.equal(r.json.capi.fbc_source, "stored");
  });
  it("rebuilds fbc from fbclid when no fbc is stored", async () => {
    const r = await post(delivery({ leadId: "lead_FBCLID_ONLY", status: "Booked" }));
    assert.ok(r.json.capi.match_keys.includes("fbc"));
    assert.equal(r.json.capi.fbc_source, "rebuilt");
  });
  it("relays on email/phone/name alone when the lead has no Meta ids", async () => {
    const r = await post(delivery({ leadId: "lead_NO_META_IDS", status: "Booked" }));
    assert.deepEqual([...r.json.capi.match_keys].sort(), ["em", "fn", "ln", "ph"]);
    assert.equal(r.json.capi.fbc_source, "none");
  });
  it("primary contact is the first contact WITH an email, not contacts[0]", async () => {
    const r = await post(delivery({ leadId: "lead_SECOND_CONTACT", status: "Booked" }));
    assert.ok(r.json.capi.match_keys.includes("em"));
  });
});

describe("Purchase value from the opportunity", () => {
  it("skips when the lead has no opportunity", async () => {
    assert.deepEqual((await post(delivery({ leadId: "lead_NOOPP" }))).json, { ok: true, skipped: "no_opportunity_value" });
  });
  it("skips when the opportunity value is 0", async () => {
    assert.deepEqual((await post(delivery({ leadId: "lead_ZERO" }))).json, { ok: true, skipped: "no_opportunity_value" });
  });
  it("Schedule on the same lead does not need an opportunity", async () => {
    assert.equal((await post(delivery({ leadId: "lead_NOOPP", status: "Booked" }))).json.capi.event, "Schedule");
  });
  it("opportunity read 4xx → 200 opportunity_fetch_failed", async () => {
    const r = await post(delivery({ leadId: "lead_OPP_404" }));
    assert.equal(r.status, 200);
    assert.equal(r.json.skipped, "opportunity_fetch_failed");
  });
  it("opportunity read 5xx → 503 (transient, Close retries)", async () => {
    assert.equal((await post(delivery({ leadId: "lead_OPP_500" }))).status, 503);
  });
});

describe("Funnel gate (wrong_lead_type)", () => {
  it("an iClosed-funnel lead is relayed, with the same <lead_id>-Schedule id the iClosed webhook and /confirmed use", async () => {
    const r = (await post(delivery({ leadId: "lead_ICLOSED", status: "Booked" }))).json;
    assert.equal(r.capi.event, "Schedule");
    assert.equal(r.capi.event_id, "99999999-2222-4333-8444-555555555555-Schedule");
  });
  for (const [leadId, status] of [["lead_DMS", "Closed"], ["lead_YOUTUBE", "Deposit Paid"], ["lead_NOFUNNEL", "Booked"]]) {
    it(`skips ${leadId} on ${status}`, async () => {
      assert.deepEqual((await post(delivery({ leadId, status }))).json, { ok: true, skipped: "wrong_lead_type" });
    });
  }
  it("matches Funnel trimmed and case-insensitively", async () => {
    assert.equal((await post(delivery({ leadId: "lead_SPACED", status: "Deposit Paid" }))).json.capi.event, "DepositPaid");
  });
});

describe("event_time: the status change, UTC, 7-day cutoff", () => {
  it("reads a naive Close timestamp as UTC and sends it as event_time", async () => {
    const recent = naiveNow(60_000); // naive, no offset, as Close sends it
    const r = await post(delivery({ status: "Booked", date: recent }));
    assert.equal(r.json.capi.event_time, Math.floor(Date.parse(recent + "Z") / 1000));
  });
  it("skips a change older than 7 days as stale, never rewriting to now", async () => {
    const r = await post(delivery({ status: "Booked", date: naiveNow(8 * 86400_000) }));
    assert.deepEqual(r.json, { ok: true, skipped: "stale" });
  });
  it("relays a change 6 days old", async () => {
    assert.equal((await post(delivery({ status: "Booked", date: naiveNow(6 * 86400_000) }))).json.capi.event, "Schedule");
  });
  it("skips when the delivery carries no parseable time", async () => {
    assert.deepEqual((await post(delivery({ status: "Booked", date: "not a date" }))).json, { ok: true, skipped: "no_event_time" });
  });
});

describe("HTTP policy", () => {
  it("Close 404 on the lead → 200 lead_fetch_failed (never a retry loop)", async () => {
    const r = await post(delivery({ leadId: "lead_DOES_NOT_EXIST", status: "Booked" }));
    assert.equal(r.status, 200);
    assert.equal(r.json.skipped, "lead_fetch_failed");
    assert.equal(r.json.status, 404);
  });
  it("Close 5xx on the lead → 503, and the Close event id is forgotten so the retry is processed", async () => {
    const body = delivery({ leadId: "lead_FLAKY", status: "Booked", eventId: "ev_flaky" });
    assert.equal((await post(body)).status, 503);
    const retry = await post(body);
    assert.equal(retry.status, 200);
    assert.equal(retry.json.capi.event, "Schedule");
  });
  it("Close 5xx stays 503 on every attempt while it persists", async () => {
    const body = delivery({ leadId: "lead_500", status: "Booked", eventId: "ev_500" });
    assert.equal((await post(body)).status, 503);
    assert.equal((await post(body)).status, 503);
  });
  it("a repeated Close event id is a duplicate (remembered before the fetch)", async () => {
    const body = delivery({ status: "Booked", eventId: "ev_dup" });
    await post(body);
    assert.deepEqual((await post(body)).json, { ok: true, skipped: "duplicate" });
  });
  it("Meta failure is 200 with capi.ok false and a reason", async () => {
    const r = await post(delivery({ status: "Booked" }));
    assert.equal(r.status, 200);
    assert.equal(r.json.ok, true);
    assert.equal(r.json.capi.ok, false);
    assert.equal(r.json.capi.reason, "missing config");
  });
});

describe("read-only", () => {
  it("never issued a write to Close during this run", () => assert.deepEqual(writes, []));
});
