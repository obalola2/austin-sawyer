"use client";

// The media carousel in section 02 on /: photos and short clips from
// /public/room, captions from data/home.ts `room.media`.
//
// A native horizontal scroll-snap track (cream.css), no library. The script
// here only adds what CSS cannot: the prev / next arrows (desktop), arrow-key
// navigation, tap-to-play clips that pause once they leave the screen, and a
// gentle auto-advance (AUTOPLAY_MS) that wraps to the first slide. Autoplay
// holds while the visitor hovers, touches or focuses the carousel, while a
// clip is playing, while the carousel is off screen, and under
// prefers-reduced-motion; any manual move restarts the timer.
//
// One item: a single tile, no arrows, no swipe label, nothing focusable.
// Zero items: the caller does not render this at all.

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import type { RoomMedia } from "@/data/home";

/** The slot is 58% of the 1120px container on desktop, the full column below that. */
const SIZES_SINGLE = "(min-width: 1168px) 624px, (min-width: 1024px) 54vw, calc(100vw - 48px)";
/** Several slides: 1.4 across on desktop, 88% of the column below that. */
const SIZES_MANY = "(min-width: 1168px) 440px, (min-width: 1024px) 38vw, 88vw";
/** Time on each slide before auto-advancing. */
const AUTOPLAY_MS = 4000;
/** How long a manual interaction holds autoplay before it resumes. */
const RESUME_MS = 8000;

function Chevron({ d }: { d: string }) {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

/** A clip: muted, looping, nothing fetched until it is tapped. */
function RoomVideo({ item }: { item: RoomMedia }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  // Pause once most of the tile is off screen: scrolled past on the page, or
  // swiped out of the track (the observer accounts for the track's clipping).
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.intersectionRatio < 0.5 && !video.paused) video.pause();
      },
      { threshold: 0.5 }
    );
    io.observe(video);
    return () => io.disconnect();
  }, []);

  const toggle = () => {
    const video = ref.current;
    if (!video) return;
    if (video.paused) void video.play().catch(() => {});
    else video.pause();
  };

  return (
    <>
      <video
        ref={ref}
        src={item.src}
        poster={item.poster}
        muted
        playsInline
        loop
        preload="none"
        aria-label={item.alt}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        data-playing={playing ? "true" : "false"}
      />
      <button
        type="button"
        className="d-carousel-toggle"
        data-playing={playing ? "true" : "false"}
        aria-label={playing ? "Pause clip" : "Play clip"}
        onClick={toggle}
      >
        <span className="d-carousel-play" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
            <path d="M8 5v14l11-7z" />
          </svg>
        </span>
      </button>
    </>
  );
}

export default function RoomCarousel({ media, swipeLabel }: { media: RoomMedia[]; swipeLabel: string }) {
  const trackRef = useRef<HTMLUListElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });
  const many = media.length > 1;
  /** Visitor is hovering / touching / focused: autoplay holds. */
  const engaged = useRef(false);
  /** Carousel is on screen (at least half of it). */
  const visible = useRef(false);
  /** Manual moves push this forward; autoplay waits until it passes. */
  const holdUntil = useRef(0);

  const sync = () => {
    const track = trackRef.current;
    if (!track) return;
    const max = track.scrollWidth - track.clientWidth;
    const start = track.scrollLeft <= 1;
    const end = track.scrollLeft >= max - 1;
    setEdge((prev) => (prev.start === start && prev.end === end ? prev : { start, end }));
  };

  // The arrows' disabled state also depends on the track's width.
  useEffect(() => {
    const track = trackRef.current;
    if (!many || !track) return;
    const ro = new ResizeObserver(sync);
    ro.observe(track);
    return () => ro.disconnect();
  }, [many]);

  /**
   * One slide forward or back. Scroll-snap settles the exact position.
   * `wrap` (autoplay only) jumps back to the first slide past the end.
   */
  const move = useCallback((dir: 1 | -1, opts?: { wrap?: boolean; auto?: boolean }) => {
    const track = trackRef.current;
    const first = track?.firstElementChild;
    if (!track || !first) return;
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    const step = first.getBoundingClientRect().width + gap;
    const max = track.scrollWidth - track.clientWidth;
    let left = (Math.round(track.scrollLeft / step) + dir) * step;
    if (opts?.wrap && dir === 1 && track.scrollLeft >= max - 1) left = 0;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollTo({ left: Math.max(0, Math.min(left, max)), behavior: reduce ? "auto" : "smooth" });
    if (!opts?.auto) holdUntil.current = Date.now() + RESUME_MS;
  }, []);

  // Autoplay. One interval; every tick re-checks the hold conditions so a
  // hover or a playing clip never needs to tear the timer down.
  useEffect(() => {
    const root = rootRef.current;
    if (!many || !root) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const io = new IntersectionObserver(
      ([entry]) => {
        visible.current = entry.intersectionRatio >= 0.5;
      },
      { threshold: 0.5 }
    );
    io.observe(root);

    const id = window.setInterval(() => {
      if (!visible.current || engaged.current || document.hidden) return;
      if (Date.now() < holdUntil.current) return;
      if (root.querySelector('video[data-playing="true"]')) return;
      move(1, { wrap: true, auto: true });
    }, AUTOPLAY_MS);

    return () => {
      io.disconnect();
      window.clearInterval(id);
    };
  }, [many, move]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!many || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
    e.preventDefault();
    move(e.key === "ArrowRight" ? 1 : -1);
  };

  const hold = () => {
    engaged.current = true;
  };
  const release = () => {
    engaged.current = false;
    holdUntil.current = Date.now() + RESUME_MS;
  };

  return (
    <div
      ref={rootRef}
      data-carousel=""
      data-count={media.length}
      data-autoplay={many ? "true" : "false"}
      className={many ? "d-carousel" : "d-carousel d-carousel--single"}
      onKeyDown={onKeyDown}
      onPointerEnter={many ? hold : undefined}
      onPointerLeave={many ? release : undefined}
      onTouchStart={many ? hold : undefined}
      onTouchEnd={many ? release : undefined}
      onTouchCancel={many ? release : undefined}
      onFocusCapture={many ? hold : undefined}
      onBlurCapture={many ? release : undefined}
    >
      <div className="d-carousel-viewport">
        <ul
          ref={trackRef}
          className="d-carousel-track"
          tabIndex={many ? 0 : undefined}
          aria-label="Photos and clips from the room"
          onScroll={many ? sync : undefined}
        >
          {media.map((m) => (
            <li key={m.src}>
              <figure>
                <div className="d-carousel-frame">
                  {m.type === "video" ? (
                    <RoomVideo item={m} />
                  ) : (
                    <Image
                      src={m.src}
                      alt={m.alt}
                      width={m.width ?? 1200}
                      height={m.height ?? 900}
                      sizes={many ? SIZES_MANY : SIZES_SINGLE}
                      style={m.focusY === undefined ? undefined : { objectPosition: `center ${m.focusY}%` }}
                    />
                  )}
                </div>
                <figcaption>{m.caption}</figcaption>
              </figure>
            </li>
          ))}
        </ul>
        {many ? (
          <div className="d-carousel-nav">
            <button type="button" data-carousel-prev="" aria-label="Previous slide" disabled={edge.start} onClick={() => move(-1)}>
              <Chevron d="M15 6l-6 6 6 6" />
            </button>
            <button type="button" data-carousel-next="" aria-label="Next slide" disabled={edge.end} onClick={() => move(1)}>
              <Chevron d="M9 6l6 6-6 6" />
            </button>
          </div>
        ) : null}
      </div>
      {many ? (
        <p className="d-carousel-hint" aria-hidden="true">
          {swipeLabel}
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 12h16M14 6l6 6-6 6" />
          </svg>
        </p>
      ) : null}
    </div>
  );
}
