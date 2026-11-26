/**
 * CONFIRMED CONTENT, the one file to edit for /confirmed (also served at
 * /demo/confirmed): where iClosed sends an applicant right after they book
 * their call.
 *
 * Same rule as data/home.ts: a null is pending copy, and whatever depends on
 * it is not rendered. No em dashes, no brackets, no figures from the
 * factsheet. Plain data only: no imports, no env reads.
 */

export type ConfirmedFaq = { q: string; a: string | null };
export type ConfirmedStep = { number: string; title: string; body: string; href: string | null };

export const CONFIRMED = {
  header: {
    label: "STRATEGY CALL",
    heading: "Your call is booked.",
    sub: "Check your email and texts for the calendar invite. A member of the QuantFarming team will call you at that time.",
  },

  /**
   * The three-step strip under the header band. A step with `href` has its
   * heading linked (step 2 goes back to the video on /).
   */
  steps: [
    {
      number: "01",
      title: "Add it to your calendar",
      body: "The invite is in your inbox and texts. Accept it so the time is blocked.",
      href: null,
    },
    {
      number: "02",
      title: "Rewatch the training",
      body: "Ten minutes before the call, so the Harvest Method is fresh.",
      href: "/#step1",
    },
    {
      number: "03",
      title: "Show up ready",
      body: "Quiet room, laptop if you have one, and your questions written down.",
      href: null,
    },
  ] as ConfirmedStep[],

  /** The plain card shown unless NEXT_PUBLIC_ICLOSED_CONFIRMATION_EMBED is "true". */
  invite: {
    heading: "Check your invite",
    body: "The calendar invite has your date, your time and the link to change it. If it hasn't arrived in a few minutes, look in your spam folder.",
  },
  /** The title of iClosed's own call-details widget, when that is shown instead. */
  embedTitle: "Your call details",

  call: {
    heading: "What happens on your call",
    intro: "We'll cover:",
    /** The four bullets are data/home.ts step2.bullets. */
  },

  before: {
    heading: "Before your call",
    phoneOn: "Keep your phone on, and pick up if an Arizona number you don't recognize calls.",
    /** "<watchLead> <link>." The link goes back to the video on /. */
    watchLead: "Skipped ahead in the training?",
    watchLink: "Watch it again",
    watchHref: "/#step1",
    broker: "Have your current broker and platform situation ready, so we can start from where you are.",
    /** The line printed before the number. */
    saveNumberLead: "Save our number:",
    /** CONFIRM: the number the team calls from. Null: the line is not rendered. */
    number: null as string | null,
  },

  /**
   * Rendered only when the FACTSHEET_PUBLIC env is "true". The button goes to
   * app/api/factsheet, which serves the file only under the same flag. No
   * figures from the file, ever.
   */
  factsheet: {
    label: "DUE DILIGENCE",
    heading: "Nine Systematic Strategies",
    body: "The complete four-page factsheet, including the full disclosures and risk disclosure statement. Read it before the call.",
    button: "Download the factsheet (PDF)",
    href: "/api/factsheet",
    fileName: "QuantFarming-Nine-Systematic-Strategies-Factsheet.pdf",
    disclaimer:
      "Hypothetical back-tested performance, not an actual trading record. Past performance, whether actual or simulated, is neither an indication nor a guarantee of future results. Trading is leveraged and carries a substantial risk of loss of capital.",
  },

  faq: {
    heading: "Questions before the call",
    /** An item with no answer is dropped. */
    items: [
      {
        q: "Who will call me?",
        a: "A member of the QuantFarming team, at the time you booked.",
      },
      {
        q: "Is there a cost for the call?",
        a: "No. The call is free and there's no obligation.",
      },
      {
        q: "What if I need to reschedule?",
        a: "Use the link in your confirmation email.",
      },
    ] as ConfirmedFaq[],
  },

  /** The one line above the footer. Null: not rendered. */
  closing: "Looking forward to it. Nobody here learns alone." as string | null,
};
