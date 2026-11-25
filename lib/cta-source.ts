// Which CTA on / the visitor last clicked. Every CTA there only scrolls to the
// Step 2 form, so the click is the one signal of what moved them.
//
// cta_click carries the clicked source directly. The Typeform hidden field
// `cta_source` is frozen into the iframe URL when the form mounts, so it holds
// the last CTA clicked BEFORE the mount, or "direct" when there was none (the
// form sits right under the video and usually mounts first). The browser Lead
// reads the value at submit time, so it can name a later click.
//
// Module scope on purpose: one value per page load, shared by every CTA.

import type { HomeCtaSource } from "@/config/tracking";

let last: HomeCtaSource | null = null;

export function rememberCta(source: HomeCtaSource): void {
  last = source;
}

export function lastCta(): HomeCtaSource | null {
  return last;
}
