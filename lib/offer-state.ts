// The offer state for the current moment, evaluated on the SERVER.
//
// / is prerendered, so reading the clock in the page would freeze the Black
// Friday copy at build time. This cached function is the page's one
// time-dependent input: the "minutes" profile regenerates it (and with it the
// page) at most one minute after it goes stale, so the HTML that Google, Meta
// and visitors receive flips to the evergreen copy within about a minute of
// data/offer.ts `endsAt`, with no deploy and no client-side swap.

import { cacheLife } from "next/cache";
import { offerState, type OfferState } from "@/data/offer";

export async function currentOffer(): Promise<OfferState> {
  "use cache";
  cacheLife("minutes");
  return offerState(new Date());
}
