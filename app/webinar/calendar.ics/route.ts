// The "Add to calendar" .ics download, generated from data/webinar.ts
// (lib/webinar.ts). A pure function of the configured start, so it can be
// prerendered. Not a tracked surface, never indexed.
import { WEBINAR } from "@/data/webinar";
import { webinarIcs } from "@/lib/webinar";

export function GET(): Response {
  return new Response(webinarIcs(), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${WEBINAR.calendar.fileName}"`,
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
