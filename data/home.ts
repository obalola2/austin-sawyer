/**
 * HOME CONTENT, the one file to edit for / (the Education + Black Friday page).
 *
 * Every line of copy on / comes from here, except the Black Friday lines,
 * which are derived from data/offer.ts.
 *
 * PENDING COPY IS `null`. The rule the page follows, everywhere:
 *   · a block whose required copy is null is NOT rendered
 *   · a list item whose text is null is dropped
 *   · a section with nothing left to show is not rendered at all
 * So filling a null is all it takes to switch a block on, and nothing in
 * [BRACKETS] can reach the page: `npm run copy:check` (run before every build)
 * fails on any bracket or em dash in this file.
 *
 * Two kinds of null, marked on each line:
 *   DRAFT    the wording exists in Shah's draft but was not in the build spec.
 *            Paste it verbatim.
 *   CONFIRM  Sawyer has to confirm a fact before the line can be written.
 *
 * No em dashes. No performance or return figures: the only dollar amount on
 * the page is the discount (data/offer.ts) and the only percent signs are the
 * payout split tile and "the 1%" in the pull line. The tests enforce both.
 *
 * Plain data only: no imports, no env reads (the tests and
 * scripts/copy-check.mjs import this file directly).
 */

/** A media slot for the room carousel. `src` is a path under /public/room. */
export type RoomMedia = {
  kind: "image" | "video";
  src: string;
  /** Video only: the still shown before it plays. */
  poster?: string;
  alt: string;
  caption: string;
  width: number;
  height: number;
};

/** A student card renders only when quote, name, started, now AND video are all set. */
export type StudentCard = {
  quote: string | null;
  name: string | null;
  /** "Started: ..." */
  started: string | null;
  /** "Now: ..." Where they are in the program. Never a profit figure. */
  now: string | null;
  /** A path under /public/students, e.g. "/students/name.mp4". */
  video: string | null;
  poster: string | null;
};

/** A team card renders only when name AND photo are set. */
export type TeamMember = { role: string; name: string | null; photo: string | null; bio: string | null };

export type FaqItem = { q: string; a: string | null };

const ROOM_MEDIA: RoomMedia[] = [];

export const HOME = {
  /* ── <head> ────────────────────────────────────────────────────────────── */

  meta: {
    /** Printed after "QuantFarming | ". */
    title: "Trading education and live mentorship",
    description:
      "Learn from an Arizona-based team of traders. Join us in the room, or join every session live from anywhere.",
  },

  /* ── hero ──────────────────────────────────────────────────────────────── */

  social: {
    count: "500+ Traders",
    sub: "In the community",
    /** Brand-colored placeholder circles. No stock photos. */
    placeholderAvatars: 5,
  },

  hero: {
    lead: "What If You Could Learn to Trade Like a Professional...",
    /** The italic green second half. */
    em: "Without Risking Your Own Money And Get Rewarded For It?",
    sub: "Learn from an Arizona-based team of traders. Join us in the room, or join every session live from anywhere.",
  },

  /**
   * No performance figures, ever. The draft's middle tile ("7 Figures / IN
   * STUDENT PROFITS") is a performance claim and was replaced on purpose.
   */
  stats: [
    { value: "80%-90%", label: "PERFORMANCE PAYOUT SPLIT" },
    { value: "9 Strategies", label: "AUTOMATED, RUN IN YOUR OWN ACCOUNT" },
    { value: "Online + In Person", label: "LIVE MENTORSHIP" },
  ],

  /* ── step 1, the video ─────────────────────────────────────────────────── */

  step1: {
    pill: "STEP 1",
    title: "Watch: How Our Traders Get Paid Without Putting Up Their Own Capital",
  },

  /** The label on every Apply button except the closer's (data/offer.ts). */
  cta: "Apply for Your Strategy Call",

  /* ── step 2, the application ───────────────────────────────────────────── */

  step2: {
    pill: "STEP 2",
    title: "Complete a Short Application",
    /** No booking calendar: a team member calls the applicant. */
    progress: ["Apply", "We reach out"],
    heading: "QuantFarming · Application",
    intro: "On your call, we'll cover:",
    /** Written from the build spec's summary of the draft. Check against the draft. */
    bullets: [
      "Your starting point",
      "How the Harvest Method works and why it's different",
      "How mentorship runs, in person in Arizona and live online",
      "Whether you're a fit. We only take on traders we believe we can develop",
    ],
    /** Shown in the form column while the form's env id is unset. */
    unsetNotice: "Applications open soon.",
    /** "<consentLead> Terms and Privacy Policy." with both words linked. */
    consentLead: "By entering your information, you consent to your data being saved under our",
  },

  /* ── 01 · the problem ──────────────────────────────────────────────────── */

  problem: {
    number: "01",
    label: "THE PROBLEM",
    heading: "Trading Alone Is the Most Expensive Way to Learn.",
    /** DRAFT: the paragraph under the heading. */
    body: null as string | null,
    /** DRAFT: each card's body. A card with no body is dropped. */
    cards: [
      { title: "Information overload", body: null as string | null },
      { title: "No one checks your work", body: null as string | null },
      { title: "Every lesson costs money", body: null as string | null },
      { title: "Nobody in your corner", body: null as string | null },
    ],
    /** The italic green pull line. The draft's "deposting" is corrected. */
    pull: "The fix isn't another course nor depositing your own money. It's a room full of the 1% who'll tell you the truth and hold you accountable.",
  },

  /* ── 02 · the room ─────────────────────────────────────────────────────── */

  room: {
    number: "02",
    label: "THE ROOM",
    heading: "Learn in the Room.",
    headingEm: "Or Join From Anywhere.",
    /**
     * DRAFT: the paragraph ("Our team meets in person in sunny Arizona to
     * trade, review and teach..."). Put the token {cadence} where the draft
     * had its daily / weekly placeholder: it prints `cadence` when that is
     * set and disappears, with the space before it, while it is null.
     */
    body: null as string | null,
    /** CONFIRM: how often the team meets, e.g. "every week". */
    cadence: null as string | null,
    /** Photos and short clips from /public/room. Empty: the carousel is not rendered. */
    media: ROOM_MEDIA,
    swipeLabel: "SWIPE FOR MORE",
    /** DRAFT: three of the four items. A null item is dropped. */
    items: [
      "In-person group sessions in Arizona",
      null,
      null,
      null,
    ] as (string | null)[],
    close: "Alone, a mistake can take months to spot. In the room, someone points it out the same day.",
  },

  /* ── 03 · the Harvest Method (dark green band) ─────────────────────────── */

  harvest: {
    number: "03",
    label: "THE HARVEST METHOD",
    heading: "The Harvest Method:",
    headingEm: "Three Seasons From Zero to Getting Paid.",
    /** DRAFT: the paragraph under the heading. */
    body: null as string | null,
    /** The three labels under the stalks in the illustration. */
    seasons: ["PLANT", "GROW", "HARVEST"],
    /**
     * The three cards are one set: they render only when ALL three bodies are
     * filled. DRAFT: Plant and Grow.
     */
    cards: [
      { number: "01", title: "Plant", body: null as string | null },
      { number: "02", title: "Grow", body: null as string | null },
      {
        number: "03",
        title: "Harvest",
        /** CONFIRM: who provides the account. "funded" stands until then. */
        body: "Trade your plan on a funded account and earn performance payouts, with no trading capital of your own." as string | null,
      },
    ],
  },

  /* ── 04 · what's included ──────────────────────────────────────────────── */

  included: {
    number: "04",
    label: "WHAT'S INCLUDED",
    heading: "Everything You Need to Learn It Right.",
    /** DRAFT: the line under the heading. */
    body: null as string | null,
    /**
     * A null item is dropped. DRAFT: every item but the last, written WITHOUT
     * the draft's bracketed confirm notes.
     */
    items: [
      /** CONFIRM: the 1:1 coaching line, written with its format once Sawyer confirms it. */
      null,
      "Optional: our 9 automated strategies, running in your own US regulated brokerage account.",
    ] as (string | null)[],
  },

  /* ── 05 · students (hidden until one card is complete) ─────────────────── */

  students: {
    number: "05",
    label: "STUDENTS",
    heading: "Real Students.",
    headingEm: "Real Starting Points.",
    /** CONFIRM: quotes, names, starting points and videos from Sawyer. */
    cards: [
      { quote: null, name: null, started: null, now: null, video: null, poster: null },
      { quote: null, name: null, started: null, now: null, video: null, poster: null },
      { quote: null, name: null, started: null, now: null, video: null, poster: null },
    ] as StudentCard[],
    disclaimer:
      "Individual results vary. These students' experiences are not typical, and most traders lose money.",
  },

  /* ── 06 · meet your mentor ─────────────────────────────────────────────── */

  mentor: {
    number: "06",
    label: "MEET YOUR MENTOR",
    /** A path under /public, e.g. "/sawyer.jpg". No Sawyer photo is in the repo yet. */
    photo: null as string | null,
    photoAlt: "Sawyer Oliphant",
    /** Verbatim from the draft. */
    quote: "My dream was to trade full time and not have a boss, now I teach others do the same.",
    quoteBy: "SAWYER OLIPHANT",
    heading: "I Didn't Get the Hedge Fund Job.",
    headingEm: "God Had a Bigger Plan.",
    /** DRAFT: the six paragraphs, one string each. */
    paragraphs: null as string[] | null,
    /** DRAFT: the bold paragraph that starts "That's why I started QuantFarming". */
    strong: null as string | null,
    name: "Sawyer Oliphant",
    role: "Founder & CEO, QuantFarming",
  },

  /* ── the team (hidden until a member has a name and a photo) ───────────── */

  team: {
    label: "THE TEAM",
    heading: "Meet the QuantFarming Team.",
    /** DRAFT: the line under the heading. */
    body: null as string | null,
    /** CONFIRM: names, photos and one line each from Sawyer. */
    members: [
      { role: "Head Mentor", name: null, photo: null, bio: null },
      { role: "Trading Coach", name: null, photo: null, bio: null },
      { role: "Community Lead", name: null, photo: null, bio: null },
      { role: "Onboarding", name: null, photo: null, bio: null },
    ] as TeamMember[],
  },

  /* ── 07 · is this for you? ─────────────────────────────────────────────── */

  selective: {
    number: "07",
    label: "IS THIS FOR YOU?",
    heading: "We're Selective.",
    headingEm: "Here's Why.",
    /** DRAFT: three bullets each. A card with no bullets is not rendered. */
    yes: { title: "This is for you if", items: [null, null, null] as (string | null)[] },
    no: { title: "This isn't for you if", items: [null, null, null] as (string | null)[] },
  },

  /* ── FAQ ───────────────────────────────────────────────────────────────── */

  faq: {
    heading: "Questions We Get Asked",
    /**
     * An item with no answer is dropped. DRAFT: the three questions that are
     * missing here altogether, with their answers.
     */
    items: [
      /** DRAFT: the answer, without the draft's bracketed confirm note. */
      { q: "Do I need money in an account to start?", a: null },
      /** CONFIRM: hours per week. */
      { q: "How much time does it take?", a: null },
      /** CONFIRM: guarantee and refund terms. Do not invent one. */
      { q: "Is there a guarantee?", a: null },
      {
        q: "What happens on the call?",
        a: "A one-on-one walkthrough of the curriculum and mentorship, an honest read on whether it's a fit, and pricing in writing.",
      },
    ] as FaqItem[],
  },

  /* ── closer (label, heading, body and button come from data/offer.ts) ──── */

  closer: {
    fine: "No pressure, no obligation. Trading involves risk.",
  },

  /* ── footer (also on /confirmed, /terms, /privacy, /disclosures) ───────── */

  footer: {
    publishedBy: "Published by Algo Trades LLC · Arizona",
    links: [
      { label: "Terms", href: "/terms" },
      { label: "Privacy", href: "/privacy" },
      { label: "Full Disclosures", href: "/disclosures" },
    ],
    /**
     * DRAFT: the three paragraphs, exactly as written. While ANY of them is
     * null the footer prints `interim` instead, so the page is never without
     * its risk disclosures.
     */
    disclosures: [
      { label: "Education", body: null as string | null },
      { label: "Testimonials", body: null as string | null },
      { label: "Risk", body: null as string | null },
    ],
    /** The disclosures the previous page shipped with. Printed until the three above are filled. */
    interim: [
      {
        label: "Performance",
        body: "Any results referred to on this site or in its materials are hypothetical back-tested results, not an actual trading record, and were prepared with the benefit of hindsight. No representation is made that any account will or is likely to achieve comparable results. Past performance, whether actual or simulated, does not guarantee future results. Trading is leveraged and carries a substantial risk of loss, and most traders lose money.",
      },
      {
        label: "General",
        body: "QuantFarming is a technology provider only. We provide software and educational material, not personalized financial, investment, legal or tax advice. We do not take custody of client funds, do not exercise discretion over any account, and are not registered with any U.S. regulatory authority. Consult a licensed professional before making any financial decision.",
      },
    ],
    meta: "This site is not part of Facebook or Meta.",
  },
};
