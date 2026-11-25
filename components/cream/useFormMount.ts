"use client";

// When to mount an application embed. Both providers freeze the hidden fields
// into their iframe URL at mount, so the mount is held back until (a) the
// card is near the viewport and (b) the Meta `_fbp` cookie exists or 2.5s
// have passed. A first-time visitor has no `_fbp` until the pixel script has
// run; mounting on first paint would send every such application to the
// webhook without it.

import { useEffect, type RefObject } from "react";
import { VENDORS } from "@/config/tracking";

const FBP_WAIT_MS = 2500;

function whenFbpReady(): Promise<void> {
  if (!VENDORS.metaPixelId) return Promise.resolve();
  return new Promise((resolve) => {
    const t0 = Date.now();
    const check = () => {
      if (document.cookie.includes("_fbp=") || Date.now() - t0 >= FBP_WAIT_MS) resolve();
      else window.setTimeout(check, 100);
    };
    check();
  });
}

/**
 * Calls `mount(el)` once, when the element is near the viewport and `_fbp` is
 * ready. `mount` may return a cleanup. `enabled: false` does nothing.
 */
export function useFormMount(
  ref: RefObject<HTMLElement | null>,
  enabled: boolean,
  mount: (el: HTMLElement) => (() => void) | void
): void {
  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;

    let cancelled = false;
    let cleanup: (() => void) | void;

    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        void whenFbpReady().then(() => {
          if (!cancelled) cleanup = mount(el);
        });
      },
      { rootMargin: "800px 0px" }
    );
    io.observe(el);

    return () => {
      cancelled = true;
      io.disconnect();
      cleanup?.();
    };
    // `mount` is defined inline by the caller and only reads module state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, enabled]);
}
