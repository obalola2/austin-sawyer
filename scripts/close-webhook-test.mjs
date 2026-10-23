// Smoke test for a DEPLOYED route: signs the Close fixture with
// CLOSE_WEBHOOK_SIGNATURE_KEY (hex) and POSTs it. The fixture's date is fixed,
// so against a real deployment the expected answer is {"ok":true,"skipped":"stale"}
// once it is more than 7 days old, or lead_fetch_failed (the lead id is fake).
// That proves signature + routing. The relay logic itself is covered by
// `npm test` (tests/close-webhook.test.mjs) against a mock Close API.
//   CLOSE_WEBHOOK_SIGNATURE_KEY=<hex> npm run close:webhook:test -- https://apply.quantfarmingteam.io
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";

const base = process.argv[2] ?? "http://localhost:3000";
const key = process.env.CLOSE_WEBHOOK_SIGNATURE_KEY;
if (!key) {
  console.error("CLOSE_WEBHOOK_SIGNATURE_KEY is required (hex signature_key of the subscription)");
  process.exit(1);
}
const raw = readFileSync(new URL("../__fixtures__/close-status-webhook.json", import.meta.url), "utf8");
const ts = String(Math.floor(Date.now() / 1000));
const hash = createHmac("sha256", Buffer.from(key, "hex")).update(ts + raw).digest("hex");

const res = await fetch(`${base}/api/webhooks/close`, {
  method: "POST",
  headers: { "Content-Type": "application/json", "close-sig-timestamp": ts, "close-sig-hash": hash },
  body: raw,
});
console.log(res.status, await res.text());
