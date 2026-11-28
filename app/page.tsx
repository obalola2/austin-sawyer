import { existsSync } from "node:fs";
import { join } from "node:path";
import type { Metadata, Viewport } from "next";
import Image from "next/image";
import Link from "next/link";
import Analytics from "@/components/Analytics";
import VideoPlayer from "@/components/VideoPlayer";
import ApplicationForm from "@/components/cream/ApplicationForm";
import ApplyCta from "@/components/cream/ApplyCta";
import CreamTheme from "@/components/cream/CreamTheme";
import HarvestIllustration from "@/components/cream/HarvestIllustration";
import RoomCarousel from "@/components/cream/RoomCarousel";
import SiteFooter from "@/components/cream/SiteFooter";
import StickyBar from "@/components/cream/StickyBar";
import StudentVideo from "@/components/cream/StudentVideo";
import { APPLY_ID, STEP1_ID } from "@/components/cream/ids";
import { APPLICATION_PROVIDER, BRAND, type HomeCtaSource } from "@/config/tracking";
import { HOME } from "@/data/home";
import { currentOffer } from "@/lib/offer-state";

// /: the Education + Black Friday page, on the cream theme
// (components/cream/). ALL copy comes from data/home.ts; the Black Friday
// lines come from data/offer.ts through currentOffer(), which is evaluated on
// the server and swaps them for the evergreen copy once the deadline passes.
//
// Top to bottom: social proof row · headline · 3 stat tiles · Step 1 bar +
// video + CTA · Step 2 bar + application card (what the call covers | the
// application form, INLINE) · 01 the problem · 02 the room · 03 the Harvest
// Method (dark band) · 04 what's included · 05 students · 06 mentor · the
// team · 07 is this for you · FAQ · closer (dark band) · footer, plus a
// sticky bar below 1024px. There, the room, included, selective and FAQ CTAs
// are hidden (showOn="desktop"): Step 1, the sticky bar and the closer carry
// the page.
//
// PENDING COPY: anything null in data/home.ts is not rendered (a block
// without its required copy, a list item without its text, a section with
// nothing left). See the header of that file.
//
// Every Apply button only scrolls to the Step 2 form (#apply) and fires
// cta_click with its cta_source. Tracking spine: docs/TRACKING.md.
export const metadata: Metadata = {
  title: `${BRAND} | ${HOME.meta.title}`,
  description: HOME.meta.description,
  alternates: { canonical: "/" },
  openGraph: {
    title: `${BRAND} | ${HOME.meta.title}`,
    description: HOME.meta.description,
    url: "/",
    siteName: BRAND,
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#F6F3EC",
  width: "device-width",
  initialScale: 1,
};

function Arrow() {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 12h16M14 6l6 6-6 6" />
    </svg>
  );
}

/**
 * A CTA with the offer line under it, centered. Used by Step 1 and every
 * section CTA. `showOn="desktop"` hides the whole block (button and line)
 * below 1024px, where the sticky bar is the one call to action between
 * Step 1 and the closer (cream.css).
 */
function CtaBlock({
  source,
  label,
  line,
  showOn = "all",
}: {
  source: HomeCtaSource;
  label: string;
  line: string;
  showOn?: "all" | "desktop";
}) {
  return (
    <div className="d-cta" data-show-on={showOn}>
      <ApplyCta source={source}>
        {label}
        <Arrow />
      </ApplyCta>
      <p data-offer-line="" className="d-cta-line">
        {line}
      </p>
    </div>
  );
}

const filled = (items: (string | null)[]): string[] => items.filter((i): i is string => i !== null);

/** Prints `cadence` at the {cadence} token, or drops the token and the space before it. */
function withCadence(body: string, cadence: string | null): string {
  return cadence ? body.replace("{cadence}", cadence) : body.replace(/\s*\{cadence\}/, "");
}

export default async function HomePage() {
  const offer = await currentOffer();
  const { social, hero, stats, step1, step2, problem, room, harvest, included, students, mentor, team, selective, faq, closer } = HOME;

  const problemCards = problem.cards.filter((c) => c.body !== null);
  const roomItems = filled(room.items);
  const harvestCards = harvest.cards.every((c) => c.body !== null) ? harvest.cards : [];
  const includedItems = filled(included.items);
  const studentCards = students.cards.filter(
    (c) => c.quote !== null && c.name !== null && c.started !== null && c.now !== null && c.video !== null
  );
  const teamMembers = team.members.filter((m) => m.name !== null && m.photo !== null);
  const fitCards = [
    { ...selective.yes, items: filled(selective.yes.items), tone: "yes" },
    { ...selective.no, items: filled(selective.no.items), tone: "no" },
  ].filter((c) => c.items.length > 0);
  const faqItems = faq.items.filter((i) => i.a !== null);
  // The photo slot stays empty until the file is actually in /public.
  const hasMentorPhoto = existsSync(join(process.cwd(), "public", mentor.photo));

  return (
    <CreamTheme>
      <Analytics content="vsl" />

      <main className="d-home">
        <div className="d-hero">
          <div className="d-wrap d-wrap--hero">
            {/* Social proof row */}
            <div data-section="social" className="d-social">
              <div className="d-avatars" aria-hidden="true">
                {social.avatars.length > 0
                  ? social.avatars.map((a) => (
                      <Image key={a.src} src={a.src} alt="" width={96} height={96} sizes="26px" />
                    ))
                  : Array.from({ length: social.placeholderAvatars }, (_, i) => <span key={i} />)}
              </div>
              <div>
                <p className="d-social-count">{social.count}</p>
                <p className="d-social-sub">{social.sub}</p>
              </div>
            </div>

            {/* Hero */}
            <h1 className="d-h1">
              {`${hero.lead} `}
              <em>{hero.em}</em>
            </h1>
            <p className="d-hero-sub">{hero.sub}</p>

            {/* Stat tiles */}
            <dl data-section="stats" className="d-stats">
              {stats.map((s) => (
                <div key={s.label}>
                  <dd className="d-stat-value">{s.value}</dd>
                  <dt className="d-stat-label">{s.label}</dt>
                </div>
              ))}
            </dl>

            {/* Step 1: the video */}
            <section id={STEP1_ID} data-section="step-1" className="d-step" aria-labelledby="step-1-title">
              <div className="d-stepbar">
                <span className="d-steppill">{step1.pill}</span>
                <h2 id="step-1-title" className="d-steptitle">
                  {step1.title}
                </h2>
              </div>
              <div className="d-video">
                <VideoPlayer video="vsl" />
              </div>
              <CtaBlock source="step1" label={HOME.cta} line={offer.line} />
            </section>

            {/* Step 2: the application, inline */}
            <section id={APPLY_ID} data-section="step-2" className="d-step d-step--apply" aria-labelledby="step-2-title">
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
                    <ApplicationForm provider={APPLICATION_PROVIDER} unsetNotice={step2.unsetNotice} />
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

        {/* 01 · The problem */}
        <section data-section="problem" className="d-section">
          <div className="d-wrap">
            <p className="d-label">{`${problem.number} · ${problem.label}`}</p>
            <h2 className="d-h2">{problem.heading}</h2>
            {problem.body ? <p className="d-lede">{problem.body}</p> : null}
            {problemCards.length > 0 ? (
              <ul className="d-cards d-cards--2">
                {problemCards.map((c) => (
                  <li key={c.title} className="d-card">
                    <h3>{c.title}</h3>
                    <p>{c.body}</p>
                  </li>
                ))}
              </ul>
            ) : null}
            <p data-pull="" className="d-pull">
              {problem.pull}
            </p>
          </div>
        </section>

        {/* 02 · The room */}
        <section data-section="room" className="d-section d-section--band">
          <div className="d-wrap">
            {/* One column below 1024px, in source order. From 1024px the
                carousel is the left column and the copy the right one. */}
            <div className={room.media.length > 0 ? "d-room" : "d-room d-room--solo"}>
              <div className="d-room-head">
                <p className="d-label">{`${room.number} · ${room.label}`}</p>
                <h2 className="d-h2">
                  {`${room.heading} `}
                  <em>{room.headingEm}</em>
                </h2>
                {room.body ? <p className="d-lede">{withCadence(room.body, room.cadence)}</p> : null}
              </div>
              {room.media.length > 0 ? (
                <div className="d-room-media">
                  <RoomCarousel media={room.media} swipeLabel={room.swipeLabel} />
                </div>
              ) : null}
              <div className="d-room-copy">
                {roomItems.length > 0 ? (
                  <ul className="d-dashlist d-dashlist--single">
                    {roomItems.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                ) : null}
                <p className="d-close">
                  <strong>{room.close}</strong>
                </p>
              </div>
            </div>
            <CtaBlock source="room" label={HOME.cta} line={offer.line} showOn="desktop" />
          </div>
        </section>

        {/* 03 · The Harvest Method (dark band) */}
        <section data-section="harvest" className="d-band d-band--method">
          <div className="d-wrap">
            {/* The illustration sits beside the heading from 1024px, above the cards below that. */}
            <div className="d-harvest-head">
              <div>
                <p className="d-label">{`${harvest.number} · ${harvest.label}`}</p>
                <h2 className="d-h2">
                  {`${harvest.heading} `}
                  <em>{harvest.headingEm}</em>
                </h2>
                {harvest.body ? <p className="d-band-body">{harvest.body}</p> : null}
              </div>
              <HarvestIllustration seasons={harvest.seasons} />
            </div>
            {harvestCards.length > 0 ? (
              <ol className="d-cards d-cards--3">
                {harvestCards.map((c) => (
                  <li key={c.number} className="d-card">
                    <span className="d-card-number">{c.number}</span>
                    <h3>{c.title}</h3>
                    <p>{c.body}</p>
                  </li>
                ))}
              </ol>
            ) : null}
          </div>
        </section>

        {/* 04 · What's included */}
        {includedItems.length > 0 ? (
          <section data-section="included" className="d-section d-section--flush">
            <div className="d-wrap">
              <p className="d-label">{`${included.number} · ${included.label}`}</p>
              <h2 className="d-h2">{included.heading}</h2>
              {included.body ? <p className="d-lede">{included.body}</p> : null}
              <ul className="d-dashlist">
                {includedItems.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <CtaBlock source="included" label={HOME.cta} line={offer.line} showOn="desktop" />
            </div>
          </section>
        ) : null}

        {/* 05 · Students. Hidden until at least one card is complete. */}
        {studentCards.length > 0 ? (
          <section data-section="students" className="d-section d-section--band">
            <div className="d-wrap">
              <p className="d-label">{`${students.number} · ${students.label}`}</p>
              <h2 className="d-h2">
                {`${students.heading} `}
                <em>{students.headingEm}</em>
              </h2>
              <ul className="d-cards d-cards--3 d-students">
                {studentCards.map((c) => (
                  <li key={c.name} className="d-card d-student">
                    <StudentVideo src={c.video!} poster={c.poster} name={c.name!} />
                    <blockquote>{c.quote}</blockquote>
                    <p className="d-student-who">
                      <b>{c.name}</b>
                      {` · Started: ${c.started} `}
                      <Arrow />
                      {` Now: ${c.now}`}
                    </p>
                  </li>
                ))}
              </ul>
              <p data-disclaimer="" className="d-fine">
                {students.disclaimer}
              </p>
            </div>
          </section>
        ) : null}

        {/* 06 · Meet your mentor */}
        <section data-section="mentor" className="d-section">
          <div className="d-wrap">
            <p className="d-label">{`${mentor.number} · ${mentor.label}`}</p>
            <div className="d-mentor">
              <div className="d-mentor-aside">
                {hasMentorPhoto ? (
                  <Image src={mentor.photo} alt={mentor.photoAlt} width={mentor.photoWidth} height={mentor.photoHeight} sizes="(min-width: 1024px) 420px, (min-width: 768px) 40vw, (min-width: 640px) 420px, calc(100vw - 48px)" />
                ) : null}
                <figure className="d-quote">
                  <blockquote>{mentor.quote}</blockquote>
                  <figcaption>{mentor.quoteBy}</figcaption>
                </figure>
              </div>
              <div className="d-mentor-story">
                <h2 className="d-h2">
                  {`${mentor.heading} `}
                  <em>{mentor.headingEm}</em>
                </h2>
                {mentor.paragraphs?.map((p) => (
                  <p key={p}>{p}</p>
                ))}
                {mentor.strong ? (
                  <p>
                    <strong>{mentor.strong}</strong>
                  </p>
                ) : null}
                <p className="d-signature">
                  <b>{mentor.name}</b>
                  <span>{mentor.role}</span>
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* The team. Hidden until a member has a name and a photo. */}
        {teamMembers.length > 0 ? (
          <section data-section="team" className="d-section d-section--band">
            <div className="d-wrap">
              <p className="d-label">{team.label}</p>
              <h2 className="d-h2">{team.heading}</h2>
              {team.body ? <p className="d-lede">{team.body}</p> : null}
              <ul className="d-cards d-cards--4 d-team">
                {teamMembers.map((m) => (
                  <li key={m.role} className="d-card">
                    <Image src={m.photo!} alt={m.name!} width={440} height={517} sizes="(min-width: 768px) 260px, 45vw" />
                    <h3>{m.name}</h3>
                    <p className="d-team-role">{m.role}</p>
                    {m.bio ? <p>{m.bio}</p> : null}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ) : null}

        {/* 07 · Is this for you? Hidden until a card has a bullet. */}
        {fitCards.length > 0 ? (
          <section data-section="selective" className="d-section">
            <div className="d-wrap">
              <p className="d-label">{`${selective.number} · ${selective.label}`}</p>
              <h2 className="d-h2">
                {`${selective.heading} `}
                <em>{selective.headingEm}</em>
              </h2>
              <div className="d-cards d-cards--2">
                {fitCards.map((c) => (
                  <div key={c.title} className="d-card d-fit" data-tone={c.tone}>
                    <h3>{c.title}</h3>
                    <ul>
                      {c.items.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              <CtaBlock source="selective" label={HOME.cta} line={offer.line} showOn="desktop" />
            </div>
          </section>
        ) : null}

        {/* FAQ. Hidden until an item has an answer. */}
        {faqItems.length > 0 ? (
          <section data-section="faq" className="d-section d-section--band">
            <div className="d-wrap">
              <h2 className="d-h2">{faq.heading}</h2>
              <dl className="d-faq">
                {faqItems.map((item) => (
                  <div key={item.q}>
                    <dt>{item.q}</dt>
                    <dd>{item.lead ? `${item.lead} ${item.a}` : item.a}</dd>
                  </div>
                ))}
              </dl>
              <CtaBlock source="faq" label={HOME.cta} line={offer.faqLine} showOn="desktop" />
            </div>
          </section>
        ) : null}

        {/* Closer (dark band). Copy from data/offer.ts. */}
        <section data-section="closer" data-offer={offer.active ? "active" : "evergreen"} className="d-band">
          <div className="d-wrap">
            <p className="d-label">{offer.closer.label}</p>
            <h2 className="d-h2">
              {`${offer.closer.heading} `}
              <em>{offer.closer.headingEm}</em>
            </h2>
            <p className="d-band-body">{offer.closer.body}</p>
            <ApplyCta source="closer">
              {offer.closer.button}
              <Arrow />
            </ApplyCta>
            <p className="d-band-fine">{closer.fine}</p>
          </div>
        </section>
      </main>

      <SiteFooter />

      <StickyBar>
        <p data-sticky-line="" className="d-sticky-line">
          {offer.line}
        </p>
        <ApplyCta source="sticky">{HOME.cta}</ApplyCta>
      </StickyBar>
    </CreamTheme>
  );
}
