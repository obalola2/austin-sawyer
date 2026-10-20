"use client";

// Landing-page tracking profile: PageView + ViewContent (VSL frame 50%
// visible). Play/watch marks come from VideoPlayer; cta_click from
// ApplyButton; Lead from the Typeform popup onSubmit (lib/typeform.ts).
//
// Importing lib/attribution first runs the module-scope capture (and writes
// _fbc) before initPixels() can init the pixel.

import { useEffect } from "react";
import "@/lib/attribution";
import { EVENTS } from "@/config/tracking";
import { initPixels } from "@/lib/pixels";
import { once } from "@/lib/track";

export const VSL_FRAME_ID = "vsl-frame";

export default function Analytics() {
  useEffect(() => {
    initPixels();
    once(EVENTS.pageView);

    const frame = document.getElementById(VSL_FRAME_ID);
    if (!frame) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          once(EVENTS.viewContent, { content_name: "vsl", content_type: "video" });
          io.disconnect();
        }
      },
      { threshold: 0.5 }
    );
    io.observe(frame);
    return () => io.disconnect();
  }, []);

  return null;
}
