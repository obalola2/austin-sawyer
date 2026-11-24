/**
 * DEMO CONTENT, the one file to edit for /demo and /demo/thank-you.
 *
 * Every piece of copy, every logo slot and every optional block on those two
 * pages comes from here. Unknowns are marked in [BRACKETS]; search this file
 * for "[" before launch and replace every one. No em dashes. No dollar sign
 * and no percent sign anywhere in this file: the tests fail on either.
 *
 * Four blocks are conditional and ship OFF until their data is set:
 *   press.logos        → the "As Featured In:" strip
 *   ownership.logos    → the broker / platform logo grid
 *   guarantee          → the dark green guarantee block (do NOT invent one)
 *   booking.calendarUrl → the calendar embed on /demo/thank-you
 *
 * Plain data only: no imports, no env reads (tests import this file directly).
 */

/** A logo slot. `src` is a path under /public (e.g. "/demo/press/name.svg"). */
export type DemoLogo = { name: string; src: string; width: number; height: number };

export type DemoGuarantee = {
  /** The big figure on the left, e.g. "30". */
  number: string;
  /** Caps line under the figure, e.g. "DAY GUARANTEE". */
  unit: string;
  /** Caps label above the heading. */
  label: string;
  heading: string;
  /** The italic part of the heading. */
  headingEm: string;
  body: string;
  /** Printed after a bold "Please note:". */
  note: string;
};

const PRESS_LOGOS: DemoLogo[] = [];
const BROKER_LOGOS: DemoLogo[] = [];
/** Unset on purpose. Set ONLY to a guarantee the business actually offers. */
const GUARANTEE = null as DemoGuarantee | null;
/** Avatar image paths for the social proof row. Empty → neutral placeholders. */
const AVATARS: string[] = [];

export const DEMO = {
  /* ── A. press strip (renders only when logos are set) ──────────────────── */

  press: {
    label: "As Featured In:",
    logos: PRESS_LOGOS,
  },

  /* ── B. social proof row ───────────────────────────────────────────────── */

  social: {
    /** [XXX] the real community size. Do not invent a number. */
    count: "[XXX]+ Traders",
    sub: "In the community",
    avatars: AVATARS,
    /** How many neutral circles to draw while `avatars` is empty. */
    placeholderAvatars: 5,
  },

  /* ── C. hero ───────────────────────────────────────────────────────────── */

  hero: {
    lead: "What If You Could Run Nine Fully Automated Trading Strategies Across Four Markets...",
    /** The italic green second half. */
    em: "Without Picking Trades, Watching Charts, or Predicting the Market?",
  },

  /* ── D. stat tiles (no performance figures, ever) ──────────────────────── */

  stats: [
    { value: "9", label: "FULLY AUTOMATED STRATEGIES" },
    { value: "4", label: "MARKETS TRADED" },
    { value: "Your Name", label: "CAPITAL STAYS IN YOUR OWN ACCOUNT" },
  ],

  /* ── E. step 1, the video ──────────────────────────────────────────────── */

  step1: { pill: "STEP 1", title: "Watch the Video Below" },

  /* ── F. step 2, the application card ───────────────────────────────────── */

  step2: {
    pill: "STEP 2",
    title: "Complete a Short Application & Book Your Call",
    /** The two progress labels across the top of the card. */
    progress: ["Fill out the form", "Book your call"],
    heading: "QuantFarming · Application",
    intro: "On the call we will cover:",
    /** Placeholders: confirm each one before launch. */
    bullets: [
      "How the nine strategies trade four markets",
      "What runs in your own brokerage account",
      "Which account tier fits you",
      "Ask us anything, no question is off limits",
    ],
    /** Shown in the form column while NEXT_PUBLIC_TYPEFORM_ID_DEMO is unset. */
    unsetNotice: "Applications open soon.",
    /** "<consentLead> Terms and Privacy Policy." with both words linked. */
    consentLead: "By entering your information, you consent to your data being saved under our",
  },

  /* ── G. section 01 ─────────────────────────────────────────────────────── */

  ownership: {
    number: "01",
    label: "ACCOUNT OWNERSHIP & CONTROL",
    heading: "Your Capital Stays in Your Name.",
    headingEm: "In Your Own Brokerage Account.",
    body: "The technology connects to your broker to execute trades only. Your funds remain in your own account, never pooled, never in our custody, and never withdrawable by us.",
    /** Supported broker / platform logos. Renders only when set. */
    logos: BROKER_LOGOS,
    note: "You choose the broker. Logos are trademarks of their owners and do not imply endorsement.",
  },

  /* ── H. section 02 ─────────────────────────────────────────────────────── */

  included: {
    number: "02",
    label: "WHAT'S INCLUDED",
    heading: "Systematic Execution, Handled for You.",
    headingEm: "Your Account Stays Yours.",
    body: "We handle the technical setup so decisions follow a disciplined, rules-based process, reducing reliance on emotional decision-making.",
    /** Fills the two columns row by row. [X] and [confirm] are unconfirmed. */
    items: [
      "Nine fully automated, rules-based strategies",
      "Setup within [X] hours",
      "Real-time performance dashboard [confirm]",
      "Full withdrawal flexibility, your capital is never locked",
      "Dedicated coach [confirm]",
      "Defined risk limits per strategy",
      "Weekly community sessions",
      "Runs inside your own brokerage account",
    ],
  },

  /* ── I. guarantee block (renders only when set) ────────────────────────── */

  guarantee: GUARANTEE,

  /* ── J. CTA band ───────────────────────────────────────────────────────── */

  cta: {
    label: "PRIVATE WALKTHROUGH",
    heading: "See the System",
    headingEm: "for Yourself.",
    body: "Complete a short application and choose a time for a one-on-one walkthrough of the strategies, the process, and how it runs inside your own brokerage account.",
    button: "Apply for a Private Walkthrough",
    fine: "No pressure to move your money. Trading involves risk.",
    /** Label on the mobile sticky bar. Same destination as the band button. */
    sticky: "Apply for a Private Walkthrough",
  },

  /* ── K. footer ─────────────────────────────────────────────────────────── */

  footer: {
    publishedBy: "Published by Algo Trades LLC",
    links: [
      { label: "Terms", href: "/terms" },
      { label: "Privacy", href: "/privacy" },
      { label: "Full Disclosures", href: "/disclosures" },
    ],
    performance:
      "Any results referred to on this site or in its materials are hypothetical back-tested results, not an actual trading record, and were prepared with the benefit of hindsight. No representation is made that any account will or is likely to achieve comparable results. Past performance, whether actual or simulated, does not guarantee future results. Trading is leveraged and carries a substantial risk of loss, and most traders lose money.",
    general:
      "QuantFarming is a technology provider only. We provide software and educational material, not personalized financial, investment, legal or tax advice. We do not take custody of client funds, do not exercise discretion over any account, and are not registered with any U.S. regulatory authority. Consult a licensed professional before making any financial decision.",
    meta: "This site is not part of Facebook or Meta.",
  },

  /* ── booking, read by /demo/thank-you ──────────────────────────────────── */

  booking: {
    /**
     * The booking calendar's embeddable URL (e.g. an iClosed or Calendly
     * link). Empty → /demo/thank-you says the team will call instead.
     */
    calendarUrl: "",
  },

  /* ── /demo/thank-you ───────────────────────────────────────────────────── */

  thankYou: {
    heading: "Application received.",
    /** Next step when `booking.calendarUrl` is set. */
    withCalendar: "One step left: choose a time below for your private walkthrough.",
    /** Next step when it is not. */
    withoutCalendar:
      "Our team reviews every application and will call you to schedule your private walkthrough. Keep an eye on your phone and your inbox. The call may come from a number you don't recognize.",
    calendarTitle: "Choose a time for your walkthrough",
    factsheet: {
      label: "FACTSHEET",
      heading: "Nine Systematic Strategies",
      body: "The complete four-page factsheet, including the full disclosures and risk disclosure statement. Read it before the call.",
      button: "Download the factsheet (PDF)",
      /** The file in /public, served whole and unaltered. */
      href: "/factsheet.pdf",
      fileName: "QuantFarming-Nine-Systematic-Strategies-Factsheet.pdf",
      disclaimer:
        "Hypothetical back-tested performance, not an actual trading record. Past performance, whether actual or simulated, is neither an indication nor a guarantee of future results. Trading is leveraged and carries a substantial risk of loss of capital.",
    },
  },
};
