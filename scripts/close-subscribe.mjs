// Creates the Close webhook subscription (lead.updated → /api/webhooks/close)
// and prints its signature_key ONCE. Put that value in CLOSE_WEBHOOK_SIGNATURE_KEY.
// Usage:
//   CLOSE_API_KEY=api_xxx npm run close:subscribe [-- https://apply.quantfarmingteam.io]
// Pass `list` as the URL to print existing subscriptions instead.
const target = process.argv[2] ?? process.env.NEXT_PUBLIC_SITE_URL ?? "https://apply.quantfarmingteam.io";
const key = process.env.CLOSE_API_KEY;
if (!key) {
  console.error("CLOSE_API_KEY is required");
  process.exit(1);
}
const auth = "Basic " + Buffer.from(`${key}:`).toString("base64");
const headers = { Authorization: auth, "Content-Type": "application/json", Accept: "application/json" };

if (target === "list") {
  const res = await fetch("https://api.close.com/api/v1/webhook/", { headers });
  console.log(res.status, JSON.stringify(await res.json(), null, 2));
  process.exit(0);
}

const url = `${target.replace(/\/$/, "")}/api/webhooks/close`;
const res = await fetch("https://api.close.com/api/v1/webhook/", {
  method: "POST",
  headers,
  body: JSON.stringify({ url, events: [{ object_type: "lead", action: "updated" }] }),
});
const json = await res.json();
console.log(res.status, JSON.stringify({ id: json.id, status: json.status, url: json.url, events: json.events }, null, 2));
if (json.signature_key) {
  console.log("\nCLOSE_WEBHOOK_SIGNATURE_KEY=" + json.signature_key);
  console.log("Shown once. Add it to Vercel: vercel env add CLOSE_WEBHOOK_SIGNATURE_KEY production --scope blackpod");
}
