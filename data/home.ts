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
 * What is still null is marked CONFIRM: Sawyer has to confirm a fact (or
 * supply an asset) before the line can be written. Everything else is Shah's
 * draft, transcribed as written except that em dashes became commas, periods
 * or colons.
 *
 * No em dashes. No performance or return figures: the only dollar amount on
 * the page is the discount (data/offer.ts) and the only percent signs are the
 * payout split tile and "the 1%" in the pull line. The tests enforce both.
 *
 * Plain data only: no imports, no env reads (the tests and
 * scripts/copy-check.mjs import this file directly).
 */

/**
 * A slide in the room carousel (components/cream/RoomCarousel.tsx). `src` and
 * `poster` are paths under /public/room.
 */
export type RoomMedia = {
  type: "image" | "video";
  src: string;
  /** Video only: the still shown before it plays. A clip without one shows a blank tile. */
  poster?: string;
  caption: string;
  alt: string;
  /** Image only: the file's own pixel size. */
  width?: number;
  height?: number;
  /** Optional: where the crop sits on a taller photo, 0 (top) to 100 (bottom). Default 50. */
  focusY?: number;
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
export type TeamMember = { role: string; name: string | null; photo: string | null; bio: string };

/**
 * `lead` is an optional first sentence that is still pending: the answer
 * prints "<lead> <a>" once it is set and just <a> until then.
 */
export type FaqItem = { q: string; a: string | null; lead?: string | null };

const ROOM_MEDIA: RoomMedia[] = [
  {
    type: "image",
    src: "/room/01.jpg",
    alt: "A QuantFarming mentor teaching an in-person session to traders at laptops, charts on a large screen",
    caption: "Inside a live in-person session in Arizona.",
    width: 1038,
    height: 1108,
    /** The desktop frame is 4:3 and the photo is taller: keep the mentor and the screen in it. */
    focusY: 35,
  },
  {
    type: "image",
    src: "/room/02.jpg",
    alt: "The QuantFarming community posing together at an in-person meetup in a dark studio",
    caption: "The community at an in-person meetup in Arizona.",
    width: 1600,
    height: 1166,
    focusY: 45,
  },
  {
    type: "image",
    src: "/room/03.jpg",
    alt: "QuantFarming traders standing together outdoors above the valley in Arizona",
    caption: "A team day out above the valley.",
    width: 1600,
    height: 633,
    focusY: 50,
  },
  {
    type: "image",
    src: "/room/04.jpg",
    alt: "A US30 chart on a phone with the QuantFarming system marking a long setup",
    caption: "The system marking a setup on US30. Not a recommendation.",
    width: 1320,
    height: 1233,
    focusY: 50,
  },
  {
    type: "image",
    src: "/room/05.jpg",
    alt: "Sawyer teaching an evening session in front of a chart, with the Arizona valley at sunset behind the group",
    caption: "An evening session above the valley.",
    width: 1320,
    height: 1230,
    focusY: 55,
  },
  {
    type: "image",
    src: "/room/06.jpg",
    alt: "A mentor leaning over a student's laptop during a live session, a row of traders working beside them",
    caption: "Hands-on help during a live session.",
    width: 1320,
    height: 932,
    focusY: 50,
  },
];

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
    /**
     * Team headshots, 96px face crops under /public/avatars. An empty list
     * falls back to `placeholderAvatars` tinted circles.
     */
    avatars: [
      { src: "/avatars/sawyer.jpg", alt: "Sawyer Oliphant" },
      { src: "/avatars/brayden.jpg", alt: "Brayden Crabtree" },
      { src: "/avatars/lucas.jpg", alt: "Lucas Hisle" },
      { src: "/avatars/nathan.jpg", alt: "Nathan Sabbini" },
      { src: "/avatars/jacob.jpg", alt: "Jacob Edwards" },
    ] as { src: string; alt: string }[],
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
    title: "Complete a Short Application & Book Your Call",
    /** The two progress labels across the top of the card. The first is the active one. */
    progress: ["Fill out the form", "Book your call"],
    heading: "QuantFarming · Application",
    intro: "On your call, we'll cover:",
    bullets: [
      "Where you're starting from and what you want trading to do for you",
      "How the Harvest Method works, and why it's different from what you've tried",
      "How mentorship runs: full-time coaches, 1 on 1 help, and sessions in person in Arizona and live online.",
      "Whether you're a fit. We only take on traders we believe we can develop.",
    ],
    /** Shown in the form column while the provider's env value is unset. */
    unsetNotice: "Applications open soon.",
    /** "<consentLead> Terms and Privacy Policy." with both words linked. */
    consentLead: "By entering your information, you consent to your data being saved under our",
  },

  /* ── 01 · the problem ──────────────────────────────────────────────────── */

  problem: {
    number: "01",
    label: "THE PROBLEM",
    heading: "Trading Alone Is the Most Expensive Way to Learn.",
    body: "Most people learn the hard way. A strategy from YouTube, their own savings on the line, and nobody to tell them what went wrong. It's not a lack of effort. It's a lack of feedback and accountability." as string | null,
    /** A card with no body is dropped. */
    cards: [
      {
        title: "Information overload",
        body: "Hundreds of strategies, zero structure. You never know which one to trust." as string | null,
      },
      {
        title: "No one checks your work",
        body: "You repeat the same mistake for months because nobody is looking at your trades." as string | null,
      },
      {
        title: "Every lesson costs money",
        body: "Learning with real capital means paying for every mistake. Most people quit before it clicks." as string | null,
      },
      {
        title: "Nobody in your corner",
        body: "No one to ask, no one to compare notes with, no one keeping you disciplined." as string | null,
      },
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
     * The token {cadence} sits where the draft had its daily / weekly
     * placeholder: it prints `cadence` when that is set and disappears, with
     * the space before it, while it is null.
     */
    body: "Our team meets in person in sunny Arizona {cadence} to trade, review and teach. Can't make it? Every session runs live online too, so you're never learning alone." as string | null,
    /** CONFIRM: how often the team meets, e.g. "every week". */
    cadence: null as string | null,
    /**
     * Photos and short clips from /public/room. Empty: the media column is
     * not rendered and the copy spans the section. One item: a single tile,
     * no arrows, no swipe label. Item 1 (/room/01.jpg) is the classroom still,
     * standing in until the real clip arrives; CONFIRM: the rest of the assets.
     * Captions, in order, as far as the draft has them (use `captions[i]` for
     * media item i; a null caption means the item is not ready to add):
     */
    media: ROOM_MEDIA,
    captions: [
      "Inside a live in-person session in Arizona.",
      "The community at an in-person meetup in Arizona.",
      "A team day out above the valley.",
      "The system marking a setup on US30. Not a recommendation.",
      "An evening session above the valley.",
      "Hands-on help during a live session.",
    ] as (string | null)[],
    swipeLabel: "SWIPE FOR MORE",
    /** A null item is dropped. */
    items: [
      "In-person group sessions in Arizona",
      "Every session streamed live, with replays",
      "Mentors review your trades and tell you what to fix",
      "A community of traders at every level",
    ] as (string | null)[],
    close: "Alone, a mistake can take months to spot. In the room, someone points it out the same day.",
  },

  /* ── 03 · the Harvest Method (dark green band) ─────────────────────────── */

  harvest: {
    number: "03",
    label: "THE HARVEST METHOD",
    heading: "The Harvest Method:",
    headingEm: "Three Seasons From Zero to Getting Paid.",
    body: "Every trader we build goes through the same three seasons. No signals. No copy-trading. You learn to read the market yourself, then get paid on how well you trade it." as string | null,
    /** The three labels under the stalks in the illustration. */
    seasons: ["PLANT", "GROW", "HARVEST"],
    /** The three cards are one set: they render only when ALL three bodies are filled. */
    cards: [
      {
        number: "01",
        title: "Plant",
        body: "Learn the rules, the reasoning and the risk management behind every trade, taught step by step." as string | null,
      },
      {
        number: "02",
        title: "Grow",
        body: "Build the skill with daily reps on a practice account, with mentors reviewing every trade. Mistakes cost you nothing here." as string | null,
      },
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
    body: "Structure, practice, and people who've done it, from your first chart to your own plan." as string | null,
    /** A null item is dropped. */
    items: [
      "Step-by-step curriculum, from your first chart to a full trade plan",
      "Simulated practice account before your own capital is involved",
      "In-person group sessions in Arizona",
      "Every session live online, plus a full replay library",
      "1:1 coaching with full-time coaches",
      "Trade reviews with mentors",
      "Private community of traders",
      "Optional: our 9 automated strategies, running in your own US regulated brokerage account",
    ] as (string | null)[],
  },

  /* ── 05 · students (hidden until one card is complete) ─────────────────── */

  students: {
    number: "05",
    label: "STUDENTS",
    heading: "Real Students.",
    headingEm: "Real Starting Points.",
    /** CONFIRM: quotes, names, starting points and videos from Sawyer. Card 1 is Jacob (last initial pending). */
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
    /**
     * A path under /public. The image is rendered only when that file exists
     * (checked at build); without it the quote block stands alone.
     */
    photo: "/sawyer.jpg",
    photoAlt: "Sawyer Oliphant, founder and CEO of QuantFarming",
    /** The file's own pixel size. */
    photoWidth: 874,
    photoHeight: 1034,
    /** The draft's "teach others do the same" is corrected to "to do". */
    quote: "My dream was to trade full time and not have a boss, now I teach others to do the same.",
    quoteBy: "SAWYER OLIPHANT",
    heading: "I Didn't Get the Hedge Fund Job.",
    headingEm: "God Had a Bigger Plan.",
    paragraphs: [
      "Six years ago, I was in a college dorm room, dreaming of becoming a trader. I didn't have the answers, so I tried to figure it out on my own.",
      "I worked a bunch of jobs, but I never gave up on trading. My dream was to do it full time, without a boss. I thought I'd make it at a hedge fund in New York. I didn't get the job.",
      "So I trusted God and went all in. Slowly, it started paying off.",
      "But something was missing. I didn't have people to win and grow with. I felt alone.",
    ] as string[] | null,
    /** The bold paragraph. */
    strong: "That's why I started QuantFarming: a community and family of traders, built on faith, using the same systems and framework I still use today. Nobody here learns alone." as string | null,
    name: "Sawyer Oliphant",
    role: "Founder & CEO, QuantFarming",
  },

  /* ── the team (hidden until a member has a name and a photo) ───────────── */

  team: {
    label: "THE TEAM",
    heading: "Meet the QuantFarming Team.",
    body: "The people you'll learn with, in the room in Arizona and live online." as string | null,
    /**
     * Names, roles and photos from the team strip Austin supplied (Nov 28).
     * Sawyer is the mentor block above, so he is not repeated here. A member
     * renders once name and photo are set; an empty bio prints nothing.
     */
    members: [
      { role: "Beginner Trading Coach", name: "Brayden Crabtree", photo: "/team/brayden.jpg", bio: "" },
      { role: "COO", name: "Lucas Hisle", photo: "/team/lucas.jpg", bio: "" },
      { role: "Coach", name: "Nathan Sabbini", photo: "/team/nathan.jpg", bio: "" },
      { role: "Coach", name: "Jacob Edwards", photo: "/team/jacob.jpg", bio: "" },
    ] as TeamMember[],
  },

  /* ── 07 · is this for you? ─────────────────────────────────────────────── */

  selective: {
    number: "07",
    label: "IS THIS FOR YOU?",
    heading: "We're Selective.",
    headingEm: "Here's Why.",
    /** A card with no bullets is not rendered. */
    yes: {
      title: "This is for you if",
      items: [
        "You're starting from zero and want to learn it properly",
        "You've traded before, lost money, and want a real process",
        "You'll put in the reps. We teach, you practice.",
      ] as (string | null)[],
    },
    no: {
      title: "This isn't for you if",
      items: [
        "You want someone to trade for you",
        "You're looking for a get-rich-quick shortcut",
        "You're not willing to practice before going live",
      ] as (string | null)[],
    },
  },

  /* ── FAQ ───────────────────────────────────────────────────────────────── */

  faq: {
    heading: "Questions We Get Asked",
    /** An item with no answer is dropped. */
    items: [
      {
        q: "Do I need trading experience?",
        a: "No. We start from the ground up. Experienced traders who want structure are welcome too.",
      },
      {
        q: "I'm not in Arizona. Can I still join?",
        a: "Yes. Every session runs live online, with replays. The in-person room is a bonus, not a requirement.",
      },
      {
        q: "How much time does it take?",
        /** CONFIRM: the hours-per-week sentence. The answer prints without it until then. */
        lead: null,
        a: "Sessions are recorded, so you can learn around your schedule.",
      },
      {
        q: "Do I need money in an account to start?",
        a: "No. You practice on a simulated account first. When to go live, and with how much, is always your decision.",
      },
      {
        q: "Is this a signals group?",
        a: "No. We teach you to read the market and make your own decisions. No copying trades.",
      },
      {
        q: "What happens on the call?",
        a: "A one-on-one walkthrough of the curriculum and mentorship, an honest read on whether it's a fit, and pricing in writing.",
      },
      /** CONFIRM: guarantee and refund terms. Do not invent one. Hidden until then. */
      { q: "Is there a guarantee?", a: null },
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
    disclosures: [
      {
        label: "Education",
        body: "QuantFarming provides trading education and software. Nothing on this page is personalized financial, investment, legal or tax advice. We do not take custody of client funds or exercise discretion over any account, and are not registered with any U.S. regulatory authority.",
      },
      {
        label: "Testimonials",
        body: "Testimonials reflect individual experiences and are not typical. Results vary with effort, experience and market conditions.",
      },
      {
        label: "Risk",
        body: "Trading is leveraged and carries a substantial risk of loss, and most traders lose money. Any performance referred to in QuantFarming materials is hypothetical and back-tested, not an actual trading record. Past performance, actual or simulated, does not guarantee future results.",
      },
    ],
    meta: "This site is not part of Facebook or Meta.",
  },
};
