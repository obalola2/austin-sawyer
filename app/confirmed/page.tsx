import type { Metadata, Viewport } from "next";
import Link from "next/link";
import ConfirmedTracking from "@/components/cream/ConfirmedTracking";
import CreamTheme from "@/components/cream/CreamTheme";
import CreamWordmark from "@/components/cream/CreamWordmark";
import SiteFooter from "@/components/cream/SiteFooter";
import { BRAND } from "@/config/tracking";
import { CONFIRMED } from "@/data/confirmed";
import { HOME } from "@/data/home";

// /confirmed (also served at /demo/confirmed, a rewrite in next.config.ts):
// where iClosed redirects an applicant right after they book their call. ALL
// copy is in data/confirmed.ts (the four call bullets are data/home.ts
// step2.bullets). Top to bottom: header band · the three-step strip · invite
// card · what happens on the call · before the call · factsheet (flagged) ·
// FAQ · the closing line · footer.
//
// The redirect's query string carries the invitee's name, email and phone
// next to our own params. components/cream/ConfirmedTracking.tsx reads
// lead_id / event_id / fbc / fbp, strips the query from the URL and only then
// loads any tag: PageView + ViewContent (content_name "confirmed"), the
// browser Schedule (`<lead_id>-Schedule`) and GA4 `confirmed_view`. NO Lead.
//
// The first card is plain "check your invite" copy, or iClosed's own
// call-details widget when NEXT_PUBLIC_ICLOSED_CONFIRMATION_EMBED is "true".
// The factsheet card renders only when the FACTSHEET_PUBLIC env is "true"
// (read at build: changing it needs a redeploy); its button goes to
// app/api/factsheet. Never indexed; the canonical is /confirmed, so the
// /demo/confirmed alias is never treated as a second page.
export const metadata: Metadata = {
  title: `Your call is booked | ${BRAND}`,
  robots: { index: false, follow: false },
  alternates: { canonical: "/confirmed" },
};

export const viewport: Viewport = {
  themeColor: "#163B2D",
  width: "device-width",
  initialScale: 1,
};

export default function ConfirmedPage() {
  const { header, steps, invite, embedTitle, call, before, factsheet, faq, closing } = CONFIRMED;
  const showFactsheet = process.env.FACTSHEET_PUBLIC === "true";
  const faqItems = faq.items.filter((i) => i.a !== null);

  return (
    <CreamTheme>
      <header className="d-confirm-head">
        <div className="d-wrap d-wrap--hero">
          <CreamWordmark />
          <p className="d-label">{header.label}</p>
          <h1 className="d-h1">{header.heading}</h1>
          <p className="d-confirm-sub">{header.sub}</p>
        </div>
      </header>

      <main className="d-confirm">
        <section data-section="steps" className="d-strip" aria-label="Before your call, in three steps">
          <div className="d-wrap d-wrap--hero">
            <ol>
              {steps.map((s) => (
                <li key={s.number}>
                  <span className="d-strip-number" aria-hidden="true">
                    {s.number}
                  </span>
                  <h2>{s.href ? <Link href={s.href}>{s.title}</Link> : s.title}</h2>
                  <p>{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <div className="d-wrap d-wrap--hero d-confirm-body">
          <section data-section="invite" aria-label={invite.heading}>
            <ConfirmedTracking embedTitle={embedTitle}>
              <div className="d-invite">
                <h2>{invite.heading}</h2>
                <p>{invite.body}</p>
              </div>
            </ConfirmedTracking>
          </section>

          <section data-section="call" aria-labelledby="call-title">
            <h2 id="call-title">{call.heading}</h2>
            <p className="d-confirm-intro">{call.intro}</p>
            <ul className="d-checklist">
              {HOME.step2.bullets.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </section>

          <section data-section="before" aria-labelledby="before-title">
            <h2 id="before-title">{before.heading}</h2>
            <ul className="d-checklist">
              <li>{before.phoneOn}</li>
              <li>
                {`${before.watchLead} `}
                <Link href={before.watchHref}>{before.watchLink}</Link>.
              </li>
              <li>{before.broker}</li>
              {before.number ? (
                <li data-save-number="">
                  {`${before.saveNumberLead} `}
                  <a href={`tel:${before.number.replace(/[^\d+]/g, "")}`}>{before.number}</a>
                </li>
              ) : null}
            </ul>
          </section>

          {showFactsheet ? (
            <section data-section="factsheet" className="d-factsheet" aria-labelledby="factsheet-title">
              <p className="d-label">{factsheet.label}</p>
              <h2 id="factsheet-title">{factsheet.heading}</h2>
              <p>{factsheet.body}</p>
              <a href={factsheet.href} download={factsheet.fileName} className="d-btn">
                {factsheet.button}
              </a>
              <p data-disclaimer="" className="d-factsheet-disclaimer">
                {factsheet.disclaimer}
              </p>
            </section>
          ) : null}

          {faqItems.length > 0 ? (
            <section data-section="faq" aria-labelledby="faq-title">
              <h2 id="faq-title">{faq.heading}</h2>
              <dl className="d-faq">
                {faqItems.map((item) => (
                  <div key={item.q}>
                    <dt>{item.q}</dt>
                    <dd>{item.a}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}

          {closing ? (
            <p data-closing="" className="d-confirm-closing">
              {closing}
            </p>
          ) : null}
        </div>
      </main>

      <SiteFooter />
    </CreamTheme>
  );
}
