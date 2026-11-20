/**
 * WEBINAR CONTENT, the one file to edit for /webinar and /webinar/thank-you.
 *
 * Everything on those two pages that is copy, a date or a number comes from
 * here. Unknowns are marked in [BRACKETS]; search this file for "[" before
 * launch and replace every one. Sentence case, no em dashes.
 *
 * The weekday, the dates on the page, the countdown and both "Add to
 * calendar" links are all derived from `startsAt`, so they cannot disagree.
 * Plain data only: no imports, no env reads (tests import this file directly).
 */

/** [DEADLINE] when the Black Friday offer closes, e.g. "Friday, Nov 27 at midnight ET". */
const OFFER_DEADLINE = "[DEADLINE]";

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

  eyebrow: "Free live training",
  /** The h1 is `headline` followed by `headlineAccent` in blue. */
  headline: "See the system that trades the markets for you,",
  headlineAccent: "live.",
  sub: "A free live session with Sawyer on the rules-based algorithm QuantFarming traders run, plus a Black Friday offer you can only get by showing up.",
  /** Label on every registration button. */
  ctaLabel: "Save my seat",

  /* ── gold stat strip (exactly 3) ───────────────────────────────────────── */

  stats: [
    { value: "[9-fig]", label: "Capital under the systems" }, // [CONFIRM] number
    { value: "[XXX]", label: "Traders in the community" }, // [CONFIRM] number
    { value: "24/7", label: "Automated execution" },
  ],

  /* ── what you'll learn (exactly 4) ─────────────────────────────────────── */

  learn: {
    label: "What you’ll learn",
    heading: "The exact playbook, broken down in one session.",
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

  /* ── your host ─────────────────────────────────────────────────────────── */

  host: {
    label: "Your host",
    name: "Sawyer Oliphant",
    role: "Founder, QuantFarming · Scottsdale, AZ",
    /** [HOST BIO] two or three sentences in Sawyer's words. */
    bio: "[HOST BIO] Short bio in Sawyer’s words: how he started, the shift to algorithmic trading, what QuantFarming is today, the in-person community in Arizona. Two or three sentences max.",
    /**
     * [HEADSHOT] path under /public, e.g. "/sawyer.jpg" for public/sawyer.jpg
     * (square crop). Empty → a labelled placeholder tile is shown instead.
     */
    photo: "",
    photoAlt: "Sawyer Oliphant",
  },

  /* ── members proof (exactly 3) ─────────────────────────────────────────── */

  proof: {
    label: "Members",
    heading: "What people say after they join.",
    // [TESTIMONIAL] real quotes, with permission. `note` is the small line
    // under the name.
    testimonials: [
      { quote: "[TESTIMONIAL] Real quote, real permission.", name: "Jacob", note: "Member" },
      { quote: "[TESTIMONIAL]", name: "Paul", note: "Funded account" },
      { quote: "[TESTIMONIAL]", name: "Alek", note: "Member" },
    ],
  },

  /* ── Black Friday offer ────────────────────────────────────────────────── */

  offer: {
    tag: "Black Friday · attendees only",
    /** Printed big and gold as "<amount> OFF". */
    amount: "$1,000",
    heading: "$1,000 off the QuantFarming program, live on the call.",
    deadline: OFFER_DEADLINE,
    /** [CONFIRM] the terms line. */
    terms: `The offer is only opened during the session and closes ${OFFER_DEADLINE}. Register, show up, and it’s yours.`,
  },

  /* ── final CTA ─────────────────────────────────────────────────────────── */

  final: {
    /** Printed as "<headingLead> <weekday>." with the weekday from startsAt. */
    headingLead: "Save your seat for",
    sub: "Free, online, about an hour. Replay goes only to people who registered.",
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
