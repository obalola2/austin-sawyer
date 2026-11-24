"use client";

// Mobile-only bottom bar on /demo (hidden from 768px up in demo.css).
//
// Shown once the hero headline has scrolled out of view ABOVE the viewport,
// and hidden again whenever the Step 2 application card is on screen, so it
// never covers the form it points at. While hidden the bar is `inert`: out of
// the tab order and the accessibility tree.

import { useEffect, useState } from "react";
import { DEMO_APPLY_ID, DEMO_HERO_ID } from "./ids";

export default function DemoStickyBar({ children }: { children: React.ReactNode }) {
  const [heroGone, setHeroGone] = useState(false);
  const [applyVisible, setApplyVisible] = useState(false);

  useEffect(() => {
    const hero = document.getElementById(DEMO_HERO_ID);
    const apply = document.getElementById(DEMO_APPLY_ID);
    if (!hero || !apply) return;
    const heroIo = new IntersectionObserver(([entry]) => {
      setHeroGone(!entry.isIntersecting && entry.boundingClientRect.top < 0);
    });
    const applyIo = new IntersectionObserver(([entry]) => setApplyVisible(entry.isIntersecting));
    heroIo.observe(hero);
    applyIo.observe(apply);
    return () => {
      heroIo.disconnect();
      applyIo.disconnect();
    };
  }, []);

  const shown = heroGone && !applyVisible;

  return (
    <div data-sticky-cta="" data-shown={shown ? "true" : "false"} inert={!shown} className="d-sticky">
      {children}
    </div>
  );
}
