/**
 * THANK-YOU CONTENT, the one file to edit for /thank-you: where iClosed sends
 * an applicant who completed the form but did not book a call (its
 * disqualified redirect).
 *
 * Same rule as data/home.ts: a null is pending copy, and whatever depends on
 * it is not rendered. No em dashes, no brackets, no figures. Plain data only:
 * no imports, no env reads.
 */

export const THANKYOU = {
  header: {
    label: "APPLICATION",
    heading: "Thank you. Our team will reach out.",
    sub: "Every application is reviewed by a member of the QuantFarming team. If it's a fit, you'll hear from us by text or call within one business day." as string | null,
  },

  /** The one card. A null line is dropped; with both null the card is not rendered. */
  wait: {
    heading: "While you wait",
    phoneOn: "Keep your phone on, and pick up if an Arizona number you don't recognize calls." as string | null,
    /** "<watchLead> <link>." The link goes back to the video on /. Null lead: the line is dropped. */
    watchLead: "Skipped ahead in the training?" as string | null,
    watchLink: "Watch it again",
    watchHref: "/#step1",
  },
};
