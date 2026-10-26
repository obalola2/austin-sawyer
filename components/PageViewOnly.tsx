"use client";

// /terms, /privacy and /bio/thank-you: PageView and nothing else from here.
// (On /bio/thank-you the VSL player fires its own vsl_play / vsl_watch_*.)
import { useEffect } from "react";
import "@/lib/attribution";
import { EVENTS } from "@/config/tracking";
import { initPixels } from "@/lib/pixels";
import { once } from "@/lib/track";

export default function PageViewOnly() {
  useEffect(() => {
    initPixels();
    once(EVENTS.pageView);
  }, []);
  return null;
}
