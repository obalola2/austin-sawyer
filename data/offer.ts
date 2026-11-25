/**
 * THE OFFER CLOCK, the one file to edit for the Black Friday deadline.
 *
 * Every Black Friday line on / is DERIVED from `endsAt` here: nothing on the
 * page hardcodes the date. After `endsAt` every one of them swaps to the
 * evergreen variant below. The state is evaluated on the SERVER
 * (app/page.tsx, a one-minute cache), so crawlers get the right copy too.
 *
 * `endsAt` carries its own UTC offset. Arizona does not observe daylight
 * saving time, so -07:00 is correct all year.
 *
 * Plain data and pure functions only: no imports, no env reads (the tests and
 * scripts/copy-check.mjs import this file directly). No em dashes.
 */

export const OFFER = {
  name: "Black Friday",
  /** Whole US dollars off enrollment. A price, never a return. */
  discount: 1000,
  endsAt: "2026-11-30T23:59:00-07:00",
  /** Used only to print the deadline in the timezone it was set in. */
  timeZone: "America/Phoenix",
  timeZoneLabel: "Arizona time",
  /** Optional extra sentence after the closer's deadline line. Unset: Sawyer has not confirmed a bonus. */
  bonus: null as string | null,
  /** Shown once the deadline has passed. */
  evergreen: {
    label: "PRIVATE STRATEGY CALL",
    heading: "Stop learning alone.",
    headingEm: "Start with the team.",
    line: "Every application is reviewed.",
    button: "Apply for Your Strategy Call",
  },
};

export type OfferState = {
  /** True until `endsAt`. */
  active: boolean;
  /** The line under every CTA. */
  line: string;
  /** The line under the FAQ CTA: the offer line plus the risk line. */
  faqLine: string;
  closer: {
    label: string;
    heading: string;
    headingEm: string;
    /** The paragraph under the heading. */
    body: string;
    button: string;
  };
};

const ORDINAL_RULES = new Intl.PluralRules("en-US", { type: "ordinal" });
const ORDINAL_SUFFIX: Record<string, string> = { one: "st", two: "nd", few: "rd", other: "th" };

function parts(date: Date, timeZone: string): Record<string, string> {
  const out: Record<string, string> = {};
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  for (const p of fmt.formatToParts(date)) out[p.type] = p.value;
  return out;
}

/** "Nov. 30th". May is the one month whose short form is the whole name. */
export function offerEndDate(offer = OFFER): string {
  const p = parts(new Date(offer.endsAt), offer.timeZone);
  const day = Number(p.day);
  const month = p.month === "May" ? p.month : `${p.month}.`;
  return `${month} ${day}${ORDINAL_SUFFIX[ORDINAL_RULES.select(day)] ?? "th"}`;
}

/** "11:59 PM". */
export function offerEndTime(offer = OFFER): string {
  const p = parts(new Date(offer.endsAt), offer.timeZone);
  return `${p.hour}:${p.minute} ${p.dayPeriod}`;
}

/** "$1,000". */
export function offerDiscount(offer = OFFER): string {
  return `$${offer.discount.toLocaleString("en-US")}`;
}

/** Every offer-dependent string on /, for the moment `now`. */
export function offerState(now: Date, offer = OFFER): OfferState {
  const active = now.getTime() < new Date(offer.endsAt).getTime();
  const risk = "Trading involves risk.";

  if (!active) {
    const e = offer.evergreen;
    return {
      active,
      line: e.line,
      faqLine: `${e.line} ${risk}`,
      closer: { label: e.label, heading: e.heading, headingEm: e.headingEm, body: e.line, button: e.button },
    };
  }

  const date = offerEndDate(offer);
  const amount = offerDiscount(offer);
  const line = `${offer.name} pricing ends ${date}.`;
  const deadline = `Apply by ${date}, ${offerEndTime(offer)} ${offer.timeZoneLabel} to lock in ${amount} off enrollment.`;
  return {
    active,
    line,
    faqLine: `${line} ${risk}`,
    closer: {
      label: `${offer.name.toUpperCase()} · PRIVATE STRATEGY CALL`,
      heading: "Stop Learning Alone.",
      headingEm: `Start With the Team, for ${amount} Less.`,
      body: offer.bonus ? `${deadline} ${offer.bonus}` : deadline,
      button: `Apply Before ${offer.name} Pricing Ends`,
    },
  };
}
