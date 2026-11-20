import type { Metadata } from "next";
import Footer from "@/components/Footer";
import PageViewOnly from "@/components/PageViewOnly";
import VideoPlayer from "@/components/VideoPlayer";
import Wordmark from "@/components/Wordmark";
import { BRAND } from "@/config/tracking";
import { WEBINAR } from "@/data/webinar";
import { WEBINAR_ICS_PATH, googleCalendarUrl, webinarWhen } from "@/lib/webinar";

// Confirmation for the webinar form. The popup's onSubmit (lib/typeform.ts)
// fires the browser Lead + WebinarRegistration, then redirects the top window
// here. Neither is fired again: this page mounts PageView and nothing else.
// The "While you wait" video is the VSL from /, mounted UNTRACKED (no
// vsl_play, no watch marks), so registered leads rewatching it never inflate
// the VSL funnel. Copy and the calendar links come from data/webinar.ts.
// Never indexed (app/webinar/layout.tsx).
export const metadata: Metadata = {
  title: `You’re registered | ${BRAND}`,
};

const CAL_BUTTON = "btn-pill btn-pill--outline";

export default function WebinarThankYouPage() {
  const { thankYou } = WEBINAR;

  return (
    <>
      <PageViewOnly />

      <main className="relative flex-1 overflow-hidden">
        <div className="hero-glow" aria-hidden="true" />

        <section className="relative mx-auto flex w-full max-w-2xl flex-col items-center px-4 pt-10 pb-14 text-center sm:pt-14 sm:pb-16">
          <Wordmark />
          <div
            aria-hidden="true"
            className="mt-10 grid h-14 w-14 place-items-center rounded-full border border-line-2 bg-surface text-accent"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          </div>
          <h1 className="font-display mt-6 text-[2rem] font-bold leading-[1.1] tracking-[-0.02em] text-text sm:text-[2.5rem]">
            {thankYou.heading}
          </h1>
          <p className="font-jb mt-4 text-sm text-text">
            {webinarWhen.dateLong} · {webinarWhen.time} · {WEBINAR.platform}
          </p>

          <div className="mt-7 flex flex-col items-center gap-3">
            <p className="mono-label font-jb">Add to calendar</p>
            <div className="flex flex-wrap justify-center gap-3">
              <a href={googleCalendarUrl()} target="_blank" rel="noopener noreferrer" className={CAL_BUTTON}>
                Google Calendar
              </a>
              <a href={WEBINAR_ICS_PATH} download={WEBINAR.calendar.fileName} className={CAL_BUTTON}>
                Apple / Outlook (.ics)
              </a>
            </div>
          </div>

          <p className="mt-7 max-w-[44ch] text-muted">{thankYou.reminder}</p>
        </section>

        <section className="relative mx-auto w-full max-w-[900px] px-4 pb-20 text-center sm:pb-28">
          <p className="mono-label font-jb">{thankYou.whileYouWait.label}</p>
          <h2 className="font-display mt-3 text-xl font-bold tracking-[-0.015em] text-text sm:text-2xl">
            {thankYou.whileYouWait.heading}
          </h2>
          <div className="mt-6">
            <VideoPlayer tracked={false} />
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
