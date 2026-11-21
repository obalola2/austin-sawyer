import type { Metadata } from "next";
import Image from "next/image";
import Analytics from "@/components/Analytics";
import ApplyButton from "@/components/ApplyButton";
import Countdown from "@/components/Countdown";
import Footer from "@/components/Footer";
import StickyCta from "@/components/StickyCta";
import VideoPlayer from "@/components/VideoPlayer";
import Wordmark from "@/components/Wordmark";
import { BRAND, type CtaButton } from "@/config/tracking";
import { WEBINAR } from "@/data/webinar";
import { WEBINAR_START_MS, webinarWhen } from "@/lib/webinar";

// /webinar: registration page for the live training. ALL copy, dates and
// numbers come from data/webinar.ts. Top to bottom: announcement line · sticky
// nav · hero (video, date + countdown, h1, sub, CTA) · proof bar · results
// (only when its image is set) · host (photo + pull quote) · "Our results, out
// in the open" (4 stat tiles + optional top-results list) · who it is for
// (two columns + CTA) · disclaimer block · what to expect (4 modules) ·
// members (testimonials + screenshot slots) · Black Friday offer · urgency close (countdown + CTA)
// · footer. A bottom sticky bar appears once the hero CTA has scrolled away.
//
// Every "Save my seat" opens the webinar Typeform (NEXT_PUBLIC_TYPEFORM_ID_WEBINAR)
// with cta_source forced to "webinar" and landing_path forced to "/webinar";
// cta_click says which button (cta_button: nav | hero | mid | final | sticky)
// in its params only. Until that env is set the buttons show a "Registration
// opens soon" toast. Same tracking spine as /, plus WebinarRegistration next
// to the Lead (lib/typeform.ts). Never indexed (app/webinar/layout.tsx).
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

/** The nav pill and the sticky bar hold the bare button; every other one carries the microcopy under it. */
function SeatButton({ button }: { button: CtaButton }) {
  const nav = button === "nav";
  const bare = nav || button === "sticky";
  const el = (
    <ApplyButton form="webinar" variant={nav ? "outline" : "pill"} button={button} unsetNotice={UNSET_NOTICE}>
      {WEBINAR.ctaLabel}
      {bare ? null : <Arrow />}
    </ApplyButton>
  );
  if (bare) return el;
  return (
    <div className="flex w-full flex-col items-center gap-3">
      {el}
      <p data-cta-microcopy="" className="text-sm text-faint">
        {WEBINAR.ctaMicrocopy}
      </p>
    </div>
  );
}

function Disclaimer({ children }: { children: string }) {
  return (
    <p data-disclaimer="" className="border-t border-line pt-5 text-[12.5px] leading-relaxed text-faint">
      {children}
    </p>
  );
}

function Check() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="mt-[3px] flex-none text-accent">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

function Cross() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="mt-[3px] flex-none text-faint">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

const WRAP = "mx-auto w-full max-w-[1040px] px-4 sm:px-6";
const H2 =
  "font-display max-w-[24ch] text-[1.625rem] font-bold leading-[1.1] tracking-[-0.02em] text-text sm:text-[2.125rem] md:text-[2.375rem]";

const HERO_CTA_ID = "hero-cta";

export default function WebinarPage() {
  const { proofBar, results, host, track, fit, learn, proof, offer, final } = WEBINAR;
  const whenLine = `${webinarWhen.dateLong} · ${webinarWhen.time}`;
  const whenTight = `${webinarWhen.dateTight} · ${webinarWhen.time}`;
  const countdownLabel = `Time until the live training starts, ${whenLine}`;
  const topRows = track.top.rows.filter((r) => r.label && r.result);
  const showTop = topRows.length === track.top.rows.length;

  return (
    <>
      <Analytics content="webinar" />

      {/* 1. Announcement line above the hero */}
      <p data-announce="" className="font-jb flex items-center justify-center gap-2 border-b border-line bg-surface-2 px-4 py-2.5 text-center text-[11px] uppercase leading-snug tracking-[0.1em] text-accent sm:text-[11.5px]">
        <span aria-hidden="true" className="rec-dot" />
        <span>
          {WEBINAR.eyebrow}, {webinarWhen.dateTight}
        </span>
      </p>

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
        {/* 2. Hero: video, date + countdown, headline, sub, CTA */}
        <section data-section="hero" className="relative overflow-hidden">
          <div className="hero-glow" aria-hidden="true" />
          <div className={`${WRAP} relative flex flex-col items-center pt-8 pb-12 text-center sm:pt-12 sm:pb-16`}>
            <div className="w-full max-w-[900px]">
              <VideoPlayer video="webinar" />
            </div>

            <p className="font-jb mt-8 text-[13px] text-muted">
              {whenLine} · {WEBINAR.platform}, free
            </p>
            <Countdown targetMs={WEBINAR_START_MS} label={countdownLabel} className="mt-4" />

            <h1 className="font-display mt-9 max-w-[24ch] text-[1.75rem] font-bold leading-[1.1] tracking-[-0.025em] text-white sm:text-[2.375rem] md:text-[2.875rem]">
              {WEBINAR.headlineLead} {WEBINAR.systemName} <span className="text-accent">{WEBINAR.headlineAccent}</span>
              {WEBINAR.headlineRest}
            </h1>

            <p className="mt-5 max-w-[52ch] text-[1.0625rem] leading-relaxed text-muted sm:text-lg">{WEBINAR.sub}</p>

            <div id={HERO_CTA_ID} className="mt-8 flex w-full flex-col items-center">
              <SeatButton button="hero" />
            </div>
          </div>
        </section>

        {/* 3. Proof bar */}
        <section data-section="proofbar" aria-label={proofBar.label} className="border-y border-line bg-surface-2">
          <p className={`${WRAP} flex flex-col items-center justify-center gap-x-4 gap-y-1.5 py-4 text-center text-[13.5px] leading-snug md:flex-row`}>
            <span className="font-jb text-[11px] uppercase tracking-[0.16em] text-gold">{proofBar.label}</span>
            <span data-proof-line="" className="font-medium text-text">
              {proofBar.line}
            </span>
            <span className="text-faint">{proofBar.disclaimer}</span>
          </p>
        </section>

        <div className={WRAP}>
          {/* 4. Results: only once a real image is set in data/webinar.ts */}
          {results.image.src ? (
            <section data-section="results" className="pt-14 sm:pt-[70px]">
              <p className="mono-label font-jb">{results.label}</p>
              <h2 className={`${H2} mt-3.5`}>{results.heading}</h2>
              <div className="relative mt-8 aspect-[16/10] w-full overflow-hidden rounded-[14px] border border-line-2 bg-surface-2">
                <Image src={results.image.src} alt={results.image.alt} fill sizes="(min-width: 1040px) 992px, 100vw" className="object-contain" />
              </div>
              <p className="mt-6 max-w-[68ch] text-[15.5px] leading-relaxed text-muted">{results.explanation}</p>
              <div className="mt-6">
                <Disclaimer>{results.disclaimer}</Disclaimer>
              </div>
            </section>
          ) : null}

          {/* 5. Host: photo + pull quote */}
          <section data-section="host" className="py-14 sm:py-[70px]">
            <div className="grid items-center gap-7 md:grid-cols-[260px_1fr] md:gap-10">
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
                <p className="mono-label font-jb">{host.label}</p>
                <blockquote className="font-display mt-4 border-l-2 border-gold pl-5 text-[1.3125rem] font-semibold leading-[1.3] tracking-[-0.015em] text-text sm:text-[1.625rem] md:text-[1.75rem]">
                  “{host.quote}”
                </blockquote>
                <h2 className="font-display mt-6 text-lg font-bold text-text">{host.name}</h2>
                <p className="font-jb mt-1 text-xs uppercase tracking-[0.08em] text-gold">{host.role}</p>
                <p className="mt-3 max-w-[60ch] text-[15px] leading-relaxed text-muted">{host.bio}</p>
              </div>
            </div>
          </section>

          {/* 6. Our results, out in the open: 4 tiles + optional top-results list */}
          <section data-section="stats" className="pb-14 sm:pb-[70px]">
            <h2 className={H2}>{track.heading}</h2>
            <p className="mt-4 max-w-[60ch] text-[15.5px] leading-relaxed text-muted">{track.intro}</p>
            <div className="stat-tiles mt-8">
              {track.stats.map((s) => (
                <div key={s.label} data-stat="">
                  <b className="font-display block text-[1.625rem] font-bold leading-none text-gold sm:text-[2.25rem]">{s.value}</b>
                  <span className="mt-2 block text-[13px] leading-snug text-muted">{s.label}</span>
                </div>
              ))}
            </div>
            {showTop ? (
              <div data-top-results="" className="mt-8">
                <h3 className="mono-label font-jb">{track.top.heading}</h3>
                <ol className="mt-4 divide-y divide-line rounded-[14px] border border-line-2 bg-surface-2">
                  {topRows.map((r) => (
                    <li key={`${r.label}${r.who}${r.date}`} className="flex items-center justify-between gap-4 px-5 py-4">
                      <span className="min-w-0">
                        <b className="block text-[15px] font-semibold text-text">{r.label}</b>
                        <small className="font-jb mt-1 block text-xs text-faint">
                          {[r.who, r.date].filter(Boolean).join(" · ")}
                        </small>
                      </span>
                      <span className="font-display flex-none text-xl font-bold text-gold">{r.result}</span>
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}
          </section>

          {/* 7. Who it is for, then the second CTA */}
          <section data-section="fit" className="pb-12 sm:pb-14">
            <h2 className={H2}>{fit.heading}</h2>
            <div className="mt-8 grid gap-4 md:grid-cols-2">
              <article data-fit="yes" className="w-card sm:p-[26px]">
                <h3 className="font-display text-lg font-bold leading-snug text-text">{fit.yes.title}</h3>
                <ul className="mt-4 space-y-3">
                  {fit.yes.bullets.map((b) => (
                    <li key={b} className="flex gap-3 text-[15px] leading-relaxed text-text">
                      <Check />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </article>
              <article data-fit="no" className="w-card sm:p-[26px]">
                <h3 className="font-display text-lg font-bold leading-snug text-text">{fit.no.title}</h3>
                <ul className="mt-4 space-y-3">
                  {fit.no.bullets.map((b) => (
                    <li key={b} className="flex gap-3 text-[15px] leading-relaxed text-muted">
                      <Cross />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </article>
            </div>
            <div className="mt-9">
              <SeatButton button="mid" />
            </div>
          </section>

          {/* 8. Disclaimer block */}
          <section data-section="disclaimer" aria-label="Disclaimer" className="pb-14 sm:pb-[70px]">
            <Disclaimer>{WEBINAR.disclaimer}</Disclaimer>
          </section>

          {/* 9. What to expect inside the livestream */}
          <section data-section="learn" className="pb-14 sm:pb-[70px]">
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

          {/* 10. Members: testimonials, then screenshot slots */}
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
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              {proof.screenshots.map((shot, i) => (
                <div key={shot.src || i} data-screenshot="" className="relative aspect-[4/3] overflow-hidden rounded-[14px] border border-line-2 bg-[#313338]/25">
                  {shot.src ? (
                    <Image src={shot.src} alt={shot.alt} fill sizes="(min-width: 640px) 330px, 100vw" className="object-cover object-top" />
                  ) : (
                    <span className="font-jb absolute inset-0 grid place-items-center text-[10.5px] tracking-[0.06em] text-faint">
                      [SCREENSHOT]
                    </span>
                  )}
                </div>
              ))}
            </div>
            <p className="mx-auto mt-5 max-w-[60ch] text-[13px] leading-relaxed text-faint">{proof.disclaimer}</p>
          </section>

          {/* 11. Black Friday offer */}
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

          {/* 12. Urgency close */}
          <section data-section="final" className="flex flex-col items-center py-16 text-center sm:py-20">
            <h2 className={H2}>
              {webinarWhen.weekday}, {webinarWhen.monthDay} at {webinarWhen.time}, {final.headingTail}
            </h2>
            <p className="mt-4 max-w-[52ch] text-[1.0625rem] text-muted sm:text-lg">{final.sub}</p>
            <Countdown targetMs={WEBINAR_START_MS} label={countdownLabel} />
            <div className="mt-8 w-full">
              <SeatButton button="final" />
            </div>
            <p className="font-jb mt-4 text-[13px] text-muted">{final.note}</p>
          </section>
        </div>
      </main>

      {/* 13. Footer, with room under it for the sticky bar */}
      <Footer riskLine={WEBINAR.riskLine} />
      <div aria-hidden="true" className="sticky-cta-spacer" />

      <StickyCta watchId={HERO_CTA_ID} when={whenTight}>
        <SeatButton button="sticky" />
      </StickyCta>
    </>
  );
}
