"use client";

// When to mount an application embed. Both providers freeze the hidden fields
// into their iframe URL at mount. The attribution capture (lib/attribution,
// run on first import) already minted `_fbp` when the pixel had not, so the
// params are complete on first paint: mount as soon as the component is on
// the page. The embed is the page's conversion element and its own app takes
// the longest to load, so starting it early is the whole point.

import { useEffect, type RefObject } from "react";

/**
 * Calls `mount(el)` once, right after hydration. `mount` may return a
 * cleanup. `enabled: false` does nothing.
 */
export function useFormMount(
  ref: RefObject<HTMLElement | null>,
  enabled: boolean,
  mount: (el: HTMLElement) => (() => void) | void
): void {
  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    const cleanup = mount(el);
    return () => {
      cleanup?.();
    };
    // `mount` is defined inline by the caller and only reads module state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, enabled]);
}
