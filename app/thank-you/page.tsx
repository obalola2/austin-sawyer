import type { Metadata, Viewport } from "next";
import Link from "next/link";
import CreamTheme from "@/components/cream/CreamTheme";
import CreamWordmark from "@/components/cream/CreamWordmark";
import SiteFooter from "@/components/cream/SiteFooter";
import ThankYouTracking from "@/components/cream/ThankYouTracking";
import { BRAND } from "@/config/tracking";
import { THANKYOU } from "@/data/thankyou";

// /thank-you: where iClosed sends an applicant who completed the form but did
// not book a call (its disqualified redirect). Same shell as /confirmed: the
// green header band, one card, the shared footer. ALL copy is in
// data/thankyou.ts.
//
// components/cream/ThankYouTracking.tsx strips the redirect's query string
// before any tag loads, then fires PageView + ViewContent (content_name
// "thank_you"). NO Lead and NO Schedule from this page. Never indexed.
export const metadata: Metadata = {
  title: `Application received | ${BRAND}`,
  robots: { index: false, follow: false },
  alternates: { canonical: "/thank-you" },
};

export const viewport: Viewport = {
  themeColor: "#163B2D",
  width: "device-width",
  initialScale: 1,
};

export default function ThankYouPage() {
  const { header, wait } = THANKYOU;
  const hasWait = wait.phoneOn !== null || wait.watchLead !== null;

  return (
    <CreamTheme>
      <ThankYouTracking />

      <header className="d-confirm-head">
        <div className="d-wrap d-wrap--hero">
          <CreamWordmark />
          <p className="d-label">{header.label}</p>
          <h1 className="d-h1">{header.heading}</h1>
          {header.sub ? <p className="d-confirm-sub">{header.sub}</p> : null}
        </div>
      </header>

      <main className="d-confirm">
        <div className="d-wrap d-wrap--hero">
          {hasWait ? (
            <section data-section="wait" aria-labelledby="wait-title">
              <div className="d-invite">
                <h2 id="wait-title">{wait.heading}</h2>
                <ul className="d-checklist">
                  {wait.phoneOn ? <li>{wait.phoneOn}</li> : null}
                  {wait.watchLead ? (
                    <li>
                      {`${wait.watchLead} `}
                      <Link href={wait.watchHref}>{wait.watchLink}</Link>.
                    </li>
                  ) : null}
                </ul>
              </div>
            </section>
          ) : null}
        </div>
      </main>

      <SiteFooter />
    </CreamTheme>
  );
}
