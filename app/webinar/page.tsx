import type { Metadata } from "next";
import Image from "next/image";
import Analytics from "@/components/Analytics";
import ApplyButton from "@/components/ApplyButton";
import Countdown from "@/components/Countdown";
import Footer from "@/components/Footer";
import VideoPlayer from "@/components/VideoPlayer";
import Wordmark from "@/components/Wordmark";
import { BRAND, type CtaButton } from "@/config/tracking";
import { WEBINAR } from "@/data/webinar";
import { WEBINAR_START_MS, webinarWhen } from "@/lib/webinar";

// /webinar: registration page for the live training. ALL copy, dates and
// numbers come from data/webinar.ts. Top to bottom: sticky nav · hero (video,
// CTA, countdown) · gold stat strip · what you'll learn · host · members
// proof · Black Friday offer · final CTA · footer.
//
// Every "Save my seat" opens the webinar Typeform (NEXT_PUBLIC_TYPEFORM_ID_WEBINAR)
// with cta_source forced to "webinar" and landing_path forced to "/webinar";
// cta_click says which button (cta_button: nav | hero | final) in its params
// only. Until that env is set the buttons show a "Registration opens soon"
// toast. Same tracking spine as /, plus WebinarRegistration next to the Lead
// (lib/typeform.ts). Never indexed (app/webinar/layout.tsx).
export const metadata: Metadata = {
  title: `${BRAND} | Live training`,
  description: WEBINAR.sub,
};

const UNSET_NOTICE = "Registration opens soon";

function Arrow() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

function SeatButton({ button }: { button: CtaButton }) {
  const nav = button === "nav";
  return (
    <ApplyButton form="webinar" variant={nav ? "outline" : "pill"} button={button} unsetNotice={UNSET_NOTICE}>
      {WEBINAR.ctaLabel}
      {nav ? null : <Arrow />}
    </ApplyButton>
  );
}

const WRAP = "mx-auto w-full max-w-[1040px] px-4 sm:px-6";
const H2 =
  "font-display max-w-[24ch] text-[1.625rem] font-bold leading-[1.1] tracking-[-0.02em] text-text sm:text-[2.125rem] md:text-[2.375rem]";

export default function WebinarPage() {
  const { learn, host, proof, offer, final } = WEBINAR;
  const whenLine = `${webinarWhen.dateLong} · ${webinarWhen.time}`;

  return (
    <>
      <Analytics content="webinar" />

      {/* 1. Sticky nav */}
      <header className="site-nav webinar-nav">
        <div className="mx-auto flex h-16 w-full max-w-[1040px] items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6">
          <Wordmark className="max-sm:text-[17px]" />
          <span className="mono-pill font-jb text-muted">
            <span aria-hidden="true" className="rec-dot" />
            <span>
              <span className="max-sm:sr-only">Live · </span>
              {webinarWhen.monthDay}
            </span>
          </span>
          <SeatButton button="nav" />
        </div>
      </header>

      <main className="relative flex-1">
        {/* 2. Hero */}
        <section data-section="hero" className="relative overflow-hidden">
          <div className="hero-glow" aria-hidden="true" />
          <div className={`${WRAP} relative flex flex-col items-center pt-12 pb-6 text-center sm:pt-16`}>
            <p className="mono-pill font-jb max-w-full text-accent max-sm:whitespace-normal max-sm:rounded-2xl max-sm:text-[11px]">
              <span aria-hidden="true" className="rec-dot" />
              <span>
                {WEBINAR.eyebrow} · {webinarWhen.dateShort} · {webinarWhen.time}
              </span>
            </p>

            <h1 className="font-display mt-6 max-w-[19ch] text-[2rem] font-bold leading-[1.06] tracking-[-0.028em] text-white sm:text-[2.75rem] md:text-[3.5rem]">
              {WEBINAR.headline} <span className="text-accent">{WEBINAR.headlineAccent}</span>
            </h1>

            <p className="mt-5 max-w-[52ch] text-[1.0625rem] leading-relaxed text-muted sm:text-lg">{WEBINAR.sub}</p>

            <div className="mt-9 w-full max-w-[900px]">
              <VideoPlayer video="webinar" />
            </div>

            <div className="mt-8 flex w-full flex-col items-center">
              <SeatButton button="hero" />
            </div>
            <p className="font-jb mt-4 text-[13px] text-muted">
              {whenLine} · {WEBINAR.platform}, free
            </p>
            <Countdown targetMs={WEBINAR_START_MS} label={`Time until the live training starts, ${whenLine}`} />
          </div>
        </section>

        {/* 3. Gold stat strip */}
        <section data-section="stats" aria-label="By the numbers" className="stat-strip mt-12 sm:mt-16">
          {WEBINAR.stats.map((s) => (
            <div key={s.label} data-stat="">
              <b className="font-display block text-[2rem] font-bold leading-none text-gold sm:text-[2.5rem] md:text-[2.75rem]">{s.value}</b>
              <span className="mt-2 block text-[13.5px] text-muted">{s.label}</span>
            </div>
          ))}
        </section>

        <div className={WRAP}>
          {/* 4. What you'll learn */}
          <section data-section="learn" className="py-14 sm:py-[70px]">
            <p className="mono-label font-jb">{learn.label}</p>
            <h2 className={`${H2} mt-3.5`}>{learn.heading}</h2>
            <div className="mt-8 grid gap-4 md:grid-cols-2">
              {learn.cards.map((c, i) => (
                <article key={c.title} data-learn-card="" className="w-card sm:p-[26px]">
                  <p aria-hidden="true" className="font-jb text-xs text-accent">
                    {String(i + 1).padStart(2, "0")}
                  </p>
                  <h3 className="font-display mt-3 text-lg font-bold leading-snug text-text">{c.title}</h3>
                  <p className="mt-2 text-[14.5px] leading-relaxed text-muted">{c.body}</p>
                </article>
              ))}
            </div>
          </section>

          {/* 5. Your host */}
          <section data-section="host" className="pb-14 sm:pb-[70px]">
            <p className="mono-label font-jb">{host.label}</p>
            <div className="mt-8 grid items-center gap-7 md:grid-cols-[260px_1fr] md:gap-9">
              <div className="relative mx-auto aspect-square w-full max-w-[260px] overflow-hidden rounded-2xl border border-line-2 bg-gradient-to-br from-surface to-surface-2 md:mx-0">
                {host.photo ? (
                  <Image src={host.photo} alt={host.photoAlt} fill sizes="260px" className="object-cover" />
                ) : (
                  <span className="font-jb absolute inset-0 grid place-items-center text-[10.5px] tracking-[0.06em] text-faint">
                    [HEADSHOT]
                  </span>
                )}
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold text-text">{host.name}</h2>
                <p className="font-jb mt-1.5 text-xs uppercase tracking-[0.08em] text-gold">{host.role}</p>
                <p className="mt-3.5 max-w-[60ch] text-[15.5px] leading-relaxed text-muted">{host.bio}</p>
              </div>
            </div>
          </section>

          {/* 6. Members proof */}
          <section data-section="proof" className="pb-14 text-center sm:pb-[70px]">
            <p className="mono-label font-jb">{proof.label}</p>
            <h2 className={`${H2} mx-auto mt-3.5`}>{proof.heading}</h2>
            <div className="mt-8 grid gap-4 text-left lg:grid-cols-3">
              {proof.testimonials.map((t) => (
                <figure key={t.name} data-testimonial="" className="w-card flex flex-col">
                  <blockquote className="flex-1 text-[15px] leading-relaxed text-text">“{t.quote}”</blockquote>
                  <figcaption className="mt-4 flex items-center gap-2.5">
                    <span aria-hidden="true" className="font-jb grid h-[34px] w-[34px] flex-none place-items-center rounded-full border border-line-2 bg-surface text-xs text-accent">
                      {t.name.charAt(0)}
                    </span>
                    <span>
                      <b className="block text-sm font-semibold text-text">{t.name}</b>
                      <small className="block text-xs text-faint">{t.note}</small>
                    </span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </section>

          {/* 7. Black Friday offer */}
          <section data-section="offer" className="pb-4">
            <div className="offer-card grid items-center gap-7 p-6 sm:p-10 md:grid-cols-[1fr_auto]">
              <div>
                <p className="font-jb text-xs uppercase tracking-[0.14em] text-gold">{offer.tag}</p>
                <h2 className="font-display mt-2.5 text-[1.375rem] font-bold leading-tight tracking-[-0.02em] text-text sm:text-[1.875rem]">
                  {offer.heading}
                </h2>
                <p className="mt-2.5 max-w-[50ch] text-muted">{offer.terms}</p>
              </div>
              <p className="text-center md:px-4">
                <span className="font-display block text-[2.75rem] font-bold leading-none whitespace-nowrap text-gold sm:text-[3.25rem]">
                  {offer.amount} OFF
                </span>
                <span className="font-jb mt-2.5 block text-xs uppercase tracking-[0.08em] text-faint">
                  Closes {offer.deadline}
                </span>
              </p>
            </div>
          </section>

          {/* 8. Final CTA */}
          <section data-section="final" className="flex flex-col items-center py-16 text-center sm:py-20">
            <h2 className={H2}>
              {final.headingLead} {webinarWhen.weekday}.
            </h2>
            <p className="mt-4 mb-7 max-w-[52ch] text-[1.0625rem] text-muted sm:text-lg">{final.sub}</p>
            <SeatButton button="final" />
            <p className="font-jb mt-4 text-[13px] text-muted">{whenLine}</p>
          </section>
        </div>
      </main>

      {/* 9. Footer */}
      <Footer />
    </>
  );
}
