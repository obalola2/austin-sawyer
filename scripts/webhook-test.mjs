// Signs the fixture with TYPEFORM_WEBHOOK_SECRET and POSTs it to the local
// webhook. Usage:
//   TYPEFORM_WEBHOOK_SECRET=xyz npm run webhook:test [-- http://localhost:3000] [--bio | --webinar | --demo]
//
// Reads .env.local if present. The fixture's form_id is replaced with
// NEXT_PUBLIC_TYPEFORM_ID (or NEXT_PUBLIC_TYPEFORM_ID_BIO with --bio,
// NEXT_PUBLIC_TYPEFORM_ID_WEBINAR with --webinar, NEXT_PUBLIC_TYPEFORM_ID_DEMO
// with --demo) so the
// route's form gate accepts it; with neither set the fixture's placeholder id
// is sent and the expected answer is {"ok":true,"skipped":"unknown_form"}.
import { createHmac } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const envFile = resolve(process.cwd(), ".env.local");
if (existsSync(envFile)) {
  try {
    process.loadEnvFile(envFile);
  } catch {
    /* unreadable .env.local, fall through to the real environment */
  }
}

const args = process.argv.slice(2);
const bio = args.includes("--bio");
const webinar = args.includes("--webinar");
const demo = args.includes("--demo");
const base = args.find((a) => !a.startsWith("--")) ?? "http://localhost:3000";
const secret = process.env.TYPEFORM_WEBHOOK_SECRET;
if (!secret) {
  console.error("TYPEFORM_WEBHOOK_SECRET is required (same value as .env.local)");
  process.exit(1);
}

const fixture = JSON.parse(
  readFileSync(new URL("../__fixtures__/typeform-webhook.json", import.meta.url), "utf8")
);
const formId = demo
  ? process.env.NEXT_PUBLIC_TYPEFORM_ID_DEMO
  : webinar
  ? process.env.NEXT_PUBLIC_TYPEFORM_ID_WEBINAR
  : bio
    ? process.env.NEXT_PUBLIC_TYPEFORM_ID_BIO
    : process.env.NEXT_PUBLIC_TYPEFORM_ID;
if (formId) fixture.form_response.form_id = formId;
if (bio) {
  fixture.form_response.hidden.cta_source = "ig_bio";
  fixture.form_response.hidden.landing_path = "/bio";
}
if (webinar) {
  fixture.form_response.hidden.cta_source = "webinar";
  fixture.form_response.hidden.landing_path = "/webinar";
}
if (demo) {
  fixture.form_response.hidden.cta_source = "demo";
  fixture.form_response.hidden.landing_path = "/demo";
}
const raw = JSON.stringify(fixture);
const sig = "sha256=" + createHmac("sha256", secret).update(raw).digest("base64");

const res = await fetch(`${base}/api/webhooks/typeform`, {
  method: "POST",
  headers: { "Content-Type": "application/json", "Typeform-Signature": sig },
  body: raw,
});
console.log(res.status, await res.text());
