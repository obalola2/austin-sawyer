// Signs the Close fixture with CLOSE_WEBHOOK_SIGNATURE_KEY (hex) and POSTs it
// to the local Close webhook. Usage:
//   CLOSE_WEBHOOK_SIGNATURE_KEY=<hex> npm run close:webhook:test [-- http://localhost:3000]
// With CLOSE_API_KEY unset the route answers {"ok":false,"skipped":"missing config"}:
// the signature path is what this exercises locally. Point the fixture's lead_id
// at a real Close lead and set CLOSE_API_KEY to run the full Purchase path.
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
