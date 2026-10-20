/**
 * Submit → /thank-you handoff.
 *
 * The browser Lead fires on /thank-you (not in the popup's onSubmit), so it
 * can never be cancelled by the redirect. The event_id minted when the popup
 * opened — and already sent to Typeform as a hidden field — crosses the
 * navigation in sessionStorage and is consumed exactly once. A refresh of
 * /thank-you, or a direct visit, fires nothing conversion-shaped.
 */

const KEY = "qf_pending_lead";

export type PendingLead = {
  eventId: string;
  leadId: string;
  ctaSource: string;
  responseId: string;
  at: number;
};

/** Ignore a handoff older than this — a stale tab, not a submission. */
const MAX_AGE_MS = 15 * 60 * 1000;

export function stashPendingLead(p: PendingLead): void {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* storage unavailable — the server Lead still arrives via the webhook */
  }
}

/** Reads AND clears the handoff. Second call returns null. */
export function consumePendingLead(): PendingLead | null {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(KEY);
    const p = JSON.parse(raw) as PendingLead;
    if (!p?.eventId || Date.now() - (p.at ?? 0) > MAX_AGE_MS) return null;
    return p;
  } catch {
    return null;
  }
}
