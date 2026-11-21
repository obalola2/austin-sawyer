/**
 * WEBINAR CONTENT, the one file to edit for /webinar and /webinar/thank-you.
 *
 * Everything on those two pages that is copy, a date or a number comes from
 * here. Unknowns are marked in [BRACKETS]; search this file for "[" before
 * launch and replace every one. Sentence case, no em dashes.
 *
 * The weekday, the dates on the page, the countdown, the sticky bar and both
 * "Add to calendar" links are all derived from `startsAt`, so they cannot
 * disagree.
 * Plain data only: no imports, no env reads (tests import this file directly).
 */

/** [DEADLINE] when the Black Friday offer closes, e.g. "Friday, Nov 27 at midnight ET". */
const OFFER_DEADLINE = "[DEADLINE]";

/**
 * One disclaimer text, printed in two places: as its own block after the
 * "Read both sides" section, and under the results image when that section
 * is on.
 */
const DISCLAIMER =
  "Results shown are from individual accounts and are not typical. Trading involves substantial risk of loss, and most traders lose money. Past performance does not guarantee future results. This session is educational content only and is not financial advice.";

export const WEBINAR = {
  /* ── when and where ────────────────────────────────────────────────────── */

  /**
   * Start, ISO 8601 WITH the UTC offset (-05:00 is Eastern in late November).
   * [TIME] 19:00 is the preview's placeholder. Set the real time here.
   */
  startsAt: "2026-11-24T19:00:00-05:00",
  /**
   * false → the page prints "[TIME] ET" wherever the time appears.
   * true  → the time is formatted from `startsAt` (e.g. "7:00 PM ET").
   * Flip to true once `startsAt` holds the confirmed time. The countdown and
   * the calendar links use `startsAt` either way.
   */
  timeConfirmed: false,
  /** IANA zone the date and time are displayed in, and its short label. */
  timeZone: "America/New_York",
  timeZoneLabel: "ET",
  /** Length of the session. Only used for the calendar event's end time. */
  durationMinutes: 60,
  /** Platform label, printed after the date line ("… · Online, free"). */
  platform: "Online",

  /* ── hero ──────────────────────────────────────────────────────────────── */

  /**
   * The thin line above the hero. The page appends ", <Tue Nov 24>" from
   * startsAt, so it reads "Black Friday · Free live training, Tue Nov 24".
   */
  eyebrow: "Black Friday · Free live training",
  /** [SYSTEM NAME] the name of the method, for Sawyer to fill. Printed in the h1. */
  systemName: "[SYSTEM NAME]",
  /**
   * The h1 reads: "<headlineLead> <systemName> <headlineAccent><headlineRest>",
   * with `headlineAccent` in blue.
   */
  headlineLead: "See the",
  headlineAccent: "live",
  headlineRest: ": the rules-based system QuantFarming traders run without watching charts all day.",
  sub: "A free live session with Sawyer on the rules-based algorithm QuantFarming traders run, plus a Black Friday offer you can only get by showing up.",
  /** Label on every registration button. */
  ctaLabel: "Save my seat",
  /** Small line under every registration button on the page (not the nav pill). */
  ctaMicrocopy: "Free to attend · Live only",
  /** Printed inside the footer disclaimer (the proof bar carries its own line). */
  riskLine: "Most traders lose money.",

  /* ── proof bar, directly under the hero ────────────────────────────────── */

  proofBar: {
    label: "Proof",
    /**
     * [PROOF LINE] one credibility line that can be backed up, e.g. what the
     * statement in the results section shows. Do not invent a figure.
     */
    line: "[PROOF LINE]",
    disclaimer: "Results are not typical. Most traders lose money.",
  },

  /* ── results section (the statement slot) ──────────────────────────────── */

  /**
   * HIDDEN until `image.src` is set: with no real image the whole section is
   * left off the page. To turn it on, add ONE real results image under
   * /public (e.g. public/proof/statement.png → "/proof/statement.png"), then
   * replace the heading and the explanation below.
   */
  results: {
    label: "The record",
    /** [RESULTS HEADING] what the image is, in one line. */
    heading: "[RESULTS HEADING]",
    /** [RESULTS SCREENSHOT] the image and a description of what it shows. */
    image: { src: "", alt: "" },
    /** [RESULTS EXPLANATION] exactly two sentences. */
    explanation:
      "[RESULTS EXPLANATION] Sentence one: what this image is and the period it covers. Sentence two: how those results were produced.",
    disclaimer: DISCLAIMER,
  },

  /* ── your host ─────────────────────────────────────────────────────────── */

  host: {
    label: "Hosted by Sawyer",
    name: "Sawyer Oliphant",
    role: "Founder, QuantFarming · Scottsdale, AZ",
    /** [PULL QUOTE] printed large. Sawyer's own words, two or three sentences. */
    quote: "[PULL QUOTE] Sawyer’s own words on why he trades by rules and what he will show on the night.",
    /** [HOST BIO] two lines, no more. */
    bio: "[HOST BIO] Line one: how he started and the shift to algorithmic trading. Line two: what QuantFarming is today.",
    /**
     * [HEADSHOT] path under /public, e.g. "/sawyer.jpg" for public/sawyer.jpg
     * (square crop). Empty → a labelled placeholder tile is shown instead.
     */
    photo: "",
    photoAlt: "Sawyer Oliphant",
  },

  /* ── "Our results, out in the open" ────────────────────────────────────── */

  track: {
    heading: "Our results, out in the open.",
    /** [CONFIRM] one sentence under the heading. */
    intro: "The numbers behind the system, as they stand today.",
    /** Exactly 4 tiles. [CONFIRM] every bracketed value before launch. */
    stats: [
      { value: "[9-fig]", label: "Capital under the systems" },
      { value: "[XXX]", label: "Traders in the community" },
      { value: "[X]", label: "Years the system has run" },
      { value: "24/7", label: "Automated execution" },
    ],
    /**
     * Optional "top results" list, exactly 3 rows. HIDDEN while the rows are
     * empty; it renders once all three have a `label` and a `result`.
     *   label:  what it was, e.g. the account or the setup
     *   who:    whose result it is
     *   date:   when, e.g. "Oct 2026"
     *   result: the outcome as logged. Real entries only, no dollar returns.
     */
    top: {
      heading: "Top results in the log",
      rows: [
        { label: "", who: "", date: "", result: "" },
        { label: "", who: "", date: "", result: "" },
        { label: "", who: "", date: "", result: "" },
      ],
    },
  },

  /* ── who it is for (two columns, 4 bullets each), then a CTA ───────────── */

  fit: {
    heading: "Read both sides before you decide.",
    yes: {
      title: "Take a seat if",
      bullets: [
        "You’re tired of inconsistent results.",
        "You want rules instead of guesses.",
        "You’ve been burned by courses that teach theory.",
        "You’re willing to follow a system.",
      ],
    },
    no: {
      title: "Skip this one if",
      bullets: [
        "You want fast money.",
        "You want someone to trade for you with no involvement.",
        "You won’t do the setup.",
        "You’re not ready to review your own losing trades honestly.",
      ],
    },
  },

  /* ── disclaimer block, after the "Read both sides" CTA ─────────────────── */

  disclaimer: DISCLAIMER,

  /* ── what to expect inside the livestream (exactly 4 modules) ──────────── */

  learn: {
    label: "The session",
    heading: "What to expect inside the livestream.",
    // Placeholder copy from the preview. Confirm or rewrite each card.
    cards: [
      {
        title: "How the algorithm decides",
        body: "The rules behind every entry and exit, and why removing emotion is the whole edge.",
      },
      {
        title: "Automated vs funded accounts",
        body: "Which path fits you, and what each one actually requires.",
      },
      {
        title: "A live walkthrough",
        body: "Sawyer runs the system on screen. No slides, no theory.",
      },
      {
        title: "The Black Friday offer",
        body: "Revealed on the call, only for people in the room.",
      },
    ],
  },

  /* ── members proof (exactly 3) ─────────────────────────────────────────── */

  proof: {
    label: "Members",
    heading: "Members who’ve been in the room.",
    // [TESTIMONIAL] real quotes, with permission. `note` is the small line
    // under the name.
    testimonials: [
      { quote: "[TESTIMONIAL] Real quote, real permission.", name: "Jacob", note: "Member" },
      { quote: "[TESTIMONIAL]", name: "Paul", note: "Funded account" },
      { quote: "[TESTIMONIAL]", name: "Alek", note: "Member" },
    ],
    /**
     * [SCREENSHOT] exactly 3 real member screenshots (Discord), with
     * permission. `src` is a path under /public, e.g. "/proof/win-1.png" for
     * public/proof/win-1.png; `alt` describes what the screenshot says.
     * Empty `src` → a labelled placeholder slot is shown instead.
     */
    screenshots: [
      { src: "", alt: "" },
      { src: "", alt: "" },
      { src: "", alt: "" },
    ],
    disclaimer: "Testimonials are from members. Results vary. Nothing here is a promise of profit.",
  },

  /* ── Black Friday offer, after the members section ─────────────────────── */

  /**
   * The ONLY place a dollar figure may appear on the page, and only as the
   * price/discount. No returns, gains or profits here or anywhere else.
   */
  offer: {
    tag: "Black Friday · attendees only",
    /** Printed big and gold as "<amount> OFF". */
    amount: "$1,000",
    heading: "$1,000 off the QuantFarming program, live on the call.",
    deadline: OFFER_DEADLINE,
    /** [CONFIRM] the terms line. */
    terms: `The offer is only opened during the session and closes ${OFFER_DEADLINE}. Register, show up, and it’s yours.`,
  },

  /* ── final CTA (urgency close) ─────────────────────────────────────────── */

  final: {
    /**
     * The heading is "<weekday>, <Mon D> at <time>, <headingTail>", with the
     * date and time taken from startsAt (e.g. "Tuesday, Nov 24 at [TIME] ET,
     * and then it’s gone").
     */
    headingTail: "and then it’s gone",
    sub: "The session streams once. The replay is not guaranteed. Register or miss it.",
    /** Small line under the button's microcopy. */
    note: "Join link sent by email and text.",
  },

  /* ── /webinar/thank-you ────────────────────────────────────────────────── */

  thankYou: {
    heading: "You’re registered.",
    reminder: "Check your phone and inbox for the reminder.",
    whileYouWait: {
      label: "While you wait",
      heading: "See how the community works.",
    },
  },

  /* ── calendar event (Google link + .ics download) ──────────────────────── */

  calendar: {
    title: "QuantFarming live training with Sawyer",
    description: "Free live training with Sawyer. Check your phone and inbox for the reminder.",
    /** Download name of the .ics file. */
    fileName: "quantfarming-live-training.ics",
  },
};

export type Webinar = typeof WEBINAR;
