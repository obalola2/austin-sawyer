# sawyer-vsl: QuantFarming apply page

Next.js 16 (App Router, Cache Components) + Tailwind v4, deployed on Vercel.
One VSL page, Typeform popup application, Meta Pixel + CAPI relay, Close → CAPI downstream relay, GA4. Typeform → Close is owned by Make.

```bash
npm install
cp .env.example .env.local      # fill in ids, see docs/TRACKING.md
npm run dev                     # http://localhost:3000
npm run build && npm start      # production preview
npm test                        # build + end-to-end tests of the Close → CAPI relay against a mock Close API
npm run webhook:test            # signed POST to the local Typeform webhook (needs TYPEFORM_WEBHOOK_SECRET)
npm run close:webhook:test      # signed POST to the local Close webhook (needs CLOSE_WEBHOOK_SIGNATURE_KEY)
npm run close:register          # create the Close status-change subscription, prints the signature key once (--list/--delete/--fields)
```

Deploy: `vercel --scope blackpod` (preview) · `vercel --prod --scope blackpod`.
Env vars are set in the Vercel project (`vercel env add <KEY> production`).

- `app/page.tsx`: the page, in order: wordmark · headline · subhead · VSL · CTA · footer
- `app/thank-you`: UX confirmation the popup onSubmit redirects to after the Lead fires; mounts no analytics, fires nothing (docs/TRACKING.md §4)
- `app/terms`, `app/privacy`: Algo Trades LLC, noindex
- `app/api/webhooks/typeform`: signed Typeform webhook → Meta CAPI Lead (no Close write; Make owns Typeform → Close)
- `app/api/webhooks/close`: signed Close webhook on lead status changes, Typeform-funnel leads only: Booked → Schedule, Deposit Paid → DepositPaid, Closed → HighTicketPurchase (value from the opportunity). `lib/close.ts` is read-only
- `config/tracking.ts`: every event name, hidden field, vendor id
- `docs/TRACKING.md`: keys, hidden-field list, event map
