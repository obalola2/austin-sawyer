import type { Metadata } from "next";
import PageViewOnly from "@/components/PageViewOnly";
import DemoFooter from "@/components/demo/DemoFooter";
import DemoWordmark from "@/components/demo/DemoWordmark";
import { BRAND } from "@/config/tracking";
import { DEMO } from "@/data/demo";

// Confirmation for the /demo application. The inline form's onSubmit
// (lib/typeform.ts) fires the browser Lead, then sends the window here. The
// Lead is NOT fired again: this page mounts PageView and nothing else.
//
// Next step: when data/demo.ts booking.calendarUrl is set, the booking
// calendar is embedded; otherwise the page says the team will call. Below it,
// the factsheet download: public/factsheet.pdf, the whole file, unaltered,
// with the hypothetical-performance line next to the button.
// Cream theme and noindex come from app/demo/layout.tsx.
export const metadata: Metadata = {
  title: `Application received | ${BRAND}`,
};

export default function DemoThankYouPage() {
  const { thankYou, booking } = DEMO;
  const { factsheet } = thankYou;
  const calendarUrl = booking.calendarUrl;

  return (
    <>
      <PageViewOnly />
      <main className="d-ty">
        <div className="d-wrap d-wrap--hero">
          <DemoWordmark />
          <div className="d-ty-mark" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          </div>
          <h1 className="d-h1">{thankYou.heading}</h1>
          <p data-next-step={calendarUrl ? "calendar" : "call"} className="d-ty-next">
            {calendarUrl ? thankYou.withCalendar : thankYou.withoutCalendar}
          </p>

          {calendarUrl ? (
            <>
              <div data-section="calendar" className="d-calendar">
                <iframe src={calendarUrl} title={thankYou.calendarTitle} loading="lazy" />
              </div>
              <p className="d-calendar-alt">
                Calendar not loading?{" "}
                <a href={calendarUrl} target="_blank" rel="noopener noreferrer">
                  Open it in a new tab
                </a>
                .
              </p>
            </>
          ) : null}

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
        </div>
      </main>
      <DemoFooter />
    </>
  );
}
