// The factsheet download. The file lives in /private, outside /public, so it
// has no URL of its own: this route is the only way to it, and it answers
// only while the FACTSHEET_PUBLIC env is "true". Anything else is a plain 404
// (distribution of the factsheet has to be authorized first). The whole file
// is served, unaltered, as a download, and is never indexed.
//
// next.config.ts `outputFileTracingIncludes` ships the PDF with this function.

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { connection } from "next/server";
import { CONFIRMED } from "@/data/confirmed";

export async function GET(): Promise<Response> {
  // Decided per request, never prerendered.
  await connection();
  if (process.env.FACTSHEET_PUBLIC !== "true") return new Response("Not found", { status: 404 });

  let file: Buffer;
  try {
    file = await readFile(join(process.cwd(), "private", "factsheet.pdf"));
  } catch {
    console.error("[factsheet] FACTSHEET_PUBLIC is on but private/factsheet.pdf could not be read");
    return new Response("Not found", { status: 404 });
  }

  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(file.byteLength),
      "Content-Disposition": `attachment; filename="${CONFIRMED.factsheet.fileName}"`,
      "X-Robots-Tag": "noindex, nofollow",
      "Cache-Control": "private, no-store",
    },
  });
}
