"use client";

// Decorative "live" line for the /bio chart card. Pure SVG + rAF, no data:
// the y values are a random walk with a slight upward drift, so there is
// nothing to read off it and NO number, price or percentage is rendered.
//
// 40 visible points, STEP apart. Every TICK_MS a new point enters from the
// right and the oldest falls off the left; between ticks the whole line
// translates smoothly and the live end interpolates toward the incoming
// point, so the dot sits still at the right edge and only its y moves.
// Paints by attribute writes on refs, never React state, once per frame.
//
// The initial 41 points come from a seeded PRNG so the server and client
// render the same markup (no hydration mismatch); live ticks use
// Math.random. Hidden tab → the loop stops; prefers-reduced-motion → the
// static line and the pulsing dot only (the pulse is SMIL, which the global
// `animation: none` rule does not touch).

import { useEffect, useRef } from "react";

const W = 172; // x of the live end; the svg is 180 wide so the dot has room
const H = 64;
const N = 40;
const STEP = W / (N - 1);
const TICK_MS = 700;
const Y_MIN = 10;
const Y_MAX = 54;
const Y_MID = (Y_MIN + Y_MAX) / 2;

function seeded(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Small random step, slight upward drift (y down = price up), soft mean reversion. */
function nextY(y: number, rnd: () => number): number {
  const v = y + (rnd() - 0.5) * 11 - 0.45 + (Y_MID - y) * 0.02;
  return Math.min(Y_MAX, Math.max(Y_MIN, v));
}

function initialPoints(): number[] {
  const rnd = seeded(30);
  const pts = [40];
  while (pts.length < N + 1) pts.push(nextY(pts[pts.length - 1], rnd));
  return pts;
}

/** pts[0..N-1] are on screen, pts[N] is the incoming point; p ∈ [0,1) is tick progress. */
function geometry(pts: number[], p: number) {
  const shift = p * STEP;
  const endY = pts[N - 1] + (pts[N] - pts[N - 1]) * p;
  let d = "";
  for (let i = 0; i < N; i++) {
    d += `${i === 0 ? "M" : "L"}${(i * STEP - shift).toFixed(2)} ${pts[i].toFixed(2)} `;
  }
  d += `L${W} ${endY.toFixed(2)}`;
  return { line: d, fill: `${d} V${H} H${(-shift).toFixed(2)} Z`, endY };
}

export default function LiveChart() {
  const lineRef = useRef<SVGPathElement>(null);
  const fillRef = useRef<SVGPathElement>(null);
  const dotRef = useRef<SVGGElement>(null);
  const first = geometry(initialPoints(), 0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const line = lineRef.current;
    const fill = fillRef.current;
    const dot = dotRef.current;
    if (!line || !fill || !dot) return;

    const pts = initialPoints();
    let progress = 0;
    let tickStart: number | null = null;
    let raf = 0;

    const frame = (now: number) => {
      if (tickStart === null) tickStart = now - progress * TICK_MS;
      progress = (now - tickStart) / TICK_MS;
      if (progress >= 4) {
        // A long stall (throttled tab): restart the tick rather than fast-forwarding.
        tickStart = now;
        progress = 0;
      }
      while (progress >= 1) {
        pts.shift();
        pts.push(nextY(pts[pts.length - 1], Math.random));
        tickStart += TICK_MS;
        progress -= 1;
      }
      const g = geometry(pts, progress);
      line.setAttribute("d", g.line);
      fill.setAttribute("d", g.fill);
      dot.setAttribute("transform", `translate(${W} ${g.endY.toFixed(2)})`);
      raf = requestAnimationFrame(frame);
    };
    const start = () => {
      tickStart = null;
      raf = requestAnimationFrame(frame);
    };
    const stop = () => cancelAnimationFrame(raf);
    const onVisibility = () => (document.hidden ? stop() : start());

    document.addEventListener("visibilitychange", onVisibility);
    if (!document.hidden) start();
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return (
    <svg viewBox={`0 0 180 ${H}`} className="mt-4 h-16 w-full" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="bio-spark-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--accent)" stopOpacity="0.28" />
          <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* 3 faint gridlines */}
      <g stroke="var(--line-2)" strokeWidth="1">
        <line x1="0" x2="180" y1="16" y2="16" />
        <line x1="0" x2="180" y1="32" y2="32" />
        <line x1="0" x2="180" y1="48" y2="48" />
      </g>
      {/* crosshair on the live end */}
      <line x1={W} x2={W} y1="0" y2={H} stroke="var(--accent)" strokeOpacity="0.25" strokeWidth="1" strokeDasharray="2 2" />
      <path ref={fillRef} d={first.fill} fill="url(#bio-spark-fill)" />
      <path ref={lineRef} d={first.line} stroke="var(--accent)" strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" />
      {/* live dot: solid core + pulsing halo (SMIL, survives reduced motion) */}
      <g ref={dotRef} transform={`translate(${W} ${first.endY.toFixed(2)})`}>
        <circle r="3" fill="var(--accent)" opacity="0.5">
          <animate attributeName="r" values="3;9;3" dur="1.8s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.5;0;0.5" dur="1.8s" repeatCount="indefinite" />
        </circle>
        <circle r="2.5" fill="var(--accent)" />
      </g>
    </svg>
  );
}
