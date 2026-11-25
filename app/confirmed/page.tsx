import type { Metadata, Viewport } from "next";
import Link from "next/link";
import Analytics, { CONFIRMED_HEAD_ID } from "@/components/Analytics";
import ConfirmedView from "@/components/cream/ConfirmedView";
import CreamTheme from "@/components/cream/CreamTheme";
import CreamWordmark from "@/components/cream/CreamWordmark";
import SiteFooter from "@/components/cream/SiteFooter";
import { BRAND } from "@/config/tracking";
import { CONFIRMED } from "@/data/confirmed";
import { HOME } from "@/data/home";

// /confirmed (also served at /demo/confirmed, a rewrite in next.config.ts):
// where a QUALIFIED applicant lands when they press the button on the
// application form's qualified ending. No booking calendar and no video: a
// team member reaches out. ALL copy is in data/confirmed.ts (the four call
// bullets are data/home.ts step2.bullets).
//
// Tracking: PageView + ViewContent (content_name "confirmed") and one GA4
// `confirmed_view` carrying the lead_id from the URL. NO Lead: that fired when
// the application was submitted. The URL carries lead_id only, never PII.
//
// The factsheet card renders only when the FACTSHEET_PUBLIC env is "true"
// (read at build: changing it needs a redeploy). It links the whole file and
// quotes no figure from it. Never indexed; the canonical is /confirmed, so
// the /demo/confirmed alias is never treated as a second page.
export const metadata: Metadata = {
  title: `Application received | ${BRAND}`,
  robots: { index: false, follow: false },
  alternates: { canonical: "/confirmed" },
};

export const viewport: Viewport = {
  themeColor: "#163B2D",
  width: "device-width",
  initialScale: 1,
};

export default function ConfirmedPage() {
  const { header, next, before, factsheet, faq } = CONFIRMED;
  const showFactsheet = process.env.FACTSHEET_PUBLIC === "true";
  const faqItems = faq.items.filter((i) => i.a !== null);
  const lastStep = next.steps.length - 1;

  return (
    <CreamTheme>
      <Analytics content="confirmed" />
      <ConfirmedView />

      <header id={CONFIRMED_HEAD_ID} className="d-confirm-head">
        <div className="d-wrap d-wrap--hero">
          <CreamWordmark />
          <p className="d-label">{header.label}</p>
          <h1 className="d-h1">{header.heading}</h1>
          <p className="d-confirm-sub">{header.sub}</p>
        </div>
      </header>

      <main className="d-confirm">
        <div className="d-wrap d-wrap--hero">
          <section data-section="next" aria-labelledby="next-title">
            <h2 id="next-title">{next.heading}</h2>
            <ol className="d-steps">
              {next.steps.map((step, i) => (
                <li key={step.title}>
                  <h3>{step.title}</h3>
                  {step.body ? <p>{step.body}</p> : null}
                  {i === lastStep ? (
                    <ul>
                      {HOME.step2.bullets.map((b) => (
                        <li key={b}>{b}</li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ol>
          </section>

          <section data-section="before" aria-labelledby="before-title">
            <h2 id="before-title">{before.heading}</h2>
            <ul className="d-checklist">
              <li>{before.phoneOn}</li>
              {before.number ? (
                <li data-save-number="">
                  {`${before.saveNumberLead} `}
                  <a href={`tel:${before.number.replace(/[^\d+]/g, "")}`}>{before.number}</a>
                </li>
              ) : null}
              <li>
                {`${before.watchLead} `}
                <Link href={before.watchHref}>{before.watchLink}</Link>.
              </li>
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
        </div>
      </main>

      <SiteFooter />
    </CreamTheme>
  );
}
