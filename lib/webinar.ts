// Everything DERIVED from data/webinar.ts: the display dates, the time label
// and the two calendar exports. No copy lives here. Pure functions of the
// configured start (never of "now"), so every caller can be prerendered.

import { WEBINAR } from "@/data/webinar";
import { siteUrl } from "./site-url";

export const WEBINAR_PATH = "/webinar";
export const WEBINAR_ICS_PATH = "/webinar/calendar.ics";

const start = new Date(WEBINAR.startsAt);
if (Number.isNaN(start.getTime())) {
  throw new Error(`data/webinar.ts: startsAt is not a valid ISO datetime: ${WEBINAR.startsAt}`);
}
const end = new Date(start.getTime() + WEBINAR.durationMinutes * 60_000);

const fmt = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-US", { timeZone: WEBINAR.timeZone, ...options }).format(start);

/** Epoch ms of the start, for the countdown. */
export const WEBINAR_START_MS = start.getTime();

export const webinarWhen = {
  /** "Tuesday" */
  weekday: fmt({ weekday: "long" }),
  /** "Tuesday, November 24" */
  dateLong: fmt({ weekday: "long", month: "long", day: "numeric" }),
  /** "Tue, Nov 24" */
  dateShort: fmt({ weekday: "short", month: "short", day: "numeric" }),
  /** "Tue Nov 24" */
  dateTight: `${fmt({ weekday: "short" })} ${fmt({ month: "short", day: "numeric" })}`,
  /** "Nov 24" */
  monthDay: fmt({ month: "short", day: "numeric" }),
  /** "[TIME] ET" until timeConfirmed, then e.g. "7:00 PM ET". */
  time: `${
    WEBINAR.timeConfirmed ? fmt({ hour: "numeric", minute: "2-digit" }) : "[TIME]"
  } ${WEBINAR.timeZoneLabel}`,
};

/** 20261125T000000Z */
const utcStamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

export function googleCalendarUrl(): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: WEBINAR.calendar.title,
    dates: `${utcStamp(start)}/${utcStamp(end)}`,
    details: WEBINAR.calendar.description,
    location: WEBINAR.platform,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/** RFC 5545 TEXT escaping. */
const icsText = (s: string) =>
  s.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/([,;])/g, "\\$1");

/** RFC 5545 line folding: 75 octets max, continuation lines start with a space. */
function fold(line: string): string {
  const out: string[] = [];
  let current = "";
  let bytes = 0;
  for (const ch of line) {
    const size = Buffer.byteLength(ch, "utf8");
    if (bytes + size > (out.length ? 74 : 75)) {
      out.push(current);
      current = "";
      bytes = 0;
    }
    current += ch;
    bytes += size;
  }
  out.push(current);
  return out.join("\r\n ");
}

/** The .ics body served at WEBINAR_ICS_PATH. */
export function webinarIcs(): string {
  let host = "localhost";
  try {
    host = new URL(siteUrl()).hostname;
  } catch {
    /* keep the fallback */
  }
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//QuantFarming//Webinar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    // Stable per start time: re-downloading updates the entry, never duplicates it.
    `UID:webinar-${utcStamp(start)}@${host}`,
    // The start doubles as DTSTAMP so the file is a pure function of the config.
    `DTSTAMP:${utcStamp(start)}`,
    `DTSTART:${utcStamp(start)}`,
    `DTEND:${utcStamp(end)}`,
    `SUMMARY:${icsText(WEBINAR.calendar.title)}`,
    `DESCRIPTION:${icsText(WEBINAR.calendar.description)}`,
    `LOCATION:${icsText(WEBINAR.platform)}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "TRIGGER:-PT15M",
    `DESCRIPTION:${icsText(WEBINAR.calendar.title)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}
