"use client";

// Live countdown to the webinar start (epoch ms from lib/webinar.ts).
//
// The clock is read through useSyncExternalStore: the server snapshot is
// null, so the prerendered HTML carries "--" in every cell and hydration can
// never mismatch; the client swaps in real numbers and re-renders once a
// second. At or past the start every cell reads 00.
//
// Motion: a changed cell remounts (key = its value) and plays a short fade,
// defined in globals.css as .count-tick. Under prefers-reduced-motion the
// global rule disables it, so the numbers update with no animation.

import { useSyncExternalStore } from "react";

const subscribe = (onTick: () => void) => {
  const id = window.setInterval(onTick, 1000);
  return () => window.clearInterval(id);
};
const nowSeconds = () => Math.floor(Date.now() / 1000);
const serverSnapshot = () => null;

const UNITS = [
  { label: "days", seconds: 86400, mod: Infinity },
  { label: "hrs", seconds: 3600, mod: 24 },
  { label: "min", seconds: 60, mod: 60 },
  { label: "sec", seconds: 1, mod: 60 },
] as const;

export default function Countdown({
  targetMs,
  label,
  className = "mt-6",
}: {
  targetMs: number;
  label: string;
  className?: string;
}) {
  const now = useSyncExternalStore<number | null>(subscribe, nowSeconds, serverSnapshot);
  const left = now === null ? null : Math.max(0, Math.floor(targetMs / 1000) - now);

  return (
    <div role="timer" aria-label={label} data-countdown="" className={`${className} flex justify-center gap-2.5 sm:gap-3.5`}>
      {UNITS.map((u) => {
        const value = left === null ? "--" : String(Math.floor(left / u.seconds) % u.mod).padStart(2, "0");
        return (
          <div key={u.label} className="count-cell">
            <b key={value} className="count-tick">
              {value}
            </b>
            <small>{u.label}</small>
          </div>
        );
      })}
    </div>
  );
}
