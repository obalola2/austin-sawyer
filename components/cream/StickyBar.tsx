"use client";

// Mobile-only bottom bar on / (hidden from 768px up in cream.css).
//
// Shown once the Step 1 section has scrolled out of view ABOVE the viewport,
// and hidden again whenever the Step 2 application card is on screen, so it
// never covers the form it points at. While hidden the bar is `inert`: out of
// the tab order and the accessibility tree.

import { useEffect, useState } from "react";
import { APPLY_ID, STEP1_ID } from "./ids";

export default function StickyBar({ children }: { children: React.ReactNode }) {
  const [pastStep1, setPastStep1] = useState(false);
  const [applyVisible, setApplyVisible] = useState(false);

  useEffect(() => {
    const step1 = document.getElementById(STEP1_ID);
    const apply = document.getElementById(APPLY_ID);
    if (!step1 || !apply) return;
    const step1Io = new IntersectionObserver(([entry]) => {
      setPastStep1(!entry.isIntersecting && entry.boundingClientRect.top < 0);
    });
    const applyIo = new IntersectionObserver(([entry]) => setApplyVisible(entry.isIntersecting));
    step1Io.observe(step1);
    applyIo.observe(apply);
    return () => {
      step1Io.disconnect();
      applyIo.disconnect();
    };
  }, []);

  const shown = pastStep1 && !applyVisible;

  return (
    <div data-sticky-cta="" data-shown={shown ? "true" : "false"} inert={!shown} className="d-sticky">
      {children}
    </div>
  );
}
