import { EVENTS, WATCH_COMPLETE_RATIO, WATCH_MARKS } from "@/config/tracking";
import { once } from "./track";

/**
 * VSL play + watch marks. once() is the ledger (module scope), so a remount
 * cannot refire a mark and rewinding does not re-trigger one already passed.
 */
export const videoTracking = {
  play() {
    once(EVENTS.vslPlay);
  },
  /** @param ratio watched fraction 0 to 1 */
  progress(ratio: number) {
    if (!Number.isFinite(ratio)) return;
    for (const pct of WATCH_MARKS) {
      const threshold = pct === 100 ? WATCH_COMPLETE_RATIO : pct / 100;
      if (ratio >= threshold) once(EVENTS.vslWatch(pct), { percent: pct });
    }
  },
};
