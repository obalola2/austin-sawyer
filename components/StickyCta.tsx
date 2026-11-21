"use client";

// Bottom sticky bar on /webinar: the date on the left, the registration
// button (passed in as children) on the right.
//
// Hidden until the element with id `watchId` (the hero CTA) has scrolled out
// of view ABOVE the viewport, so it never doubles the hero button and never
// shows before the visitor has seen it. While hidden the bar is `inert`: out
// of the tab order and the accessibility tree. The slide is a CSS transition
// (globals.css, .sticky-cta), which the reduced-motion rule turns off.

import { useEffect, useState } from "react";

export default function StickyCta({
  watchId,
  when,
  children,
}: {
  watchId: string;
  when: string;
  children: React.ReactNode;
}) {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const target = document.getElementById(watchId);
    if (!target) return;
    const io = new IntersectionObserver(([entry]) => {
      setShown(!entry.isIntersecting && entry.boundingClientRect.top < 0);
    });
    io.observe(target);
    return () => io.disconnect();
  }, [watchId]);

  return (
    <div data-sticky-cta="" data-shown={shown ? "true" : "false"} inert={!shown} className="sticky-cta">
      <div className="mx-auto flex w-full max-w-[1040px] items-center justify-between gap-3 px-4 sm:px-6">
        <p className="font-jb min-w-0 text-[12px] leading-snug text-text sm:text-[13px]">{when}</p>
        {children}
      </div>
    </div>
  );
}
