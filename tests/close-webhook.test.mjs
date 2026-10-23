// End-to-end tests for the Close → Meta relay against a MOCK Close API and
// the production build. Meta is left unconfigured on purpose: the route then
// answers with the event it WOULD have sent (event, event_id, value,
// currency), which is what these assertions read.
//
//   npm test          (pretest runs `next build`)
//
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHmac } from "node:crypto";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";

const PORT = 3133;
const MOCK_PORT = 3134;
const SIG_KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
const FIELDS = {
  funnel: "cf_Ty6gjCnmBnHkfsdyKx1CXGNJUbpjPrh6WJmP6jtDKzN",
  source: "cf_T9yEhFpjy5emHa9gF9jvHJzFw5Z84nE5sfLqEywnECo",
  campaignId: "cf_Sj6GA4JQmyqbFZmo5LUYGp4VStMv5EoKA1SSZ05i5As",
};

/* ── mock Close ──────────────────────────────────────────────────────────── */

const LEADS = {
  lead_TYPEFORM: { funnel: "Typeform" },
  lead_TYPEFORM_SPACED: { funnel: "  typeform " }, // trimmed + case-insensitive match
  lead_DMS: { funnel: "DMs" },
  lead_YOUTUBE: { funnel: "YouTube" },
  lead_NOFUNNEL: { funnel: undefined },
  lead_NOOPP: { funnel: "Typeform" },
  lead_ZERO: { funnel: "Typeform" },
};
const OPPS = {
  lead_NOOPP: [],
  lead_ZERO: [{ id: "oppo_Z", value: 0, value_currency: "USD", status_type: "won", date_won: "2026-10-22", date_updated: "2026-10-22T10:00:00" }],
  default: [
    { id: "oppo_ACTIVE", value: 999900, value_currency: "USD", status_type: "active", date_won: null, date_updated: "2026-10-23T12:00:00" },
    { id: "oppo_WON", value: 500000, value_currency: "usd", status_type: "won", date_won: "2026-10-22", date_updated: "2026-10-22T10:00:00" },
  ],
};
const writes = [];
const mock = createServer((req, res) => {
  const u = new URL(req.url, "http://x");
  const out = (o, code = 200) => { res.statusCode = code; res.setHeader("content-type", "application/json"); res.end(JSON.stringify(o)); };
  if (req.method !== "GET") { writes.push(`${req.method} ${u.pathname}`); return out({ error: "relay must be read-only" }, 405); }
  if (!req.headers.authorization?.startsWith("Basic ")) return out({ error: "no auth" }, 401);
  if (u.pathname.startsWith("/lead/")) {
    const id = u.pathname.split("/")[2];
    const l = LEADS[id];
    if (!l) return out({ error: "not found" }, 404);
    const lead = { id, status_label: "Closed", contacts: [{ name: "Test Applicant", emails: [{ email: "test@example.com", type: "office" }], phones: [{ phone: "+14805551234", type: "mobile" }] }] };
    if (l.funnel !== undefined) lead[`custom.${FIELDS.funnel}`] = l.funnel;
    lead[`custom.${FIELDS.source}`] = "meta";
    lead[`custom.${FIELDS.campaignId}`] = "120210000000000001";
    return out(lead);
  }
  if (u.pathname === "/opportunity/") return out({ data: OPPS[u.searchParams.get("lead_id")] ?? OPPS.default });
  out({ error: "nf" }, 404);
});

/* ── app under test ──────────────────────────────────────────────────────── */

let app;
async function waitFor(url, ms = 30000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    try { const r = await fetch(url, { method: "POST" }); if (r.status === 401) return; } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`app did not start on ${url}`);
}

before(async () => {
  await new Promise((r) => mock.listen(MOCK_PORT, r));
  app = spawn("node_modules/.bin/next", ["start", "-p", String(PORT)], {
    env: {
      ...process.env,
      CLOSE_API_BASE: `http://localhost:${MOCK_PORT}`,
      CLOSE_API_KEY: "api_test",
      CLOSE_WEBHOOK_SIGNATURE_KEY: SIG_KEY,
      NEXT_PUBLIC_META_PIXEL_ID: "",
      META_CAPI_TOKEN: "",
    },
    stdio: ["ignore", "ignore", "inherit"],
  });
  await waitFor(`http://localhost:${PORT}/api/webhooks/close`);
});
after(() => { app?.kill(); mock.close(); });

/* ── helpers ─────────────────────────────────────────────────────────────── */

const fixture = JSON.parse(readFileSync(new URL("../__fixtures__/close-status-webhook.json", import.meta.url), "utf8"));
let n = 0;
function statusChange({ leadId = "lead_TYPEFORM", status = "Closed", changed = ["status_id", "status_label"] } = {}) {
  const ev = structuredClone(fixture);
  ev.event.id = `ev_test_${++n}`;
  ev.event.lead_id = ev.event.object_id = ev.event.data.id = leadId;
  ev.event.data.status_label = status;
  ev.event.changed_fields = changed;
  return JSON.stringify(ev);
}
async function post(body, { sign = true } = {}) {
  const ts = String(Math.floor(Date.now() / 1000));
  const headers = { "content-type": "application/json" };
  if (sign) {
    headers["close-sig-timestamp"] = ts;
    headers["close-sig-hash"] = createHmac("sha256", Buffer.from(SIG_KEY, "hex")).update(ts + body).digest("hex");
  }
  const r = await fetch(`http://localhost:${PORT}/api/webhooks/close`, { method: "POST", headers, body });
  const text = await r.text();
  let json = null;
  try { json = JSON.parse(text); } catch {}
  return { status: r.status, json, text };
}

/* ── tests ───────────────────────────────────────────────────────────────── */

describe("signature", () => {
  it("rejects an unsigned request", async () => {
    const r = await post(statusChange(), { sign: false });
    assert.equal(r.status, 401);
  });
  it("rejects a bad hash", async () => {
    const ts = String(Math.floor(Date.now() / 1000));
    const r = await fetch(`http://localhost:${PORT}/api/webhooks/close`, {
      method: "POST", body: statusChange(),
      headers: { "close-sig-timestamp": ts, "close-sig-hash": "00".repeat(32) },
    });
    assert.equal(r.status, 401);
  });
});

describe("status map", () => {
  it("Closed → Purchase with the WON opportunity's value in units", async () => {
    const r = await post(statusChange({ status: "Closed" }));
    assert.equal(r.status, 200);
    assert.equal(r.json.event, "Purchase");
    assert.equal(r.json.value, 5000); // 500000 cents, won; the 9999 active one is ignored
    assert.equal(r.json.currency, "USD");
    assert.equal(r.json.event_id, "purchase_lead_TYPEFORM_oppo_WON");
  });
  it("Deposit Paid → DepositPaid custom event, no value", async () => {
    const r = await post(statusChange({ status: "Deposit Paid" }));
    assert.equal(r.status, 200);
    assert.equal(r.json.event, "DepositPaid");
    assert.equal(r.json.value, undefined);
    assert.equal(r.json.currency, undefined);
    assert.match(r.json.event_id, /^depositpaid_lead_TYPEFORM_ev_test_\d+$/);
  });
  it("Booked → Schedule", async () => {
    const r = await post(statusChange({ status: "Booked" }));
    assert.equal(r.json.event, "Schedule");
  });
  it("ignores an unmapped status", async () => {
    const r = await post(statusChange({ status: "Ghosted" }));
    assert.deepEqual(r.json, { ok: true, skipped: "status_not_mapped", status: "Ghosted" });
  });
  it("ignores an update that did not change status", async () => {
    const r = await post(statusChange({ changed: ["description"] }));
    assert.deepEqual(r.json, { ok: true, skipped: "not_a_status_change" });
  });
});

describe("Purchase value", () => {
  it("skips when the lead has no opportunity", async () => {
    const r = await post(statusChange({ leadId: "lead_NOOPP" }));
    assert.deepEqual(r.json, { ok: true, skipped: "no_opportunity_value" });
  });
  it("skips when the opportunity value is 0", async () => {
    const r = await post(statusChange({ leadId: "lead_ZERO" }));
    assert.deepEqual(r.json, { ok: true, skipped: "no_opportunity_value" });
  });
});

describe("Funnel gate (wrong_lead_type)", () => {
  for (const [leadId, status] of [["lead_DMS", "Closed"], ["lead_YOUTUBE", "Deposit Paid"], ["lead_NOFUNNEL", "Booked"]]) {
    it(`skips ${leadId} on ${status}`, async () => {
      const r = await post(statusChange({ leadId, status }));
      assert.equal(r.status, 200);
      assert.equal(r.json.skipped, "wrong_lead_type");
      assert.equal(r.json.event, undefined);
    });
  }
  it("matches Funnel trimmed and case-insensitively", async () => {
    const r = await post(statusChange({ leadId: "lead_TYPEFORM_SPACED", status: "Deposit Paid" }));
    assert.equal(r.json.event, "DepositPaid");
  });
});

describe("read-only", () => {
  it("never issued a write to Close during this run", () => {
    assert.deepEqual(writes, []);
  });
});
