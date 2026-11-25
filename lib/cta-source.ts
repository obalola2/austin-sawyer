// Which CTA on / moved the visitor to the application. Every CTA there only
// scrolls to the Step 2 form, so the click is the one signal of it.
//
// cta_click carries the clicked source every time. The `cta_source`
// application param carries the FIRST CTA clicked, or "direct" when there was
// none. Both embeds freeze their params into an iframe URL when they mount,
// and the form sits right under the video, so it has usually mounted before
// any click: the iClosed widget therefore listens here and remounts itself
// with the new value if nobody has touched it yet
// (components/cream/IClosedApplication.tsx).
//
// Module scope on purpose: one value per page load, shared by every CTA.

import type { HomeCtaSource } from "@/config/tracking";

let first: HomeCtaSource | null = null;
const listeners = new Set<(source: HomeCtaSource) => void>();

/** Records a CTA click. Only the first one sticks, and only it notifies. */
export function rememberCta(source: HomeCtaSource): void {
  if (first) return;
  first = source;
  for (const fn of listeners) fn(source);
}

export function firstCta(): HomeCtaSource | null {
  return first;
}

/** Called once, when the first CTA is clicked. Returns the unsubscribe. */
export function onFirstCta(fn: (source: HomeCtaSource) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
