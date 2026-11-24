# Tracking: Sawyer / QuantFarming VSL

Four landing pages, four forms, one spine. `/` is the VSL page and opens the
VSL Typeform (`NEXT_PUBLIC_TYPEFORM_ID`, `cta_source: hero`); `/bio` is the
Instagram-bio page (no video) and opens a SEPARATE Typeform
(`NEXT_PUBLIC_TYPEFORM_ID_BIO`, `cta_source: ig_bio`, `landing_path: /bio`);
`/webinar` is the live-training registration page and opens a THIRD Typeform
(`NEXT_PUBLIC_TYPEFORM_ID_WEBINAR`, `cta_source: webinar`,
`landing_path: /webinar`, see §5); `/demo` is the private-walkthrough page on
its own cream theme and embeds a FOURTH Typeform INLINE
(`NEXT_PUBLIC_TYPEFORM_ID_DEMO`, `cta_source: demo`, `landing_path: /demo`,
see §6).
All are declared in `APPLICATION_FORMS` (`config/tracking.ts`). Same spine as
julia-lp / raph-lp:
attribution captured at module scope → `track()` fans out to Meta pixel + GA4 +
dataLayer with a shared `event_id` → Typeform popup carries attribution as
hidden fields → browser **Lead** fires from the popup `onSubmit` → signed webhook
relays the server-side **Lead** via CAPI with the same `event_id` → Meta dedupes
browser + server on `(event_name, event_id)`. Typeform → Close is owned by
**Make**; a Close webhook relays lead status changes back to CAPI (§4).

Config lives in `config/tracking.ts`. Nothing else reads env for tracking.

## 1. Environment keys

| Key | Where | Scope |
|---|---|---|
| `NEXT_PUBLIC_META_PIXEL_ID` | Meta Events Manager → Data Sources | public + server (CAPI) |
| `META_CAPI_TOKEN` | Events Manager → Settings → Conversions API | **server only** |
| `META_TEST_EVENT_CODE` | Events Manager → Test Events | server, temporary |
| `NEXT_PUBLIC_GA4_ID` | GA4 Admin → Data Streams (G-…) | public |
| `NEXT_PUBLIC_TYPEFORM_ID` | form.typeform.com/to/**id**, the VSL form opened from `/` | public + server (webhook gate) |
| `NEXT_PUBLIC_TYPEFORM_ID_BIO` | the separate bio form opened from `/bio` | public + server (webhook gate) |
| `NEXT_PUBLIC_TYPEFORM_ID_WEBINAR` | the webinar registration form opened from `/webinar`; unset → "Registration opens soon" toast | public + server (webhook gate) |
| `NEXT_PUBLIC_TYPEFORM_ID_DEMO` | the demo application form embedded inline on `/demo`; unset → "Applications open soon." in the form column | public + server (webhook gate) |
| `TYPEFORM_WEBHOOK_SECRET` | Typeform → Connect → Webhooks, ONE value typed on ALL FOUR forms' webhooks | **server only** |
| `CLOSE_API_KEY` | Close → Settings → Developer → API Keys | **server only** |
| `CLOSE_WEBHOOK_SIGNATURE_KEY` | printed once by `npm run close:register` | **server only** |
| `NEXT_PUBLIC_VIDALYTICS_ID` | embed snippet `vidalytics_embed_{ID}` | public |
| `NEXT_PUBLIC_VIDALYTICS_ACCOUNT_ID` | embed snippet `/embeds/{ACCOUNT}/{ID}/` | public |
| `NEXT_PUBLIC_VIDALYTICS_WEBINAR_ID` / `_WEBINAR_ACCOUNT_ID` | the `/webinar` hero video's own embed snippet, both or neither | public |
| `NEXT_PUBLIC_VIDALYTICS_DEMO_ID` / `_DEMO_ACCOUNT_ID` | the `/demo` Step 1 video's own embed snippet, both or neither | public |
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

## 3. Typeform hidden fields (create ALL, exact names, on ALL FOUR forms)

```
lead_id  event_id  cta_source
utm_source  utm_medium  utm_campaign  utm_content  utm_term
fbclid  campaign_id  adset_id  ad_id  fbc  fbp
landing_path  referrer
```

Typeform silently drops hidden fields that don't exist on the form.
`event_id` is the dedup key. Without it every Lead counts twice.
`gclid` and `ttclid` are not carried: this is a Meta-only stack.

Two values are FORCED per form rather than read from the captured attribution
(`APPLICATION_FORMS` in `config/tracking.ts`):

| Form | Page | `cta_source` | `landing_path` | After submit |
|---|---|---|---|---|
| `vsl` (`NEXT_PUBLIC_TYPEFORM_ID`) | `/` | `hero` | captured first touch | `/thank-you` |
| `bio` (`NEXT_PUBLIC_TYPEFORM_ID_BIO`) | `/bio` | `ig_bio` | `/bio` | `/bio/thank-you` |
| `webinar` (`NEXT_PUBLIC_TYPEFORM_ID_WEBINAR`) | `/webinar` | `webinar` | `/webinar` | `/webinar/thank-you` |
| `demo` (`NEXT_PUBLIC_TYPEFORM_ID_DEMO`, inline) | `/demo` | `demo` | `/demo` | `/demo/thank-you` |

So a `/bio` applicant is attributed to `/bio` (and `event_source_url` ends in
`/bio`) even if the visitor first landed on `/` weeks earlier. Everything else
(`lead_id`, UTMs, Meta ids, `referrer`) is the stored attribution on both.

Meta ad URL template (Ads Manager → ad → Website URL / URL parameters):

```
?utm_source=meta&utm_medium=paid&utm_campaign={{campaign.name}}&utm_term={{adset.name}}&utm_content={{ad.name}}&campaign_id={{campaign.id}}&adset_id={{adset.id}}&ad_id={{ad.id}}
```

Webhook URL: `https://apply.quantfarmingteam.io/api/webhooks/typeform`,
secret = `TYPEFORM_WEBHOOK_SECRET`, configured on **all four** forms with the
**same** secret. The route matches `form_response.form_id` against the four
configured ids and answers `200 {skipped: "unknown_form"}` for anything else
(a form this app never opened carries no hidden fields and would relay a Lead
nobody saw); an unset id never matches. Every accepted Lead is logged
(`[webhook] Lead received` / `Lead relayed to CAPI`) and answered with
`form: "vsl" | "bio" | "webinar" | "demo"`. Partial responses are refused in code.

Optional: a short-text question with ref `first_name` / `last_name` is hashed
into CAPI `fn` / `ln` for better match quality.

## 4. Event map

| Event | Where | Meta | GA4 | Notes |
|---|---|---|---|---|
| `PageView` | every route | standard | ✓ | `once()` per page load |
| `ViewContent` | `/`, `/bio`, `/webinar`, `/demo` | standard | ✓ | `/`: VSL frame ≥50% visible, `content_name: vsl`; `/bio`: hero CTA block ≥50% visible, `content_name: bio`; `/webinar`: hero video frame ≥50% visible, `content_name: webinar`; `/demo`: Step 1 video frame ≥50% visible, `content_name: demo` |
| `vsl_play` | `/`, `/webinar`, `/demo` | custom | ✓ | first `play` on the Vidalytics `<video>`; never on `/bio`, `/bio/thank-you`, `/demo/thank-you` (no video) or `/webinar/thank-you` (untracked embed) |
| `vsl_watch_25/50/75/100` | `/`, `/webinar`, `/demo` | custom | ✓ | `timeupdate` ratio; 100 at ≥95% or `ended` |
| `cta_click` | `/`, `/bio`, `/webinar`, `/demo` | custom | ✓ | `cta_source: hero` on `/`, `ig_bio` on `/bio`, `webinar` on `/webinar`, `demo` on `/demo`; on `/bio` also `cta_button: nav \| hero`, on `/webinar` `cta_button: nav \| hero \| mid \| final \| sticky`, on `/demo` `cta_button: band \| sticky` (params only, never a hidden field) |
| `application_start` | `/`, `/bio`, `/webinar`, `/demo` | custom | ✓ | Typeform popup `onReady`; on `/demo` the inline form's `onStarted` (first interaction, see §6); same `cta_source` |
| **`Lead`** | `/`, `/bio`, `/webinar` popup `onSubmit`, `/demo` inline `onSubmit` | standard | ✓ | browser half, immediate; `event_id` = hidden field |
| `WebinarRegistration` | `/webinar` popup `onSubmit` | custom | ✓ | browser only, fired right after the Lead with the SAME `event_id`; `cta_source: webinar` |
| **`Lead`** (server) | webhook → CAPI | standard | n/a | **source of truth**; same `event_id` → deduped |
| **`Schedule`** (server) | Close webhook → CAPI | standard | n/a | lead status → `Booked`; `content_name: sales_call` |
| **`DepositPaid`** (server) | Close webhook → CAPI | custom | n/a | lead status → `Deposit Paid`; no value |
| **`Purchase`** (server) | Close webhook → CAPI | standard | n/a | lead status → `Closed`; value from the opportunity |
| `NoShow` (server) | Close webhook → CAPI | custom | n/a | lead status → `No Show`; audience signal only, never an optimization event |
| `Disqualified` (server) | Close webhook → CAPI | custom | n/a | lead status → `NGMI` (`content_type: dq`) or `Opt-Out` (`content_type: opt_out`); audience signal only, never an optimization event |

Every browser event also lands in `window.dataLayer` with the full
attribution payload merged in.

### Lead: identical to julia-lp / raph-lp

1. CTA click → `openApplication()` mints **one** `event_id` per page load and
   builds the popup with it in the hidden fields. Reopening reuses the
   instance; the id is never re-minted.
2. Typeform `onSubmit` → browser `Lead` fires immediately, client-side, with
   that `event_id` (`once()`, so a double callback cannot double-fire).
3. ~800ms later (so the pixel beacon is on the wire) the same handler closes
   the popup and sends the top window to the form's confirmation page:
   `/thank-you` for the VSL form, `/bio/thank-you` for the bio form. **UX
   only**: neither fires a Lead and no tracking depends on reaching them.
   `/thank-you` mounts no analytics at all; `/bio/thank-you` is the same
   shell and copy on its own route (PageView only) so bio confirmations stay
   separable in GA4 by `page_path`. Do NOT enable Typeform's "redirect on
   completion" setting on either form; the redirect lives in code so the Lead
   always goes first.
4. Typeform webhook → CAPI `Lead` (server-side, the source of truth) with the
   same `event_id`, hashed email / phone / `external_id` (= `lead_id`), `fbp`,
   `fbc`, UA. Meta merges the pair on `(Lead, event_id)`.

GA4 receives every event under its Meta name **and**, for the two that have a
standard counterpart, a twin with the GA4 standard name so built-in reports
populate: `PageView` also sends `page_view`, and `ViewContent` also sends `view_item`.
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

## 6. Demo (`/demo`, `/demo/thank-you`, `/disclosures`)

**Its own theme.** These three routes use the cream theme in
`components/demo/` (`DemoTheme.tsx` + `demo.css`): cream `#F6F3EC`, panel
`#FBF9F5`, hairline `#E6E1D6`, ink `#1D1F1C`, muted `#5F665F`, forest green
`#163B2D`, dark green `#0F2A20`, gold `#B98B4E` / hover `#A77A41`, Source
Serif 4 for display and Inter for body. Everything is scoped under the `.demo`
wrapper with `--d-*` tokens; none of the site's dark tokens are read, and `/`,
`/bio` and `/webinar` are untouched. The layout follows the full-page capture
in `reference/vori-fullpage.pdf` (kept locally, not committed) section for section.

**Content lives in one file: `data/demo.ts`.** Headline, stat tiles, both step
bars, the application card (heading, bullets, consent line), sections 01 and
02, the CTA band, the footer paragraphs, the thank-you copy and the factsheet
block. Unknowns are marked in `[BRACKETS]` (`[XXX]`, `[X]`, `[confirm]`):
search the file for `[` before launch. Four blocks are conditional and ship
OFF:

| Block | Renders when |
|---|---|
| "As Featured In:" press strip | `press.logos` has entries |
| Broker / platform logo grid (section 01) | `ownership.logos` has entries |
| Guarantee block | `guarantee` is set. Ships `null`; never invent one |
| Booking calendar on `/demo/thank-you` | `booking.calendarUrl` is set; otherwise the page says the team will call |

**Page order.** Press strip · social proof row · headline · 3 stat tiles ·
Step 1 bar + video · Step 2 bar + application card · 01 account ownership ·
02 what's included · guarantee · CTA band · footer, plus a mobile sticky bar.
No performance figures: the tests fail on a `$` or `%` anywhere outside the
footer, on either sign anywhere in `data/demo.ts` outside `footer`, on
performance wording, on an SIPC / FDIC claim and on em dashes.

**The form is inline, not a popup.** `components/demo/InlineApplication.tsx`
mounts the `demo` form (`NEXT_PUBLIC_TYPEFORM_ID_DEMO`) into the right column
of the Step 2 card through `mountInlineApplication()` in `lib/typeform.ts`:
the same 16 hidden fields, `cta_source` forced to `demo`, `landing_path` forced
to `/demo`, one `event_id` per page load (kept at module scope, so a remount
never mints a second one). Three differences from the popup forms:

1. **Mount timing.** The hidden fields are frozen into the iframe URL at mount.
   The mount waits until the card is within 800px of the viewport AND the Meta
   `_fbp` cookie exists (or 2.5s have passed), so a first-time visitor's
   application still carries `fbp`.
2. **`application_start`** fires on Typeform's `onStarted` (the visitor's first
   interaction with the form), not `onReady`: an inline form is ready on page
   load, which would make `application_start` equal `PageView`.
3. **CTAs scroll, they do not open.** The band button and the mobile sticky bar
   (`components/demo/ScrollCta.tsx`) are links to `#apply` that fire
   `cta_click` with `cta_source: demo` and `cta_button: band | sticky`.

On submit: browser `Lead` with the hidden-field `event_id` → 800ms →
`/demo/thank-you`. Do NOT enable Typeform's "redirect on completion" on this
form either. With the env unset the form column shows "Applications open
soon." and nothing mounts.

**Sticky bar.** `components/demo/DemoStickyBar.tsx`, phones only (hidden from
768px up). It appears once the headline has scrolled away and hides whenever
the Step 2 card is on screen, so it never covers the form; `inert` while
hidden.

**Server side.** The demo form is in `APPLICATION_FORMS`, so the Typeform
webhook accepts it (same URL, same shared secret, all 16 hidden fields on the
form) and relays the CAPI `Lead` with the same `event_id` and an
`event_source_url` ending in `/demo`. Whether a demo applicant becomes a Close
lead with Funnel = Typeform is Make's scenario; the Close → CAPI relay (§4)
only follows leads that have it.

**Video.** Step 1 uses its own embed ids (`NEXT_PUBLIC_VIDALYTICS_DEMO_ID` +
`_DEMO_ACCOUNT_ID`) through the same `VideoPlayer`, reporting the same
`vsl_play` / `vsl_watch_*`; split them in GA4 by `page_path`.

**`/demo/thank-you`.** PageView only. "Application received.", the next step
(calendar embed or "the team will call"), and the factsheet download:
`public/factsheet.pdf`, the complete file, unaltered, with the
hypothetical-performance line beside the button. `/factsheet.pdf` is served
with `X-Robots-Tag: noindex` (`next.config.ts`).

**`/disclosures`.** The footer's "Full Disclosures" link. PageView only. The
factsheet's own disclosure language (technology provider only, no custody, no
discretion, not registered with any U.S. regulator, not an offer, hypothetical
and back-tested results incl. the required statement, risk of loss, no
reliance). It quotes no figure from the factsheet.

All three routes are `noindex, nofollow`.

## 7. Local check

```bash
cp .env.example .env.local   # fill ids; set NEXT_PUBLIC_TRACK_DEBUG=true
npm run dev
# console shows [attr] / [pixel] / [track] lines; window.__qfDebug.getAttribution()
TYPEFORM_WEBHOOK_SECRET=<same as .env.local> npm run webhook:test          # VSL form id
TYPEFORM_WEBHOOK_SECRET=<same as .env.local> npm run webhook:test -- --bio  # bio form id
TYPEFORM_WEBHOOK_SECRET=<same as .env.local> npm run webhook:test -- --webinar  # webinar form id
TYPEFORM_WEBHOOK_SECRET=<same as .env.local> npm run webhook:test -- --demo     # demo form id
# → 200 {"ok":true,"capi":true,"form":"vsl"}  (or capi:false "missing config" with no Meta token;
#   skipped:"unknown_form" when the matching NEXT_PUBLIC_TYPEFORM_ID* is unset)
npm test
# builds, then runs tests/: the Typeform webhook (typeform-webhook.test.mjs: signature with
# the one shared secret, the four-form gate incl. unknown / empty ids and gate-before-partial,
# partials per form, event_id round trip and fallback, event_source_url from the forced
# /bio, /webinar and /demo landing_path), the production server + mock Close API (close-webhook.test.mjs) and
# the config contract (close-config.test.mjs, incl. the four APPLICATION_FORMS). The Typeform
# file also GETs /, /bio, /thank-you, /bio/thank-you, /webinar, /webinar/thank-you,
# /webinar/calendar.ics, /demo, /demo/thank-you, /disclosures and /factsheet.pdf from the production server and checks copy, noindex and where the
# video frame appears; for /webinar: every section present and in order against
# data/webinar.ts, five Save my seat buttons (incl. the sticky bar) with their microcopy, both countdowns, the risk line, no dollar figure outside the offer block, no "Meet the team", no em
# dashes; for the thank-you page: the calendar links match startsAt; for /demo: the cream theme
# wrapper, every section and its copy in order against data/demo.ts, the three conditional
# blocks OFF, the inline form column and consent line, both scroll CTAs, no dollar or percent
# sign outside the footer, no SIPC claim, no em dashes; for /demo/thank-you: the team-will-call
# copy and the factsheet block; the PDF is served whole and noindex. The Close tests cover signature incl.
# odd-length key, every preflight skip, the status map, event_id collapsing, match keys
# and fbc rebuild, opportunity value and skips, the Funnel gate, UTC event_time and the
# 7-day cutoff, every HTTP status, and that the relay never writes to Close.
CLOSE_WEBHOOK_SIGNATURE_KEY=<hex> npm run close:webhook:test -- https://apply.quantfarmingteam.io
# smoke test against a deployment (expects skipped:stale or lead_fetch_failed: signature + routing proven)
```

Pre-launch: Events Manager → Test Events with `META_TEST_EVENT_CODE`, submit a
real test application, confirm ONE Lead with both browser + server rows merged,
then remove the test code.
