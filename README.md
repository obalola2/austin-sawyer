# sawyer-vsl: QuantFarming apply page

Next.js 16 (App Router, Cache Components) + Tailwind v4, deployed on Vercel.
One VSL page, Typeform popup application, Meta Pixel + CAPI relay, Close CRM upsert, GA4.

```bash
npm install
cp .env.example .env.local      # fill in ids, see docs/TRACKING.md
npm run dev                     # http://localhost:3000
npm run build && npm start      # production preview
npm run webhook:test            # signed POST to the local Typeform webhook (needs TYPEFORM_WEBHOOK_SECRET)
npm run close:webhook:test      # signed POST to the local Close webhook (needs CLOSE_WEBHOOK_SIGNATURE_KEY)
npm run close:subscribe         # create the Close lead.updated subscription, prints the signature key once
```

Deploy: `vercel --scope blackpod` (preview) · `vercel --prod --scope blackpod`.
Env vars are set in the Vercel project (`vercel env add <KEY> production`).

- `app/page.tsx`: the page, in order: wordmark · headline · subhead · VSL · CTA · footer
- `app/thank-you`: UX confirmation the popup onSubmit redirects to after the Lead fires; mounts no analytics, fires nothing (docs/TRACKING.md §4)
- `app/terms`, `app/privacy`: Algo Trades LLC, noindex
- `app/api/webhooks/typeform`: signed Typeform webhook → Meta CAPI Lead + Close lead upsert (`lib/close.ts`)
- `app/api/webhooks/close`: signed Close webhook, lead status Booked → CAPI Schedule, Closed → CAPI Purchase (value from the opportunity)
- `config/tracking.ts`: every event name, hidden field, vendor id
- `docs/TRACKING.md`: keys, hidden-field list, event map
