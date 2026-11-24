"use client";

// /terms, /privacy, /disclosures, /bio/thank-you, /webinar/thank-you and
// /demo/thank-you: PageView and nothing else.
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
