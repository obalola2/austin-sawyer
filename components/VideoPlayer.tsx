"use client";

// Vidalytics player, the only source of vsl_play and vsl_watch_*.
//
// `video` picks the embed: "vsl" (/, the default) or "webinar" (the /webinar
// hero, its own NEXT_PUBLIC_VIDALYTICS_WEBINAR_* ids) or "demo" (/demo Step 1,
// NEXT_PUBLIC_VIDALYTICS_DEMO_* ids). All report the same
// vsl_play / vsl_watch_* events. `tracked={false}` mounts the embed with NO
// listeners, for /webinar/thank-you, which is PageView only.
//
// Progress is measured from CAPTURE-PHASE W3C media events on the container
// (play / timeupdate / ended): media events don't bubble but they do capture,
// so this catches a <video> the player creates seconds later. Vidalytics'
// public event enum is declared but not emitted, so it is not relied on.

import { useEffect, useRef } from "react";
import { DEBUG, VENDORS } from "@/config/tracking";
import { videoTracking } from "@/lib/video";
import { containerIdFor, mountEmbed } from "@/lib/vidalytics";
import { VSL_FRAME_ID } from "./Analytics";

const EMBEDS = {
  vsl: { embedId: VENDORS.vidalyticsEmbedId, accountId: VENDORS.vidalyticsAccountId },
  webinar: {
    embedId: VENDORS.vidalyticsWebinarEmbedId,
    accountId: VENDORS.vidalyticsWebinarAccountId,
  },
  demo: {
    embedId: VENDORS.vidalyticsDemoEmbedId,
    accountId: VENDORS.vidalyticsDemoAccountId,
  },
} as const;

export default function VideoPlayer({
  video = "vsl",
  tracked = true,
}: {
  video?: keyof typeof EMBEDS;
  tracked?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { embedId: EMBED_ID, accountId: ACCOUNT_ID } = EMBEDS[video];

  useEffect(() => {
    const el = ref.current;
    if (!el || !EMBED_ID || !ACCOUNT_ID) return;
    if (!tracked) return mountEmbed(ACCOUNT_ID, EMBED_ID);

    const onPlay = () => videoTracking.play();
    const onTime = (e: Event) => {
      const v = e.target as HTMLVideoElement | null;
      if (!v || !Number.isFinite(v.duration) || v.duration <= 0) return;
      videoTracking.progress(v.currentTime / v.duration);
    };
    const onEnded = () => videoTracking.progress(1);

    el.addEventListener("play", onPlay, true);
    el.addEventListener("timeupdate", onTime, true);
    el.addEventListener("ended", onEnded, true);

    const watchdog = window.setTimeout(() => {
      if (!el.querySelector("video")) {
         
        console.error(
          "[vsl] no <video> under the Vidalytics container after 20s. vsl_play / vsl_watch_* cannot fire. Check the embed + account ids."
        );
      } else if (DEBUG) {
        console.log("[vsl] media element present, tracking live");
      }
    }, 20_000);

    const teardown = mountEmbed(ACCOUNT_ID, EMBED_ID);

    return () => {
      window.clearTimeout(watchdog);
      el.removeEventListener("play", onPlay, true);
      el.removeEventListener("timeupdate", onTime, true);
      el.removeEventListener("ended", onEnded, true);
      teardown();
    };
  }, [EMBED_ID, ACCOUNT_ID, tracked]);

  if (!EMBED_ID || !ACCOUNT_ID) {
    // Defined unset behaviour: a quiet 16:9 frame with the play mark, so
    // design review works before the embed ids exist. No visible copy.
    return (
      <div id={VSL_FRAME_ID} className="player-frame" aria-label="Video placeholder">
        <div className="absolute inset-0 grid place-items-center">
          <div className="player-play" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
          </div>
        </div>
      </div>
    );
  }

  return (
    // Inline box model is Vidalytics' own; the frame's aspect-ratio is dropped
    // so the two don't stack. Reserved during SSR to avoid layout shift.
    <div id={VSL_FRAME_ID} className="player-frame player-frame--embed">
      <div
        ref={ref}
        id={containerIdFor(EMBED_ID)}
        style={{ width: "100%", position: "relative", paddingTop: "56.25%" }}
      />
    </div>
  );
}
