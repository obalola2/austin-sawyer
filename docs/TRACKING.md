# Tracking: Sawyer / QuantFarming VSL

One page (`/`), one CTA, one form. Same spine as julia-lp / raph-lp:
attribution captured at module scope → `track()` fans out to Meta pixel + GA4 +
dataLayer with a shared `event_id` → Typeform popup carries attribution as
hidden fields → browser **Lead** fires from the popup `onSubmit` → signed webhook
relays the server-side **Lead** via CAPI with the same `event_id` → Meta dedupes
browser + server on `(event_name, event_id)` → the same webhook upserts the lead
into Close with the ad attribution on the lead record.

Config lives in `config/tracking.ts`. Nothing else reads env for tracking.

## 1. Environment keys

| Key | Where | Scope |
|---|---|---|
| `NEXT_PUBLIC_META_PIXEL_ID` | Meta Events Manager → Data Sources | public + server (CAPI) |
| `META_CAPI_TOKEN` | Events Manager → Settings → Conversions API | **server only** |
| `META_TEST_EVENT_CODE` | Events Manager → Test Events | server, temporary |
| `NEXT_PUBLIC_GA4_ID` | GA4 Admin → Data Streams (G-…) | public |
| `NEXT_PUBLIC_TYPEFORM_ID` | form.typeform.com/to/**id** | public |
| `TYPEFORM_WEBHOOK_SECRET` | Typeform → Connect → Webhooks | **server only** |
| `CLOSE_API_KEY` | Close → Settings → Developer → API Keys | **server only** |
| `NEXT_PUBLIC_VIDALYTICS_ID` | embed snippet `vidalytics_embed_{ID}` | public |
| `NEXT_PUBLIC_VIDALYTICS_ACCOUNT_ID` | embed snippet `/embeds/{ACCOUNT}/{ID}/` | public |
| `NEXT_PUBLIC_SITE_URL` | `https://apply.quantfarmingteam.io` | public + server |
| `NEXT_PUBLIC_TIKTOK_PIXEL_ID` | TikTok Events Manager, **OFF** | public |
| `NEXT_PUBLIC_GOOGLE_ADS_ID` / `_LEAD_LABEL` | Google Ads conversion, **OFF** | public |
| `NEXT_PUBLIC_TRACK_DEBUG` | `true` locally only | public |

TikTok and Google Ads are scaffolded in `lib/pixels.ts` behind
`VENDORS.tiktok.enabled` / `VENDORS.googleAds.enabled` (both `false`). Flip the
flag **and** set the id to go live.

## 2. Attribution (captured on load, persisted 90 days)

`lib/attribution.ts` runs at module scope on first client load, before the
pixel inits. Stored in `localStorage` + cookie `qf_attr`.

| Field | Source | Rule |
|---|---|---|
| `utm_source/medium/campaign/content/term` | URL | new value wins over stored |
| `fbclid` | URL | new value wins |
| `campaign_id`, `adset_id`, `ad_id` | URL (`{{campaign.id}}` `{{adset.id}}` `{{ad.id}}`) | new value wins |
| `fbp` | `_fbp` cookie | re-read on every `getAttribution()` |
| `fbc` | `_fbc` cookie, else **rebuilt** `fb.1.<ts>.<fbclid>` and written to `_fbc` | rebuilt before `fbq('init')` |
| `landing_path` | first pathname + query | first touch wins |
| `referrer` | `document.referrer` | first touch wins |
| `lead_id` | generated UUID | once per visitor |

## 3. Typeform hidden fields (create ALL, exact names)

```
lead_id  event_id  cta_source
utm_source  utm_medium  utm_campaign  utm_content  utm_term
fbclid  campaign_id  adset_id  ad_id  fbc  fbp
landing_path  referrer
```

Typeform silently drops hidden fields that don't exist on the form.
`event_id` is the dedup key. Without it every Lead counts twice.
`gclid` and `ttclid` are not carried: this is a Meta-only stack.

Meta ad URL template (Ads Manager → ad → Website URL / URL parameters):

```
?utm_source=meta&utm_medium=paid&utm_campaign={{campaign.name}}&utm_term={{adset.name}}&utm_content={{ad.name}}&campaign_id={{campaign.id}}&adset_id={{adset.id}}&ad_id={{ad.id}}
```

Webhook URL: `https://apply.quantfarmingteam.io/api/webhooks/typeform`,
secret = `TYPEFORM_WEBHOOK_SECRET`. Partial responses are refused in code.

Optional: a short-text question with ref `first_name` / `last_name` is hashed
into CAPI `fn` / `ln` for better match quality.

## 4. Event map

| Event | Where | Meta | GA4 | Notes |
|---|---|---|---|---|
| `PageView` | every route | standard | ✓ | `once()` per page load |
| `ViewContent` | `/` | standard | ✓ | VSL frame ≥50% visible; `content_name: vsl` |
| `vsl_play` | `/` | custom | ✓ | first `play` on the Vidalytics `<video>` |
| `vsl_watch_25/50/75/100` | `/` | custom | ✓ | `timeupdate` ratio; 100 at ≥95% or `ended` |
| `cta_click` | `/` | custom | ✓ | `cta_source: hero` |
| `application_start` | `/` | custom | ✓ | Typeform popup `onReady` |
| **`Lead`** | `/` popup `onSubmit` | standard | ✓ | browser half, immediate; `event_id` = hidden field |
| **`Lead`** (server) | webhook → CAPI | standard | n/a | **source of truth**; same `event_id` → deduped |

Every browser event also lands in `window.dataLayer` with the full
attribution payload merged in.

### Lead: identical to julia-lp / raph-lp

1. CTA click → `openApplication()` mints **one** `event_id` per page load and
   builds the popup with it in the hidden fields. Reopening reuses the
   instance; the id is never re-minted.
2. Typeform `onSubmit` → browser `Lead` fires immediately, client-side, with
   that `event_id` (`once()`, so a double callback cannot double-fire).
3. ~800ms later (so the pixel beacon is on the wire) the same handler closes
   the popup and sends the top window to `/thank-you`. **UX only**: that page
   mounts no analytics and fires nothing, and no tracking depends on reaching
   it. Do NOT enable Typeform's "redirect on completion" setting; the redirect
   lives in code so the Lead always goes first.
4. Typeform webhook → CAPI `Lead` (server-side, the source of truth) with the
   same `event_id`, hashed email / phone / `external_id` (= `lead_id`), `fbp`,
   `fbc`, UA. Meta merges the pair on `(Lead, event_id)`.

GA4 receives every event under its Meta name **and**, for the two that have a
standard counterpart, a twin with the GA4 standard name so built-in reports
populate: `PageView` also sends `page_view`, and `ViewContent` also sends `view_item`.
Same payload and `event_id` on both.

Set the Meta **AEM** priority on the dataset: Lead › vsl_watch_50 › vsl_play ›
ViewContent › PageView (adjust once traffic runs).

### Close CRM push (same webhook)

`lib/close.ts`, on when `CLOSE_API_KEY` is set. Runs after the CAPI send, and
also when CAPI is unconfigured so a missing Meta token never loses a lead.
Upsert by applicant email: an existing Close lead with that email (Typeform's
own Close integration, a setter, a repeat applicant) gets the attribution
fields written onto it and nothing is created; otherwise a lead + contact
(name, email, phone) is created. Empty values are never written, so an update
cannot blank a hand-filled field. A retryable Close failure returns 503 and
Typeform retries; the upsert makes the retry safe.

| Close lead field | From hidden field | Written on |
|---|---|---|
| Source | `utm_source` | create + update |
| Medium | `utm_medium` | create + update |
| Campaign | `utm_campaign` | create + update |
| Ad Set | `utm_term` | create + update |
| Ad Name | `utm_content` | create + update |
| Campaign ID | `campaign_id` | create + update |
| Adset ID | `adset_id` | create + update |
| Ad ID | `ad_id` | create + update |
| Time Lead Came In | `form_response.submitted_at` | create only |
| Funnel | constant `Typeform` | create only |

Field ids are in `config/tracking.ts` `CLOSE_FIELDS`. The webhook response
reports `crm: "created" | "updated" | "skipped"` (skipped = no API key).

## 5. Local check

```bash
cp .env.example .env.local   # fill ids; set NEXT_PUBLIC_TRACK_DEBUG=true
npm run dev
# console shows [attr] / [pixel] / [track] lines; window.__qfDebug.getAttribution()
TYPEFORM_WEBHOOK_SECRET=<same as .env.local> npm run webhook:test
# → 200 {"ok":true,"capi":true,"crm":"created"}
#   (capi:{ok:false,reason:"missing config"} with no Meta token; crm:"skipped" with no CLOSE_API_KEY)
```

Pre-launch: Events Manager → Test Events with `META_TEST_EVENT_CODE`, submit a
real test application, confirm ONE Lead with both browser + server rows merged,
then remove the test code.
