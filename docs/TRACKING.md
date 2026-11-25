# Tracking: Sawyer / QuantFarming VSL

Three landing pages, three forms, one spine. `/` is the Education + Black
Friday page on the cream theme: the VSL in Step 1 and the application
Typeform embedded INLINE in Step 2 (`NEXT_PUBLIC_TYPEFORM_ID`, see §6);
`/bio` is the Instagram-bio page (no video) and opens a SEPARATE Typeform in a
popup (`NEXT_PUBLIC_TYPEFORM_ID_BIO`, `cta_source: ig_bio`,
`landing_path: /bio`); `/webinar` is the live-training registration page and
opens a THIRD Typeform (`NEXT_PUBLIC_TYPEFORM_ID_WEBINAR`,
`cta_source: webinar`, `landing_path: /webinar`, see §5). `/demo` is retired:
it 308-redirects to `/` with its query string, and `/demo/thank-you` to
`/thank-you`.
All forms are declared in `APPLICATION_FORMS` (`config/tracking.ts`). Same
spine as julia-lp / raph-lp:
attribution captured at module scope → `track()` fans out to Meta pixel + GA4 +
dataLayer with a shared `event_id` → the Typeform carries attribution as
hidden fields → browser **Lead** fires from the form's `onSubmit` → signed webhook
relays the server-side **Lead** via CAPI with the same `event_id` → Meta dedupes
browser + server on `(event_name, event_id)`. Typeform → Close is owned by
**Make**; a Close webhook relays lead status changes back to CAPI (§4).

Config lives in `config/tracking.ts`. Nothing else reads env for tracking
(the server-only tokens are read where they are used, and `FACTSHEET_PUBLIC`
in `app/confirmed/page.tsx`).

## 1. Environment keys

| Key | Where | Scope |
|---|---|---|
| `NEXT_PUBLIC_META_PIXEL_ID` | Meta Events Manager → Data Sources | public + server (CAPI) |
| `META_CAPI_TOKEN` | Events Manager → Settings → Conversions API | **server only** |
| `META_TEST_EVENT_CODE` | Events Manager → Test Events | server, temporary |
| `NEXT_PUBLIC_GA4_ID` | GA4 Admin → Data Streams (G-…) | public |
| `NEXT_PUBLIC_TYPEFORM_ID` | form.typeform.com/to/**id**, the application form embedded inline on `/`; unset → "Applications open soon." in the form column | public + server (webhook gate) |
| `NEXT_PUBLIC_TYPEFORM_ENDING_QUALIFIED_REF` | the `ref` of that form's QUALIFIED ending (Typeform → the ending → its block reference); unset → every ending button goes to `/confirmed` and no `QualifiedLead` is sent | public + server (webhook) |
| `NEXT_PUBLIC_TYPEFORM_ID_BIO` | the separate bio form opened from `/bio` | public + server (webhook gate) |
| `NEXT_PUBLIC_TYPEFORM_ID_WEBINAR` | the webinar registration form opened from `/webinar`; unset → "Registration opens soon" toast | public + server (webhook gate) |
| `TYPEFORM_WEBHOOK_SECRET` | Typeform → Connect → Webhooks, ONE value typed on ALL THREE forms' webhooks | **server only** |
| `CLOSE_API_KEY` | Close → Settings → Developer → API Keys | **server only** |
| `CLOSE_WEBHOOK_SIGNATURE_KEY` | printed once by `npm run close:register` | **server only** |
| `NEXT_PUBLIC_VIDALYTICS_ID` | the Step 1 video on `/`: embed snippet `vidalytics_embed_{ID}` | public |
| `NEXT_PUBLIC_VIDALYTICS_ACCOUNT_ID` | same snippet, `/embeds/{ACCOUNT}/{ID}/`; both or neither | public |
| `NEXT_PUBLIC_VIDALYTICS_WEBINAR_ID` / `_WEBINAR_ACCOUNT_ID` | the `/webinar` hero video's own embed snippet, both or neither | public |
| `FACTSHEET_PUBLIC` | `true` shows the factsheet download card on `/confirmed`. Default off. Read at build | server, build time |
| `NEXT_PUBLIC_ICLOSED_URL` | the iClosed scheduler URL. Only read while `APPLICATION_PROVIDER` is `"iclosed"` (§6) | public |
| `ICLOSED_WEBHOOK_TOKEN` | a long random string you choose; goes on the iClosed webhook URLs as `?token=` (§6) | **server only** |
| `NEXT_PUBLIC_SITE_URL` | `https://apply.quantfarmingteam.io` | public + server |
| `NEXT_PUBLIC_TIKTOK_PIXEL_ID` | TikTok Events Manager, **OFF** | public |
| `NEXT_PUBLIC_GOOGLE_ADS_ID` / `_LEAD_LABEL` | Google Ads conversion, **OFF** | public |
| `NEXT_PUBLIC_TRACK_DEBUG` | `true` locally only | public |

Every `NEXT_PUBLIC_*` value is inlined at build, and `/` and `/confirmed` are
prerendered, so **any change to a key in this table needs a redeploy**, the
server-only ones included (a redeploy is how Vercel hands a function its new
env). `NEXT_PUBLIC_TYPEFORM_ID_DEMO` and `NEXT_PUBLIC_VIDALYTICS_DEMO_*` are no
longer read by anything and can be deleted from Vercel.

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

## 3. Typeform hidden fields (create ALL 16, exact names, on ALL THREE forms)

```
lead_id  event_id  cta_source
utm_source  utm_medium  utm_campaign  utm_content  utm_term
fbclid  campaign_id  adset_id  ad_id  fbc  fbp
landing_path  referrer
```

Typeform silently drops hidden fields that don't exist on the form.
`event_id` is the dedup key. Without it every Lead counts twice.
`gclid` and `ttclid` are not carried: this is a Meta-only stack.

`cta_source` and `landing_path` per form (`APPLICATION_FORMS` in
`config/tracking.ts`):

| Form | Page | `cta_source` | `landing_path` | After submit |
|---|---|---|---|---|
| `vsl` (`NEXT_PUBLIC_TYPEFORM_ID`, inline) | `/` | the last CTA clicked before the form mounted (`step1`, `room`, `included`, `selective`, `faq`, `closer`, `sticky`), else `direct` | captured first touch | nothing: the ending screen stays in the card; the qualified ending's button goes to `/confirmed?lead_id=…` (§6) |
| `bio` (`NEXT_PUBLIC_TYPEFORM_ID_BIO`, popup) | `/bio` | `ig_bio` (forced) | `/bio` (forced) | `/bio/thank-you` |
| `webinar` (`NEXT_PUBLIC_TYPEFORM_ID_WEBINAR`, popup) | `/webinar` | `webinar` (forced) | `/webinar` (forced) | `/webinar/thank-you` |

So a `/bio` applicant is attributed to `/bio` (and `event_source_url` ends in
`/bio`) even if the visitor first landed on `/` weeks earlier. Everything else
(`lead_id`, UTMs, Meta ids, `referrer`) is the stored attribution on both.

Meta ad URL template (Ads Manager → ad → Website URL / URL parameters):

```
?utm_source=meta&utm_medium=paid&utm_campaign={{campaign.name}}&utm_term={{adset.name}}&utm_content={{ad.name}}&campaign_id={{campaign.id}}&adset_id={{adset.id}}&ad_id={{ad.id}}
```

Webhook URL: `https://apply.quantfarmingteam.io/api/webhooks/typeform`,
secret = `TYPEFORM_WEBHOOK_SECRET`, configured on **all three** forms with the
**same** secret. The route matches `form_response.form_id` against the three
configured ids and answers `200 {skipped: "unknown_form"}` for anything else
(a form this app never opened carries no hidden fields and would relay a Lead
nobody saw); an unset id never matches. Every accepted Lead is logged
(`[webhook] Lead received` / `Lead relayed to CAPI`) and answered with
`form: "vsl" | "bio" | "webinar"`. Partial responses are refused in code.

Optional: a short-text question with ref `first_name` / `last_name` is hashed
into CAPI `fn` / `ln` for better match quality.

## 4. Event map

| Event | Where | Meta | GA4 | Notes |
|---|---|---|---|---|
| `PageView` | every route | standard | ✓ | `once()` per page load |
| `ViewContent` | `/`, `/bio`, `/webinar`, `/confirmed` | standard | ✓ | `/`: Step 1 video frame ≥50% visible, `content_name: vsl`; `/bio`: hero CTA block ≥50% visible, `content_name: bio`; `/webinar`: hero video frame ≥50% visible, `content_name: webinar`; `/confirmed`: header band, `content_name: confirmed` |
| `vsl_play` | `/`, `/webinar` | custom | ✓ | first `play` on the Vidalytics `<video>`; never on `/bio`, `/bio/thank-you`, `/confirmed` (no video) or `/webinar/thank-you` (untracked embed). Vidalytics' own native pixel stays OFF |
| `vsl_watch_25/50/75/100` | `/`, `/webinar` | custom | ✓ | `timeupdate` ratio; 100 at ≥95% or `ended` |
| `cta_click` | `/`, `/bio`, `/webinar` | custom | ✓ | on `/`: `cta_source` is the button itself, `step1 \| room \| included \| selective \| faq \| closer \| sticky`; `ig_bio` on `/bio` with `cta_button: nav \| hero`; `webinar` on `/webinar` with `cta_button: nav \| hero \| mid \| final \| sticky` (`cta_button` is params only, never a hidden field) |
| `application_start` | `/`, `/bio`, `/webinar` | custom | ✓ | on `/` the inline form's `onStarted` (first interaction, see §6); on the popups `onReady`; same `cta_source` rule as the hidden field |
| **`Lead`** | `/` inline `onSubmit`, `/bio` and `/webinar` popup `onSubmit` | standard | ✓ (+ `generate_lead`) | browser half, immediate; `event_id` = hidden field. Never on `/confirmed` |
| `confirmed_view` | `/confirmed` | not sent | ✓ | GA4 + dataLayer only, once, with the `lead_id` from the URL |
| `WebinarRegistration` | `/webinar` popup `onSubmit` | custom | ✓ | browser only, fired right after the Lead with the SAME `event_id`; `cta_source: webinar` |
| **`Lead`** (server) | webhook → CAPI | standard | n/a | **source of truth**; same `event_id` → deduped |
| `QualifiedLead` (server) | Typeform webhook → CAPI | custom | n/a | only when `form_response.ending.ref` equals `NEXT_PUBLIC_TYPEFORM_ENDING_QUALIFIED_REF`; `event_id` = `<lead_id>-QualifiedLead`; same user_data as the Lead; no browser twin |
| **`Schedule`** (server) | Close webhook → CAPI | standard | n/a | lead status → `Booked`; `content_name: sales_call` |
| **`DepositPaid`** (server) | Close webhook → CAPI | custom | n/a | lead status → `Deposit Paid`; no value |
| **`Purchase`** (server) | Close webhook → CAPI | standard | n/a | lead status → `Closed`; value from the opportunity |
| `NoShow` (server) | Close webhook → CAPI | custom | n/a | lead status → `No Show`; audience signal only, never an optimization event |
| `Disqualified` (server) | Close webhook → CAPI | custom | n/a | lead status → `NGMI` (`content_type: dq`) or `Opt-Out` (`content_type: opt_out`); audience signal only, never an optimization event |

Every browser event also lands in `window.dataLayer` with the full
attribution payload merged in.

### Lead: identical to julia-lp / raph-lp

1. One `event_id` is minted per page load and put in the form's hidden
   fields: on `/` when the inline form mounts (`mountInlineApplication()`), on
   `/bio` and `/webinar` on the first CTA click (`openApplication()`).
   Remounting or reopening reuses it; the id is never re-minted.
2. Typeform `onSubmit` → browser `Lead` fires immediately, client-side, with
   that `event_id` (`once()`, so a double callback cannot double-fire).
3. What happens next is UX only, and no tracking depends on it. On `/`
   nothing navigates: the form's ending screen stays in the card (§6). On the
   popups, ~800ms later (so the pixel beacon is on the wire) the handler
   closes the popup and sends the window to `/bio/thank-you` or
   `/webinar/thank-you` (PageView only). `/thank-you` is kept as a fallback
   page and fires nothing. Do NOT enable Typeform's "redirect on completion"
   setting on ANY form.
4. Typeform webhook → CAPI `Lead` (server-side, the source of truth) with the
   same `event_id`, hashed email / phone / `external_id` (= `lead_id`), `fbp`,
   `fbc`, UA. Meta merges the pair on `(Lead, event_id)`.

GA4 receives every event under its Meta name **and**, for the three that have
a standard counterpart, a twin with the GA4 standard name so built-in reports
populate: `PageView` also sends `page_view`, `ViewContent` also sends
`view_item`, and `Lead` also sends `generate_lead`.
Same payload and `event_id` on both.

Set the Meta **AEM** priority on the dataset: Lead › vsl_watch_50 › vsl_play ›
ViewContent › PageView (adjust once traffic runs).

### Typeform → Close: owned by Make, not this repo

Nothing in this codebase writes to Close. Make creates the lead and contact
from the Typeform submission and fills the attribution fields (Source, Medium,
Campaign, Ad Set, Ad Name, Campaign ID, Adset ID, Ad ID, Funnel = Typeform)
from the same hidden fields listed in §3. `CLOSE_API_KEY` here is read-only:
`lib/close.ts` only GETs the lead and its opportunities for the relay below.

### Close → CAPI: Schedule, DepositPaid, Purchase, NoShow, Disqualified

`app/api/webhooks/close/route.ts` + `lib/close.ts` (pure decision + read-only
Close fetches). Same shape as caleb-lp's relay, with one deliberate difference:
the purchase value is read from the opportunity, never a constant.

**Subscription.** `CLOSE_WEBHOOK_EVENTS` in `config/tracking.ts`:
`activity.lead_status_change:created` and
`activity.opportunity_status_change:created`. A status change is its own object
type in Close, created once per transition with `old_status_label` →
`new_status_label`; `lead:updated` would deliver every edit. The register
script imports the same constant, so the subscription and the route cannot
drift. Create it with `npm run close:register` (loads `.env.local`, needs
`CLOSE_API_KEY` and an https `SITE_URL`; `--list`, `--delete <id>`,
`--fields`; refuses a duplicate URL unless `--force`). It prints the
`signature_key` once.

**Signature.** `close-sig-hash` = hex HMAC-SHA256 of `close-sig-timestamp +
body`, keyed with the hex-DECODED `signature_key`. Missing key, missing
header, non-hex or odd-length key → 401 for everything.

**Decision, in order** (`preflight()` then `planRelay()`, both pure):

1. Subscribed `(object_type, action)`? else `unsubscribed_event`.
2. A lead id? else `no_lead_id`. A `new_status_label`? else `no_status_label`.
3. Label in `CLOSE_LEAD_STATUS_EVENTS` (or the opportunity table, empty today)?
   else `unmapped_status`. Nothing above costs an API call.
4. Fetch the lead (`GET /lead/{id}/`).
5. Funnel = `Typeform`, trimmed, case-insensitive? else `wrong_lead_type`
   (DM and YouTube leads never saw the pixel).
6. `event_time` = the activity's `date_updated` / `date_created`, naive
   timestamps parsed as UTC. Unparseable → `no_event_time`. Older than 7 days →
   `stale`. Never rewritten to now.
7. Build the event.

| Close status | CAPI event | custom_data |
|---|---|---|
| `Booked` | `Schedule` (standard) | `content_name: sales_call` |
| `Deposit Paid` | `DepositPaid` (custom) | `content_name: qft_coaching`, `content_category: high_ticket`, no value |
| `Closed` | `Purchase` (standard) | offer labels + `value`, `currency` from the opportunity |
| `No Show` | `NoShow` (custom) | `content_name: qft_coaching`, `content_category: high_ticket`, no value |
| `NGMI` | `Disqualified` (custom) | offer labels + `content_type: dq` (setter/closer disqualified the lead), no value |
| `Opt-Out` | `Disqualified` (custom) | offer labels + `content_type: opt_out` (lead asked to stop contact), no value |

`NGMI` and `Opt-Out` are two reasons for the same outcome and share one event
name on purpose: one audience, one `event_id` per lead (`<lead_id>-Disqualified`);
`content_type` keeps the reason. The Funnel gate (step 5) runs before every row,
including these.

Every event also carries `close_lead_id`, `close_status`, `lead_id` and the
attribution read back off the lead (Source, Medium, Campaign, Ad Set, Ad Name,
Campaign ID, Adset ID, Ad ID).

**event_id** = `<stored Typeform lead_id, else Close lead id>-<EventName>` for
every event, so a status set, unset and set again, or a re-delivered webhook,
is ONE conversion. `action_source: system_generated`, no `event_source_url`.

**Match keys** from the lead: hashed email and phone, first and last name
(split from the primary contact's name), `fbp` and `fbc` from the Close custom
fields Make writes. `fbc` is rebuilt as `fb.1.<event ms>.<fbclid>` when only
`fbclid` is stored. Primary contact = the first contact WITH an email, else the
first contact.

**Purchase value.** `GET /opportunity/?lead_id=`: the won opportunity
(latest `date_won`), else the most recently updated one; cents → units;
`value_currency` upper-cased. No opportunity, or value 0 / empty → skipped at
info level with `no_opportunity_value`. A purchase with value 0 is never sent.

**HTTP status is a retry instruction.** Close retries non-2xx with backoff for
72h and pauses the subscription after 3 days of total failure.

| Status | When |
|---|---|
| 401 | bad or missing signature, or the key is unset |
| 400 | authenticated but unparseable JSON |
| 503 | the Close lead or opportunity read was 5xx / 429 / network. The Close event id is forgotten so the retry is processed. |
| 200 | everything decided: every skip above, a sent event, a Meta failure (`capi.ok: false`), Close 4xx (`lead_fetch_failed`, `opportunity_fetch_failed`), `no_api_key`, unhandled error |

The duplicate ledger (Close event id, per instance) is written BEFORE the lead
fetch so a fast re-delivery is a `duplicate`; it is cleared on a transient
fetch failure.

### Audiences

Four relayed events are the sources for exclusion audiences: `NoShow`,
`Disqualified`, `Schedule` and `Purchase`. Build each in Ads Manager →
Audiences → Create → Website → the pixel → the event name → 180 days, then
exclude them from prospecting so people who already booked, bought, no-showed
or were disqualified stop being served the ad.

`NoShow` and `Disqualified` exist ONLY for this. They must never be selected as
a campaign's optimization event: the algorithm would learn to find people who
do not show up or do not qualify.

## 5. Webinar (`/webinar`, `/webinar/thank-you`)

**Content lives in one file: `data/webinar.ts`.** Date and time (`startsAt`,
ISO with offset), platform label, the announcement line, headline (incl. the
system name), sub, the proof bar line, the results section (heading, image,
explanation), host pull quote, bio and photo path, the 4 stat tiles and the
optional 3-row top-results list, the two "Read both sides" lists, the
disclaimer block, the 4 "what to expect" modules, 3 testimonials, 3 member
screenshot paths, the Black Friday offer (amount, deadline, terms), the urgency close, the risk line and the CTA label +
microcopy. Unknowns are marked in `[BRACKETS]` (`[TIME]`, `[DEADLINE]`, `[SYSTEM NAME]`,
`[PROOF LINE]`, `[RESULTS HEADING]`, `[RESULTS EXPLANATION]`, `[PULL QUOTE]`,
`[HOST BIO]`, `[9-fig]`, `[XXX]`, `[X]`, `[TESTIMONIAL]`, `[SCREENSHOT]`,
`[HEADSHOT]`): search the file for `[` before launch. The weekday, every
printed date, the countdown, the sticky bar and both calendar exports are
derived from `startsAt` (`lib/webinar.ts`). The time prints as `[TIME] ET`
until `timeConfirmed` is set to `true`; the countdown and calendar links use
`startsAt` either way, so set the real time before the form goes live.

**Page order.** Announcement line · sticky nav · hero (video, date +
countdown, h1, sub, CTA) · proof bar · results · host · "Our results, out in
the open" · "Read both sides" + CTA · disclaimer block · "What to expect
inside the livestream" · members · Black Friday offer · urgency close · footer. Two blocks are
conditional and ship OFF: the results section renders only once
`results.image.src` is set, and the top-results list only once all three rows
have a `label` and a `result`. The offer's discount is the only dollar figure allowed: the tests fail on a
`$` anywhere else on the page or in the data file, and on return, gain or
profit wording inside the offer block.

**Registration.** Every "Save my seat" (nav, hero, mid = under the "Read both
sides" columns, final, sticky = the bottom bar) is an `ApplyButton` on the `webinar` form: `cta_click`
(`cta_source: webinar`, `cta_button: nav | hero | mid | final | sticky`) → Typeform popup with the same 16 hidden fields, `cta_source`
forced to `webinar` and `landing_path` forced to `/webinar` → `onSubmit` fires
the browser `Lead` (standard) and then `WebinarRegistration` (custom) with the
same `event_id` → 800ms → `/webinar/thank-you`. With
`NEXT_PUBLIC_TYPEFORM_ID_WEBINAR` unset the button fires `cta_click`, shows a
"Registration opens soon" toast and opens nothing.

**Sticky bar.** `components/StickyCta.tsx`: fixed to the bottom, date and time
on the left, "Save my seat" on the right, safe-area padded. It is hidden and
`inert` until the hero CTA has scrolled out of view above the viewport, and
hides again when the visitor scrolls back up to it. Its button is the same
`ApplyButton` (same popup, same hidden fields); only `cta_button: sticky`
tells it apart. There is no inline `#register` form.

**Server side.** The webinar form is in `APPLICATION_FORMS`, so the Typeform
webhook accepts it (same URL, same shared secret, all 16 hidden fields on the
form) and relays the CAPI `Lead` with the same `event_id`, `event_source_url`
ending in `/webinar`. `WebinarRegistration` has no server twin: it is a
browser-only label on top of the deduplicated Lead. Whether a webinar
registrant becomes a Close lead is Make's scenario, not this repo.

**Video.** The hero embed uses its own ids
(`NEXT_PUBLIC_VIDALYTICS_WEBINAR_ID` + `_WEBINAR_ACCOUNT_ID`) through the same
`VideoPlayer`, and reports the same `vsl_play` / `vsl_watch_*` events; split
them from the VSL's in GA4 by `page_path`.

**`/webinar/thank-you`.** PageView only. No Lead, no ViewContent. The date and
time, "Add to calendar" (a Google Calendar link and `/webinar/calendar.ics`,
both generated from `data/webinar.ts`), and a "While you wait" block with the
VSL from `/`, mounted untracked (`<VideoPlayer tracked={false} />`) so
registrants rewatching it do not add to `vsl_play` / `vsl_watch_*`.

Both routes are `noindex, nofollow` (`app/webinar/layout.tsx`); the `.ics`
response carries `X-Robots-Tag: noindex`.

## 6. Home (`/`), `/confirmed` and the cream theme

**The theme.** `/`, `/confirmed`, `/terms`, `/privacy` and `/disclosures` use
the cream theme in `components/cream/` (`CreamTheme.tsx` + `cream.css`): cream
`#F6F3EC`, panel `#FBF9F5`, hairline `#E6E1D6`, ink `#1D1F1C`, muted
`#5F665F`, forest green `#163B2D`, dark green `#0F2A20`, gold `#B98B4E` /
hover `#A77A41`, Source Serif 4 for display and Inter for body. Everything is
scoped under the `.demo` wrapper with `--d-*` tokens; `/bio`, `/webinar` and
`/thank-you` still use the dark tokens in `app/globals.css`.

**Content lives in data files.** `data/home.ts` holds every line on `/` and
the shared footer; `data/confirmed.ts` holds `/confirmed`; `data/offer.ts`
holds the Black Friday deadline and everything derived from it.

**Pending copy is `null`, and null is not rendered.** A block whose required
copy is null is left out, a list item whose text is null is dropped, and a
section with nothing left is not rendered at all. Filling the null turns it
on. Nothing in `[BRACKETS]` can reach the page: `npm run copy:check` imports
the data files and fails on any square bracket in `home.ts`, `confirmed.ts` or
`offer.ts`, on the draft's placeholder markers and on an em dash in any data
file. It runs before every `npm run build` (`prebuild`). The footer is the one
block with a fallback instead of a gap: until the draft's Education /
Testimonials / Risk paragraphs are all filled it prints the previous page's
Performance / General disclosures, so no page ships without a risk
disclosure.

**The offer clock.** `data/offer.ts` has `endsAt`
(`2026-11-30T23:59:00-07:00`, Arizona, no DST) and `offerState(now)`, which
returns every offer-dependent string: the line under each CTA, the FAQ line
and the closer's label, heading, body and button. The date and time printed
are formatted from `endsAt`, never typed. At `endsAt` they all swap to the
evergreen variant in the same file. `lib/offer-state.ts` evaluates it on the
SERVER inside a `"use cache"` function with the `minutes` profile, which
makes `/` regenerate at most a minute after it goes stale (build output:
`/ Revalidate 1m, Expire 1h`). So crawlers and visitors get the right copy in
the HTML with no deploy and no client-side swap; the first request after a
quiet spell of under an hour can still receive the previous render while the
new one is generated behind it.

**Page order.** Social proof row · headline · 3 stat tiles · Step 1 bar +
video + CTA · Step 2 bar + application card · 01 the problem · 02 the room ·
03 the Harvest Method (dark band, inline SVG) · 04 what's included · 05
students · 06 mentor · the team · 07 is this for you · FAQ · closer (dark
band) · footer, plus a mobile sticky bar. No performance or return figures:
the tests fail on any `$` that is not the discount in a price context, on any
`%` other than the payout split tile and the pull line's "the 1%", on
performance wording, and on brackets and em dashes.

**CTAs scroll, they do not open.** Every Apply button
(`components/cream/ApplyCta.tsx`) is a link to `#apply` (smooth scroll is
CSS) that fires `cta_click` with its own `cta_source` and remembers it
(`lib/cta-source.ts`). The mobile sticky bar (`StickyBar.tsx`, phones only)
appears once Step 1 has scrolled away and hides whenever the Step 2 card is
on screen; `inert` while hidden.

**The application form and the provider switch.** Step 2 renders
`<ApplicationForm provider={APPLICATION_PROVIDER} />`
(`config/tracking.ts`, `"typeform" | "iclosed"`).

`typeform` (live). `TypeformApplication.tsx` mounts `NEXT_PUBLIC_TYPEFORM_ID`
inline through `mountInlineApplication()`: `createWidget` with the 16 hidden
fields, `inlineOnMobile`, `autoFocus: false`, `hideHeaders`, `hideFooter`,
`opacity: 0`.

1. **Mount timing.** The hidden fields are frozen into the iframe URL at mount.
   The mount waits until the card is within 800px of the viewport AND the Meta
   `_fbp` cookie exists (or 2.5s have passed), so a first-time visitor's
   application still carries `fbp`. Because of that freeze, the `cta_source`
   hidden field is the last CTA clicked BEFORE the mount, or `direct`; the
   browser Lead reads it at submit time.
2. **`application_start`** fires on `onStarted` (first interaction), not
   `onReady`.
3. **`onSubmit`** fires the browser `Lead` (+ GA4 `generate_lead`) with the
   hidden-field `event_id`. It does NOT redirect.
4. **`onEndingButtonClick({ ref })`**: when `ref` equals
   `NEXT_PUBLIC_TYPEFORM_ENDING_QUALIFIED_REF` the visitor is sent to
   `/confirmed?lead_id=<lead_id>` (lead_id only, no PII in the URL). Any other
   ending does nothing, so the disqualified copy is read inline: give that
   ending NO button. With the env unset every ending button counts as
   qualified, with a console warning in dev.

Typeform setup for this form: all 16 hidden fields (§3); a qualified ending
WITH a button, its ref in the env; a disqualified ending with NO button;
"redirect on completion" OFF; the webhook URL and secret from §3.

`iclosed` (stub, off). `IClosedApplication.tsx` embeds
`NEXT_PUBLIC_ICLOSED_URL` in an iframe with the same 16 keys appended as URL
params. The Lead's active path is the WEBHOOK
(`app/api/webhooks/iclosed/route.ts`); a `postMessage` listener would also
fire the browser Lead with the same `event_id`, but the message it listens
for has not been verified against a live iClosed embed. iClosed webhooks
have no signature, so create one per trigger with the token and the trigger's
key on the URL:

```
https://apply.quantfarmingteam.io/api/webhooks/iclosed?token=<ICLOSED_WEBHOOK_TOKEN>&event=<key>
```

| `event` key | iClosed trigger | CAPI |
|---|---|---|
| `contact_qualified` | Contact created (Qualified) | `Lead` (the passed `event_id`) + `QualifiedLead` (`<lead_id>-QualifiedLead`) |
| `contact_disqualified` | Contact created (Disqualified) | `Lead` + `Disqualified` (`<lead_id>-Disqualified`) |
| `call_booked` | Call booked | `Schedule` (`<lead_id>-Schedule`, the id the Close relay uses, so Meta collapses the pair) |
| `call_cancelled` | Call cancelled | nothing |

The token is compared in constant time; unset → 401 on everything. The
payload is read tolerantly (email, phone and the 16 keys by name, anywhere
in the JSON) because iClosed's field layout is unverified: the route has
only been tested with hand-made payloads. It answers 200 except 401 (token),
400 (unparseable) and 503 (a retryable CAPI failure). It never writes to
Close. The keys are `ICLOSED_WEBHOOK_EVENTS` in `config/tracking.ts`.

**Video.** Step 1 uses `NEXT_PUBLIC_VIDALYTICS_ID` +
`NEXT_PUBLIC_VIDALYTICS_ACCOUNT_ID` through `VideoPlayer`, loaded after
hydration, 16:9, reporting `vsl_play` / `vsl_watch_*`.

**`/confirmed`** (also at `/demo/confirmed`, a rewrite). Header band, "What
happens next", "Before your call", the factsheet card only when
`FACTSHEET_PUBLIC=true`, a short FAQ, the same footer. PageView +
ViewContent (`content_name: confirmed`) and GA4 `confirmed_view` with the
`lead_id` from the URL. No Lead. `noindex`, canonical `/confirmed`.
`/factsheet.pdf` is served with `X-Robots-Tag: noindex` whether or not the
card is shown: the flag hides the link, not the file.

**Retired.** `/demo` → 308 `/` (query string preserved); `/demo/thank-you` →
308 `/thank-you` (`next.config.ts`).

**Legal pages.** `/terms` and `/privacy` (`components/LegalPage.tsx`) and
`/disclosures` share the cream shell and the footer. PageView only, `noindex`.

**Indexing.** `/` is the only indexable page: canonical `/`, listed alone in
`/sitemap.xml`; `/robots.txt` allows the site and closes `/api/`.

## 7. Local check

```bash
cp .env.example .env.local   # fill ids; set NEXT_PUBLIC_TRACK_DEBUG=true
npm run dev
# console shows [attr] / [pixel] / [track] lines; window.__qfDebug.getAttribution()
TYPEFORM_WEBHOOK_SECRET=<same as .env.local> npm run webhook:test          # application form id
TYPEFORM_WEBHOOK_SECRET=<same as .env.local> npm run webhook:test -- --bio  # bio form id
TYPEFORM_WEBHOOK_SECRET=<same as .env.local> npm run webhook:test -- --webinar  # webinar form id
# → 200 {"ok":true,"capi":true,"form":"vsl"}  (or capi:false "missing config" with no Meta token;
#   skipped:"unknown_form" when the matching NEXT_PUBLIC_TYPEFORM_ID* is unset)
npm run copy:check
# imports data/*.ts: no placeholder, no bracket, no em dash. Also runs before every build.
npm test
# builds (copy:check first), then runs tests/:
#  · typeform-webhook.test.mjs: signature with the one shared secret, the three-form gate,
#    partials, event_id round trip and fallback, forced landing_path, the QualifiedLead
#    decision per ending ref, and the iClosed stub route (token, keys, event ids).
#    It also GETs every page from the production server. For /: theme, canonical, every
#    section and its copy against data/home.ts, pending blocks OFF, the inline form column,
#    every CTA and its cta_source, the offer copy against data/offer.ts, the dollar and
#    percent guard, no bracket and no em dash. The offer clock is unit-tested on both sides
#    of the deadline. For /confirmed: every block, the factsheet card OFF, the /demo/confirmed
#    alias. Plus the /demo redirects, sitemap and robots, the cream legal pages, /webinar
#    (unchanged) and the factsheet file.
#  · close-webhook.test.mjs: the production server + mock Close API (signature, skips, the
#    status map, event ids, match keys, opportunity value, the Funnel gate, the 7-day cutoff,
#    every HTTP status, and that the relay never writes to Close).
#  · close-config.test.mjs: the config contract (forms, CTA sources, hidden fields, iClosed
#    triggers, the Close mapping).
CLOSE_WEBHOOK_SIGNATURE_KEY=<hex> npm run close:webhook:test -- https://apply.quantfarmingteam.io
# smoke test against a deployment (expects skipped:stale or lead_fetch_failed: signature + routing proven)
```

Pre-launch: Events Manager → Test Events with `META_TEST_EVENT_CODE`, submit a
real test application, confirm ONE Lead with both browser + server rows merged,
then remove the test code.
