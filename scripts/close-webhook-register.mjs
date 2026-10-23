// Creates, lists or deletes the Close webhook subscription that feeds
// app/api/webhooks/close/route.ts, and prints the org's lead custom fields so
// CLOSE_FIELDS in config/tracking.ts can be checked.
//
//   CLOSE_API_KEY=api_…  SITE_URL=https://apply.quantfarmingteam.io \
//     npm run close:register                 # create
//   npm run close:register -- --list         # every subscription
//   npm run close:register -- --delete whsub_…
//   npm run close:register -- --fields       # lead custom fields + cf_ ids
//
// Reads .env.local if present, so the two variables can live there. SITE_URL
// falls back to NEXT_PUBLIC_SITE_URL and must be https: Close will not
// deliver to localhost.
//
// THE EVENT LIST IS NOT TYPED HERE. It is imported from config/tracking.ts
// (Node strips the types), so the subscription Close holds and the pairs the
// route accepts cannot drift apart. Node prints a MODULE_TYPELESS_PACKAGE_JSON
// warning for that import; it is harmless, and the npm script silences it.
//
// THE signature_key IS PRINTED EXACTLY ONCE, BY THE CREATE CALL. Close never
// shows it again. Put it in Vercel as CLOSE_WEBHOOK_SIGNATURE_KEY before
// traffic reaches the route: unset, the route 401s every delivery and after 3
// days of 401s Close PAUSES the subscription.
//
// One subscription per URL. A second one for the same URL doubles every
// delivery (Meta still counts one, the logs do not). --list first.

import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { CLOSE_WEBHOOK_EVENTS } from "../config/tracking.ts";

const envFile = resolve(process.cwd(), ".env.local");
if (existsSync(envFile)) {
  try {
    process.loadEnvFile(envFile);
  } catch {
    /* unreadable .env.local, fall through to the real environment */
  }
}

const API = "https://api.close.com/api/v1";
const ROUTE_PATH = "/api/webhooks/close";

const apiKey = process.env.CLOSE_API_KEY;
if (!apiKey) {
  console.error("CLOSE_API_KEY is not set (Close → Settings → Developer → API Keys). Nothing was called.");
  process.exit(1);
}
const auth = "Basic " + Buffer.from(`${apiKey}:`).toString("base64");

async function close(method, path, body) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: auth,
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  if (!res.ok) {
    console.error(`${method} ${path} → HTTP ${res.status}`);
    console.error(typeof json === "string" ? json : JSON.stringify(json, null, 2));
    process.exit(1);
  }
  return json;
}

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const valueOf = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

if (flag("--list")) {
  const { data = [] } = await close("GET", "/webhook/");
  if (!data.length) console.log("No webhook subscriptions in this org.");
  for (const s of data) {
    console.log(
      [
        s.id,
        s.status,
        s.url,
        (s.events ?? []).map((e) => `${e.object_type}:${e.action}`).join(", "),
        s.pause_reason ? `paused: ${s.pause_reason}` : "",
      ]
        .filter(Boolean)
        .join("  ")
    );
  }
  process.exit(0);
}

if (flag("--delete")) {
  const id = valueOf("--delete");
  if (!id || !id.startsWith("whsub_")) {
    console.error("Usage: --delete <whsub_id>   (ids from --list)");
    process.exit(1);
  }
  await close("DELETE", `/webhook/${encodeURIComponent(id)}/`);
  console.log(`Deleted ${id}. CLOSE_WEBHOOK_SIGNATURE_KEY in Vercel is now dead weight until a new subscription is created.`);
  process.exit(0);
}

if (flag("--fields")) {
  const { data = [] } = await close("GET", "/custom_field/lead/");
  console.log("Lead custom fields. Compare the ids against CLOSE_FIELDS in config/tracking.ts:\n");
  for (const f of data) {
    const choices = Array.isArray(f.choices) && f.choices.length ? `  [${f.choices.join(" | ")}]` : "";
    console.log(`${f.id}  ${f.name}  (${f.type})${choices}`);
  }
  process.exit(0);
}

/* ── create ──────────────────────────────────────────────────────────────── */

const siteUrl = (process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
if (!/^https:\/\//.test(siteUrl)) {
  console.error(
    `SITE_URL must be the deployed https origin (got ${JSON.stringify(siteUrl || "")}). ` +
      "Close will not deliver to localhost, and http:// gives verify_ssl nothing to verify."
  );
  process.exit(1);
}
const url = `${siteUrl}${ROUTE_PATH}`;

const existing = await close("GET", "/webhook/");
const dupe = (existing.data ?? []).find((s) => s.url === url);
if (dupe && !flag("--force")) {
  console.error(
    `A subscription for ${url} already exists: ${dupe.id} (${dupe.status}). ` +
      "Delete it first (--delete <id>) or pass --force to create a second one, which doubles every delivery."
  );
  process.exit(1);
}

const created = await close("POST", "/webhook/", {
  url,
  verify_ssl: true,
  events: CLOSE_WEBHOOK_EVENTS.map((e) => ({ object_type: e.object_type, action: e.action })),
});

console.log(`Created ${created.id}  (${created.status})`);
console.log(`  url:     ${created.url}`);
console.log(`  events:  ${(created.events ?? []).map((e) => `${e.object_type}:${e.action}`).join(", ")}`);
console.log("");
console.log(`  signature_key: ${created.signature_key}`);
console.log("");
console.log("Put that value in Vercel as CLOSE_WEBHOOK_SIGNATURE_KEY (Production), then redeploy:");
console.log("  vercel env add CLOSE_WEBHOOK_SIGNATURE_KEY production --scope blackpod");
console.log("It is shown ONCE. Without it the route answers 401 to every delivery and Close");
console.log("pauses the subscription after three days of failures.");
