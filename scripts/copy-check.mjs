// Fails the build when placeholder copy could reach a page.
//
//   npm run copy:check          (also runs before every `npm run build`)
//
// The data files are imported and every string in them is checked:
//
//   all data files     no em dash, none of the draft's placeholder markers
//   home, confirmed,   no square bracket at all. These files model pending
//   offer              copy as null (the page does not render it), so a
//                      bracket means a placeholder was pasted in as text.
//
// data/webinar.ts keeps its own [UPPER CASE] markers for unknowns (that page
// is noindex and its tests assert them); only the exact markers below, as
// Shah's draft spelled them, and the em dash are refused there.
import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const MARKERS = [
  "[confirm",
  "[END DATE",
  "[Name]",
  "[Photo]",
  "[Pull quote",
  "[X hours",
  "[Refund",
  "[Black Friday bonus",
];
const EM_DASH = "—";
/** Files whose pending copy is null, so no bracket may appear in any string. */
const NO_BRACKETS = new Set(["home.ts", "confirmed.ts", "offer.ts"]);

const dir = resolve(process.cwd(), "data");
const problems = [];

function walk(value, path, file) {
  if (typeof value === "string") {
    for (const m of MARKERS) {
      if (value.includes(m)) problems.push(`${file} ${path}: placeholder "${m}" in "${value}"`);
    }
    if (value.includes(EM_DASH)) problems.push(`${file} ${path}: em dash in "${value}"`);
    if (NO_BRACKETS.has(file) && /[[\]]/.test(value)) {
      problems.push(`${file} ${path}: square bracket in "${value}" (pending copy must be null, not a placeholder)`);
    }
  } else if (Array.isArray(value)) {
    value.forEach((v, i) => walk(v, `${path}[${i}]`, file));
  } else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) walk(v, path ? `${path}.${k}` : k, file);
  }
}

const files = readdirSync(dir).filter((f) => f.endsWith(".ts")).sort();
for (const file of files) {
  const mod = await import(pathToFileURL(resolve(dir, file)).href);
  for (const [name, value] of Object.entries(mod)) {
    if (typeof value !== "function") walk(value, name, file);
  }
}

// The offer copy is built by a function: check what it prints, in both states.
const { offerState, OFFER } = await import(pathToFileURL(resolve(dir, "offer.ts")).href);
const end = new Date(OFFER.endsAt).getTime();
walk(offerState(new Date(end - 1000)), "offerState(active)", "offer.ts");
walk(offerState(new Date(end + 1000)), "offerState(evergreen)", "offer.ts");

if (problems.length > 0) {
  console.error(`copy:check FAILED (${problems.length})\n` + problems.map((p) => `  ${p}`).join("\n"));
  process.exit(1);
}
console.log(`copy:check ok: ${files.join(", ")} (no placeholders, no em dashes)`);
