// Signs the fixture with TYPEFORM_WEBHOOK_SECRET and POSTs it to the local
// webhook. Usage:
//   TYPEFORM_WEBHOOK_SECRET=xyz npm run webhook:test [-- http://localhost:3000]
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";

const base = process.argv[2] ?? "http://localhost:3000";
const secret = process.env.TYPEFORM_WEBHOOK_SECRET;
if (!secret) {
  console.error("TYPEFORM_WEBHOOK_SECRET is required (same value as .env.local)");
  process.exit(1);
}
const raw = readFileSync(new URL("../__fixtures__/typeform-webhook.json", import.meta.url), "utf8");
const sig = "sha256=" + createHmac("sha256", secret).update(raw).digest("base64");

const res = await fetch(`${base}/api/webhooks/typeform`, {
  method: "POST",
  headers: { "Content-Type": "application/json", "Typeform-Signature": sig },
  body: raw,
});
console.log(res.status, await res.text());
