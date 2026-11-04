import type { Metadata } from "next";
import Analytics, { BIO_CTA_ID } from "@/components/Analytics";
import ApplyButton from "@/components/ApplyButton";
import Footer from "@/components/Footer";
import Wordmark from "@/components/Wordmark";
import { BRAND } from "@/config/tracking";

// /bio: the Instagram-bio landing. No video. Top to bottom: sticky nav ·
// hero · three feature cards (#approach) · HQ strip (#community) · footer.
// Both "Apply now" buttons open the SEPARATE bio Typeform
// (NEXT_PUBLIC_TYPEFORM_ID_BIO) with cta_source forced to ig_bio and
// landing_path forced to /bio; cta_click says which button (cta_button:
// nav | hero) in its params only. Same tracking spine as /, minus every
// vsl_* event. ViewContent observes the hero CTA block. Never indexed.
export const metadata: Metadata = {
  title: `${BRAND} | Apply`,
  robots: { index: false, follow: false },
};

const FEATURES = [
  {
    title: "Rules-based systematic trading",
    body: "Proven strategies. Clear rules. Remove emotion. Trade with structure.",
    icon: (
      <>
        <path d="M4 6h16M4 12h10M4 18h7" />
        <path d="m16 17 2 2 4-4" />
      </>
    ),
  },
  {
    title: "Weekly accountability",
    body: "Stay consistent with weekly check-ins, performance reviews, and real accountability.",
    icon: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M3 10h18M8 3v4M16 3v4" />
        <path d="m9 15 2 2 4-4" />
      </>
    ),
  },
  {
    title: "Trader community",
    body: "Connect. Share. Grow. Surround yourself with serious traders on the same path.",
    icon: (
      <>
        <circle cx="9" cy="8" r="3.5" />
        <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
        <path d="M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4.5-6.2" />
      </>
    ),
  },
] as const;

/** Decorative candle/line texture behind the hero. Random-looking, static, no data. */
function HeroChart() {
  const candles = [
    [60, 150, 210, 170, 190], [120, 170, 230, 180, 215], [180, 160, 220, 210, 175],
    [240, 140, 200, 150, 185], [300, 120, 190, 180, 135], [360, 130, 210, 140, 195],
    [420, 150, 230, 220, 165], [480, 110, 180, 120, 170], [540, 90, 160, 150, 105],
    [600, 100, 170, 110, 160], [660, 130, 200, 190, 145], [720, 80, 150, 90, 140],
    [780, 70, 140, 130, 85], [840, 90, 160, 100, 150], [900, 60, 130, 120, 75],
    [960, 80, 150, 90, 140], [1020, 50, 120, 110, 65], [1080, 70, 140, 80, 130],
    [1140, 40, 110, 100, 55],
  ] as const;
  return (
    <div className="hero-chart" aria-hidden="true">
      <svg viewBox="0 0 1200 320" preserveAspectRatio="xMidYMid slice" fill="none" stroke="currentColor">
        <g strokeWidth="1">
          {[40, 100, 160, 220, 280].map((y) => (
            <line key={y} x1="0" x2="1200" y1={y} y2={y} strokeOpacity="0.5" />
          ))}
        </g>
        <polyline
          strokeWidth="2"
          points="0,260 80,235 160,245 240,210 320,220 400,180 480,195 560,150 640,165 720,120 800,135 880,95 960,110 1040,70 1120,85 1200,50"
        />
        <g strokeWidth="2">
          {candles.map(([x, hi, lo, open, close]) => (
            <g key={x}>
              <line x1={x} x2={x} y1={hi} y2={lo} />
              <rect x={x - 6} y={Math.min(open, close)} width="12" height={Math.max(4, Math.abs(open - close))} fill="currentColor" fillOpacity={close < open ? 0.9 : 0.15} />
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}

/**
 * Decorative card, ≥1100px only. A label and a sparkline; no price, no
 * percentage. Absolutely positioned inside the hero so it never shifts the
 * centered column.
 */
function ChartCard() {
  return (
    <div
      aria-hidden="true"
      className="absolute top-1/2 right-10 hidden w-[220px] -translate-y-1/2 rounded-[14px] border border-line-2 bg-surface p-5 shadow-[0_30px_80px_-40px_var(--accent-glow)] min-[1100px]:block"
    >
      <div className="flex items-center justify-between">
        <span className="font-display text-sm font-bold tracking-tight text-text">US30</span>
        <span className="h-2 w-2 rounded-full bg-accent" />
      </div>
      <svg viewBox="0 0 180 64" className="mt-4 h-16 w-full" fill="none">
        <defs>
          <linearGradient id="bio-spark-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--accent)" stopOpacity="0.3" />
            <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M0 50 L18 44 L36 47 L54 36 L72 40 L90 28 L108 32 L126 20 L144 24 L162 12 L180 16 V64 H0 Z"
          fill="url(#bio-spark-fill)"
        />
        <polyline
          points="0,50 18,44 36,47 54,36 72,40 90,28 108,32 126,20 144,24 162,12 180,16"
          stroke="var(--accent)"
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>
      <p className="mt-3 text-[11px] text-faint">Illustrative chart</p>
    </div>
  );
}

export default function BioPage() {
  return (
    <>
      <Analytics content="bio" />

      <header className="site-nav">
        <div className="mx-auto flex h-16 w-full max-w-[1120px] items-center justify-between gap-4 px-4 sm:grid sm:grid-cols-[1fr_auto_1fr]">
          <Wordmark />
          <nav aria-label="Sections" className="hidden items-center gap-7 sm:flex">
            <a href="#approach" className="nav-link focus-ring rounded-md">
              Approach
            </a>
            <a href="#community" className="nav-link focus-ring rounded-md">
              Community
            </a>
          </nav>
          <div className="flex justify-end">
            <ApplyButton form="bio" variant="outline" button="nav" />
          </div>
        </div>
      </header>

      <main className="relative flex-1">
        {/* 2. Hero */}
        <section className="relative overflow-hidden">
          <div className="hero-glow" aria-hidden="true" />
          <HeroChart />
          <ChartCard />
          <div className="relative mx-auto w-full max-w-[1120px] px-4 pt-14 pb-16 sm:pt-20 sm:pb-24">
            <div className="flex flex-col items-center text-center">
              <h1 className="font-display max-w-[20ch] text-[2.125rem] font-bold leading-[1.08] tracking-[-0.02em] text-text sm:text-[2.875rem] md:text-[3.375rem]">
                Trading is hard when you&rsquo;re doing it alone.
              </h1>

              <p className="mt-6 max-w-[48ch] text-[1.0625rem] leading-relaxed text-muted sm:text-lg">
                Rules-based systematic trading. Weekly accountability.
                <br />
                A community of traders growing <span className="font-semibold text-accent">together.</span>
              </p>

              <div id={BIO_CTA_ID} className="mt-7 flex flex-col items-center gap-3.5">
                <ApplyButton form="bio" variant="pill" button="hero">
                  Apply now
                  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </ApplyButton>
                <p className="flex items-center gap-2 text-sm text-faint">
                  <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-accent" />
                  Limited spots. Next cohort starts soon.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Approach */}
        <section id="approach" className="anchor-section mx-auto w-full max-w-[1120px] px-4 pb-16 sm:pb-24">
          <h2 className="sr-only">Our approach</h2>
          <div className="grid gap-4 md:grid-cols-3 md:gap-5">
            {FEATURES.map((f) => (
              <article key={f.title} className="feature-card">
                <div aria-hidden="true" className="grid h-10 w-10 place-items-center rounded-lg bg-[var(--accent-soft)] text-accent">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    {f.icon}
                  </svg>
                </div>
                <h3 className="font-display mt-5 text-lg font-bold leading-snug tracking-[-0.01em] text-text">{f.title}</h3>
                <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted">{f.body}</p>
              </article>
            ))}
          </div>
        </section>

        {/* 4. Community / HQ strip */}
        <section id="community" className="anchor-section hq-strip border-y border-line">
          <div className="mx-auto flex w-full max-w-[720px] flex-col items-center gap-4 px-4 py-14 text-center sm:py-20">
            <p className="flex items-center justify-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-faint">
              <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-accent">
                <path d="M12 22s7-6.3 7-12a7 7 0 1 0-14 0c0 5.7 7 12 7 12Z" />
                <circle cx="12" cy="10" r="2.5" />
              </svg>
              QuantFarming HQ &middot; Scottsdale, Arizona
            </p>
            <p className="font-display max-w-[30ch] text-2xl font-bold leading-snug tracking-[-0.015em] text-text sm:text-[2rem]">
              A community built in the desert. Focused on discipline, consistency, and long-term growth.
            </p>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
