"use client";

// Mobile-only bottom bar on / (hidden from 1024px up in cream.css, where the
// section CTAs take over): the offer line and one Apply button.
//
// Shown once the Step 1 CTA has scrolled out of view ABOVE the viewport.
// Hidden again whenever the Step 2 application (#apply) or the closer is at
// least 30% in view, each of which is its own call to action, and whenever
// any of the footer is on screen, so it never sits over the legal copy.
// While hidden the bar is `inert`: out of the tab order and the
// accessibility tree.

import { useEffect, useState } from "react";
import { APPLY_ID, STEP1_ID } from "./ids";

/** "30% in view": 30% of the element, or, for one taller than the screen, 30% of the screen. */
const IN_VIEW = 0.3;
const STEPS = Array.from({ length: 21 }, (_, i) => i / 20);

export default function StickyBar({ children }: { children: React.ReactNode }) {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const step1Cta = document.querySelector(`#${STEP1_ID} [data-cta]`);
    const blockers = [document.getElementById(APPLY_ID), document.querySelector('[data-section="closer"]')].filter(
      (el): el is HTMLElement => el instanceof HTMLElement
    );
    const footer = document.querySelector("footer.d-footer");
    if (!step1Cta) return;

    let past = false;
    let overFooter = false;
    const blocking = new Set<Element>();
    const update = () => setShown(past && blocking.size === 0 && !overFooter);

    const step1Io = new IntersectionObserver(([entry]) => {
      past = !entry.isIntersecting && entry.boundingClientRect.top < 0;
      update();
    });
    const blockerIo = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const screen = entry.rootBounds?.height ?? window.innerHeight;
          const inView =
            entry.isIntersecting &&
            (entry.intersectionRatio >= IN_VIEW || entry.intersectionRect.height >= IN_VIEW * screen);
          if (inView) blocking.add(entry.target);
          else blocking.delete(entry.target);
        }
        update();
      },
      { threshold: STEPS }
    );
    const footerIo = new IntersectionObserver(([entry]) => {
      overFooter = entry.isIntersecting;
      update();
    });

    step1Io.observe(step1Cta);
    for (const el of blockers) blockerIo.observe(el);
    if (footer) footerIo.observe(footer);
    return () => {
      step1Io.disconnect();
      blockerIo.disconnect();
      footerIo.disconnect();
    };
  }, []);

  return (
    <div data-sticky-cta="" data-shown={shown ? "true" : "false"} inert={!shown} className="d-sticky">
      {children}
    </div>
  );
}
