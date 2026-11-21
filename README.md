# sawyer-vsl: QuantFarming apply page

Next.js 16 (App Router, Cache Components) + Tailwind v4, deployed on Vercel.
One VSL page (`/`), a no-video Instagram-bio page (`/bio`) and a live-training registration page (`/webinar`), each with its own Typeform popup, Meta Pixel + CAPI relay, Close → CAPI downstream relay, GA4. Typeform → Close is owned by Make.

```bash
npm install
cp .env.example .env.local      # fill in ids, see docs/TRACKING.md
npm run dev                     # http://localhost:3000
npm run build && npm start      # production preview
npm test                        # build + end-to-end tests of the Close → CAPI relay against a mock Close API
npm run webhook:test            # signed POST to the local Typeform webhook (needs TYPEFORM_WEBHOOK_SECRET; --bio for the bio form, --webinar for the webinar form)
npm run close:webhook:test      # signed POST to the local Close webhook (needs CLOSE_WEBHOOK_SIGNATURE_KEY)
npm run close:register          # create the Close status-change subscription, prints the signature key once (--list/--delete/--fields)
```

Deploy: `vercel --scope blackpod` (preview) · `vercel --prod --scope blackpod`.
Env vars are set in the Vercel project (`vercel env add <KEY> production`).

- `app/page.tsx`: the VSL page, in order: wordmark · headline · subhead · VSL · CTA · footer
- `app/bio`: the Instagram-bio page, no video: sticky nav (Approach / Community anchors + Apply now) · hero · three feature cards (`#approach`) · HQ strip (`#community`) · footer; both Apply now buttons open the separate bio form (`NEXT_PUBLIC_TYPEFORM_ID_BIO`) with `cta_source: ig_bio`, `landing_path: /bio`, and `cta_click` carries `cta_button: nav | hero`; noindex
- `app/thank-you`: UX confirmation the VSL popup onSubmit redirects to after the Lead fires; mounts no analytics, fires nothing (docs/TRACKING.md §4)
- `app/bio/thank-you`: confirmation for the bio form, same shell and copy as `/thank-you` on its own route so GA4 can split them; PageView only; noindex
- `app/webinar`: registration page for the live training: announcement line · sticky nav (Live pill + Save my seat) · hero (video, date + countdown, headline, CTA) · proof bar · results (only when its image is set) · host (photo + pull quote) · 4 stat tiles + optional top-results list · who it is for + CTA · disclaimer block · what to expect · members (testimonials + screenshot slots) · Black Friday offer · urgency close (countdown + CTA) · footer, plus a bottom sticky Save my seat bar. ALL content is in `data/webinar.ts` (unknowns marked `[LIKE THIS]`); every Save my seat opens the webinar form (`NEXT_PUBLIC_TYPEFORM_ID_WEBINAR`) with `cta_source: webinar`, `landing_path: /webinar`, or shows a "Registration opens soon" toast while that env is unset; noindex
- `app/webinar/thank-you`: "You're registered", add to calendar (Google link + `/webinar/calendar.ics`, generated from `data/webinar.ts`), the VSL as a "While you wait" block; PageView only; noindex
- `app/terms`, `app/privacy`: Algo Trades LLC, noindex
- `app/api/webhooks/typeform`: signed Typeform webhook → Meta CAPI Lead, accepts all THREE form ids with one secret and skips any other (no Close write; Make owns Typeform → Close)
- `app/api/webhooks/close`: signed Close webhook on lead status changes, Typeform-funnel leads only: Booked → Schedule, Deposit Paid → DepositPaid, Closed → Purchase (value from the opportunity), No Show → NoShow, NGMI / Opt-Out → Disqualified (audience signals only). `lib/close.ts` is read-only
- `data/webinar.ts`: the webinar's date, copy, proof line, results, stats, host, testimonials and offer (docs/TRACKING.md §5)
- `config/tracking.ts`: every event name, hidden field, vendor id
- `docs/TRACKING.md`: keys, hidden-field list, event map
