"use client";

// Landing-page tracking profile: PageView + ViewContent, fired once when the
// page's content element is 50% visible. On / that element is the VSL frame
// (`content_name: vsl`); /bio has no video, so it observes its CTA block
// (`content_name: bio`); /webinar observes its hero video frame
// (`content_name: webinar`); /demo observes its Step 1 video frame
// (`content_name: demo`). Play/watch marks come from VideoPlayer; cta_click
// from ApplyButton; Lead from the Typeform popup onSubmit (lib/typeform.ts).
//
// Importing lib/attribution first runs the module-scope capture (and writes
// _fbc) before initPixels() can init the pixel.

import { useEffect } from "react";
import "@/lib/attribution";
import { EVENTS } from "@/config/tracking";
import { initPixels } from "@/lib/pixels";
import { once } from "@/lib/track";

export const VSL_FRAME_ID = "vsl-frame";
export const BIO_CTA_ID = "bio-cta";

export const VIEW_CONTENT = {
  vsl: { targetId: VSL_FRAME_ID, content_name: "vsl", content_type: "video" },
  bio: { targetId: BIO_CTA_ID, content_name: "bio", content_type: "page" },
  webinar: { targetId: VSL_FRAME_ID, content_name: "webinar", content_type: "video" },
  demo: { targetId: VSL_FRAME_ID, content_name: "demo", content_type: "video" },
} as const;

export default function Analytics({ content = "vsl" }: { content?: keyof typeof VIEW_CONTENT }) {
  useEffect(() => {
    initPixels();
    once(EVENTS.pageView);

    const { targetId, content_name, content_type } = VIEW_CONTENT[content];
    const target = document.getElementById(targetId);
    if (!target) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          once(EVENTS.viewContent, { content_name, content_type });
          io.disconnect();
        }
      },
      { threshold: 0.5 }
    );
    io.observe(target);
    return () => io.disconnect();
  }, [content]);

  return null;
}
