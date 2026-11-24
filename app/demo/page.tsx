import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import Analytics from "@/components/Analytics";
import VideoPlayer from "@/components/VideoPlayer";
import DemoFooter from "@/components/demo/DemoFooter";
import DemoStickyBar from "@/components/demo/DemoStickyBar";
import InlineApplication from "@/components/demo/InlineApplication";
import ScrollCta from "@/components/demo/ScrollCta";
import { DEMO_APPLY_ID, DEMO_HERO_ID } from "@/components/demo/ids";
import { BRAND } from "@/config/tracking";
import { DEMO } from "@/data/demo";

// /demo: the private-walkthrough application page, on its own cream theme
// (components/demo/demo.css). ALL copy, logo slots and optional blocks come
// from data/demo.ts. Top to bottom: press strip (only when logos are set) ·
// social proof row · headline · 3 stat tiles · Step 1 bar + video · Step 2
// bar + application card (what the call covers | the Typeform, INLINE) ·
// 01 account ownership (logo grid only when set, note card) · 02 what's
// included (dash list) · guarantee (only when set) · CTA band · footer. A
// mobile sticky bar scrolls to Step 2.
//
// The form is NEXT_PUBLIC_TYPEFORM_ID_DEMO embedded inline with the same 16
// hidden fields, cta_source forced to "demo" and landing_path forced to
// "/demo" (lib/typeform.ts). Both CTAs (band, sticky) only scroll to it and
// fire cta_click with cta_button in the params. Same tracking spine as /.
// No performance figures, no dollar or percent sign outside the footer: the
// tests enforce it. Never indexed (app/demo/layout.tsx).
export const metadata: Metadata = {
  title: `${BRAND} | Private walkthrough`,
  description: DEMO.cta.body,
};

function Arrow() {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 12h16M14 6l6 6-6 6" />
    </svg>
  );
}

export default function DemoPage() {
  const { press, social, hero, stats, step1, step2, ownership, included, guarantee, cta } = DEMO;
  const avatars = social.avatars.length
    ? social.avatars.map((src) => (
        // Decorative: the count next to it is the content.
        <Image key={src} src={src} alt="" width={26} height={26} />
      ))
    : Array.from({ length: social.placeholderAvatars }, (_, i) => <span key={i} />);

  return (
    <>
      <Analytics content="demo" />

      {/* A. Press strip. Renders only when logos are set. */}
      {press.logos.length > 0 ? (
        <div data-section="press" className="d-press">
          <div className="d-wrap d-press-inner">
            <span className="d-press-label">{press.label}</span>
            {press.logos.map((logo) => (
              <Image key={logo.src} src={logo.src} alt={logo.name} width={logo.width} height={logo.height} />
            ))}
          </div>
        </div>
      ) : null}

      <main>
        <div className="d-hero">
          <div className="d-wrap d-wrap--hero">
            {/* B. Social proof row */}
            <div data-section="social" className="d-social">
              <div className="d-avatars" aria-hidden="true">
                {avatars}
              </div>
              <div>
                <p className="d-social-count">{social.count}</p>
                <p className="d-social-sub">{social.sub}</p>
              </div>
            </div>

            {/* C. Hero */}
            <h1 id={DEMO_HERO_ID} className="d-h1">
              {`${hero.lead} `}
              <em>{hero.em}</em>
            </h1>

            {/* D. Stat tiles */}
            <dl data-section="stats" className="d-stats">
              {stats.map((s) => (
                <div key={s.label}>
                  <dd className="d-stat-value">{s.value}</dd>
                  <dt className="d-stat-label">{s.label}</dt>
                </div>
              ))}
            </dl>

            {/* E. Step 1: the video */}
            <section data-section="step-1" className="d-step" aria-labelledby="step-1-title">
              <div className="d-stepbar">
                <span className="d-steppill">{step1.pill}</span>
                <h2 id="step-1-title" className="d-steptitle">
                  {step1.title}
                </h2>
              </div>
              <div className="d-video">
                <VideoPlayer video="demo" />
              </div>
            </section>

            {/* F. Step 2: the application, inline */}
            <section id={DEMO_APPLY_ID} data-section="step-2" className="d-step d-step--apply" aria-labelledby="step-2-title">
              <div className="d-stepbar">
                <span className="d-steppill">{step2.pill}</span>
                <h2 id="step-2-title" className="d-steptitle">
                  {step2.title}
                </h2>
              </div>
              <div className="d-apply">
                <ol className="d-apply-progress">
                  {step2.progress.map((label, i) => (
                    <li key={label} aria-current={i === 0 ? "step" : undefined}>
                      {label}
                    </li>
                  ))}
                </ol>
                <div className="d-apply-body">
                  <div className="d-apply-info">
                    <h3>{step2.heading}</h3>
                    <p>{step2.intro}</p>
                    <ul>
                      {step2.bullets.map((b) => (
                        <li key={b}>{b}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="d-apply-formcol">
                    <InlineApplication unsetNotice={step2.unsetNotice} />
                    <p data-consent="" className="d-consent">
                      {`${step2.consentLead} `}
                      <Link href="/terms">Terms</Link>
                      {" and "}
                      <Link href="/privacy">Privacy Policy</Link>.
                    </p>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>

        {/* G. 01 · Account ownership & control */}
        <section data-section="ownership" className="d-section">
          <div className="d-wrap">
            <p className="d-label">{`${ownership.number} · ${ownership.label}`}</p>
            <h2 className="d-h2">
              {`${ownership.heading} `}
              <em>{ownership.headingEm}</em>
            </h2>
            <p className="d-lede">{ownership.body}</p>
            {ownership.logos.length > 0 ? (
              <ul data-logo-grid="" className="d-logos">
                {ownership.logos.map((logo) => (
                  <li key={logo.src}>
                    <Image src={logo.src} alt={logo.name} width={logo.width} height={logo.height} />
                  </li>
                ))}
              </ul>
            ) : null}
            <p data-note="" className="d-note">
              {ownership.note}
            </p>
          </div>
        </section>

        {/* H. 02 · What's included */}
        <section data-section="included" className="d-section d-section--band">
          <div className="d-wrap">
            <p className="d-label">{`${included.number} · ${included.label}`}</p>
            <h2 className="d-h2">
              {`${included.heading} `}
              <em>{included.headingEm}</em>
            </h2>
            <p className="d-lede">{included.body}</p>
            <ul className="d-dashlist">
              {included.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </section>

        {/* I. Guarantee. Renders only when set in data/demo.ts. */}
        {guarantee ? (
          <section data-section="guarantee" className="d-guarantee-wrap">
            <div className="d-wrap">
              <div className="d-guarantee">
                <div className="d-guarantee-figure">
                  <b>{guarantee.number}</b>
                  <span>{guarantee.unit}</span>
                </div>
                <div className="d-guarantee-body">
                  <p className="d-label">{guarantee.label}</p>
                  <h2>
                    {`${guarantee.heading} `}
                    <em>{guarantee.headingEm}</em>
                  </h2>
                  <p>{guarantee.body}</p>
                  <p>
                    <strong>Please note:</strong> {guarantee.note}
                  </p>
                </div>
              </div>
            </div>
          </section>
        ) : null}

        {/* J. CTA band */}
        <section data-section="cta" className="d-band">
          <div className="d-wrap">
            <p className="d-label">{cta.label}</p>
            <h2 className="d-h2">
              {`${cta.heading} `}
              <em>{cta.headingEm}</em>
            </h2>
            <p className="d-band-body">{cta.body}</p>
            <ScrollCta button="band" className="d-btn">
              {cta.button}
              <Arrow />
            </ScrollCta>
            <p className="d-band-fine">{cta.fine}</p>
          </div>
        </section>
      </main>

      {/* K. Footer */}
      <DemoFooter />

      <div className="d-sticky-spacer" aria-hidden="true" />
      <DemoStickyBar>
        <ScrollCta button="sticky" className="d-btn">
          {cta.sticky}
        </ScrollCta>
      </DemoStickyBar>
    </>
  );
}
