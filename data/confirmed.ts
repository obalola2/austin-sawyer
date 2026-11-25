/**
 * CONFIRMED CONTENT, the one file to edit for /confirmed (also served at
 * /demo/confirmed): where a QUALIFIED applicant lands after the ending
 * button on the application form.
 *
 * Same rule as data/home.ts: a null is pending copy, and whatever depends on
 * it is not rendered. No em dashes, no brackets, no figures from the
 * factsheet. Plain data only: no imports, no env reads.
 */

export type ConfirmedFaq = { q: string; a: string | null };

export const CONFIRMED = {
  header: {
    label: "APPLICATION RECEIVED",
    heading: "You're in the review queue.",
    sub: "A member of the QuantFarming team will reach out within one business day to set up your strategy call.",
  },

  next: {
    heading: "What happens next",
    steps: [
      { title: "We review your application", body: null as string | null },
      { title: "A team member texts or calls you to find a time", body: null as string | null },
      /** The four "we'll cover" bullets from data/home.ts step2 are printed under this one. */
      { title: "Your strategy call", body: "On your call, we'll cover:" as string | null },
    ],
  },

  before: {
    heading: "Before your call",
    phoneOn: "Keep your phone on. The call or text may come from a number you don't recognize.",
    /** The line printed before the number, e.g. "Save our number:". */
    saveNumberLead: "Save our number:",
    /** CONFIRM: the number the team calls and texts from. Null: the line is not rendered. */
    number: null as string | null,
    /** "<watchLead> <link>." The link goes back to the video on /. */
    watchLead: "Skipped ahead in the training?",
    watchLink: "Watch it again",
    watchHref: "/#step1",
  },

  /** Rendered only when the FACTSHEET_PUBLIC env is "true". No figures from the file, ever. */
  factsheet: {
    label: "DUE DILIGENCE",
    heading: "Nine Systematic Strategies",
    body: "The complete four-page factsheet, including the full disclosures and risk disclosure statement. Read it before the call.",
    button: "Download the factsheet (PDF)",
    /** The file in /public, served whole and unaltered. */
    href: "/factsheet.pdf",
    fileName: "QuantFarming-Nine-Systematic-Strategies-Factsheet.pdf",
    disclaimer:
      "Hypothetical back-tested performance, not an actual trading record. Past performance, whether actual or simulated, is neither an indication nor a guarantee of future results. Trading is leveraged and carries a substantial risk of loss of capital.",
  },

  faq: {
    heading: "Questions before the call",
    /** An item with no answer is dropped. */
    items: [
      {
        q: "Who will contact me?",
        a: "A member of the QuantFarming team, by text or phone call, within one business day.",
      },
      /** CONFIRM: whether the call is free. Not stated anywhere in the approved copy. */
      { q: "Is there a cost for the call?", a: null },
      {
        q: "What if I'm not in Arizona?",
        a: "You can join every session live online, from anywhere. The in-person sessions in Arizona are there if you want them.",
      },
    ] as ConfirmedFaq[],
  },
};
