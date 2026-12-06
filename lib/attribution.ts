// Attribution capture. Runs at module scope on first client load.
// Captures utm_*, fbclid, campaign_id, adset_id, ad_id, fbp, fbc, landing_path,
// referrer, persists them to localStorage + a first-party cookie, then hands them
// to Typeform as hidden fields and back out through the webhook to Meta CAPI
// and Close. Meta-only stack: gclid and ttclid are not captured.

import { DEBUG } from "@/config/tracking";

export type Attribution = {
  lead_id: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_content: string;
  utm_term: string;
  fbclid: string;
  /** Meta ad ids from the URL template: {{campaign.id}} {{adset.id}} {{ad.id}} */
  campaign_id: string;
  adset_id: string;
  ad_id: string;
  fbc: string;
  fbp: string;
  /** First-touch context. First value wins and is never overwritten. */
  landing_path: string;
  referrer: string;
  first_seen: string;
  /** When the current fbclid was first seen. Keeps a rebuilt _fbc stable. */
  fbclid_at: number;
};

/** Pages whose query string is never stored as part of landing_path. */
const PATH_ONLY_LANDINGS: ReadonlySet<string> = new Set(["/confirmed", "/demo/confirmed", "/thank-you"]);

const STORE_KEY = "qf_attr";
const COOKIE_KEY = "qf_attr";
const COOKIE_DAYS = 90;

const EMPTY: Attribution = {
  lead_id: "",
  utm_source: "",
  utm_medium: "",
  utm_campaign: "",
  utm_content: "",
  utm_term: "",
  fbclid: "",
  campaign_id: "",
  adset_id: "",
  ad_id: "",
  fbc: "",
  fbp: "",
  landing_path: "",
  referrer: "",
  first_seen: "",
  fbclid_at: 0,
};

function readCookie(name: string): string {
  if (typeof document === "undefined") return "";
  const m = document.cookie.match(new RegExp("(?:^|; )" + name + "=([^;]*)"));
  return m ? decodeURIComponent(m[1]) : "";
}

/**
 * @param raw write verbatim. Required for `_fbc`: Meta's pixel reads that
 *   cookie itself and expects `fb.1.<ts>.<fbclid>`, not a percent-encoded form.
 */
function writeCookie(name: string, value: string, days: number, raw = false) {
  if (typeof document === "undefined") return;
  const d = new Date(Date.now() + days * 864e5).toUTCString();
  const v = raw ? value : encodeURIComponent(value);
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${name}=${v}; expires=${d}; path=/; SameSite=Lax${secure}`;
}

/** Only known keys survive a read. Stale or foreign junk in storage is dropped. */
function pick(raw: unknown): Attribution {
  const out = { ...EMPTY } as Record<string, unknown>;
  if (raw && typeof raw === "object") {
    for (const k of Object.keys(EMPTY)) {
      const v = (raw as Record<string, unknown>)[k];
      if (typeof v === typeof (EMPTY as Record<string, unknown>)[k]) out[k] = v;
    }
  }
  return out as Attribution;
}

function readStored(): Attribution {
  if (typeof window === "undefined") return { ...EMPTY };
  try {
    const ls = window.localStorage.getItem(STORE_KEY);
    if (ls) return pick(JSON.parse(ls));
  } catch {
    /* localStorage unavailable, fall through to cookie */
  }
  try {
    const ck = readCookie(COOKIE_KEY);
    if (ck) return pick(JSON.parse(ck));
  } catch {
    /* corrupt cookie, start fresh */
  }
  return { ...EMPTY };
}

function persist(attr: Attribution) {
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(attr));
  } catch {
    /* private mode */
  }
  writeCookie(COOKIE_KEY, JSON.stringify(attr), COOKIE_DAYS);
}

export function uuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/**
 * Capture once. New URL params win over stored values; stored values persist
 * across visits that arrive without params.
 */
function capture(search?: string): Attribution {
  const attr = readStored();
  if (typeof window === "undefined") return attr;

  const q = new URLSearchParams(search ?? window.location.search);

  // First touch wins. On /confirmed and /thank-you the query string is
  // iClosed's redirect and carries the invitee's name, email and phone: keep
  // the path only, so it can never reach a tag, a cookie or a form param.
  if (!attr.landing_path) {
    const path = window.location.pathname;
    attr.landing_path = PATH_ONLY_LANDINGS.has(path.replace(/\/$/, "")) ? path : path + window.location.search;
  }
  if (!attr.referrer) attr.referrer = document.referrer || "";
  if (!attr.first_seen) attr.first_seen = new Date().toISOString();

  const storedFbclid = attr.fbclid;
  const take = (k: keyof Attribution) => {
    const v = q.get(k);
    if (v) (attr as Record<string, unknown>)[k] = v;
  };
  for (const k of [
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_content",
    "utm_term",
    "fbclid",
    "campaign_id",
    "adset_id",
    "ad_id",
  ] as const) {
    take(k);
  }

  if (!attr.lead_id) attr.lead_id = uuid();

  // A new fbclid restarts the click clock and invalidates a held fbc, which
  // encodes the PREVIOUS click id.
  const incomingFbclid = q.get("fbclid");
  if (incomingFbclid && incomingFbclid !== storedFbclid) {
    attr.fbclid_at = Date.now();
    attr.fbc = "";
  } else if (attr.fbclid && !attr.fbclid_at) {
    attr.fbclid_at = Date.now();
  }

  // `_fbp` is normally written by fbevents.js on first load. Minting it here,
  // in Meta's own `fb.1.<ms>.<random>` format, means it exists BEFORE the pixel
  // runs (the pixel adopts an existing cookie rather than overwriting it) and
  // before the application embed freezes its params, so nothing has to wait
  // for the pixel script, which ad blockers and Safari often delay or drop.
  let fbp = readCookie("_fbp");
  if (!fbp) {
    fbp = `fb.1.${Date.now()}.${Math.floor(Math.random() * 1e10)}`;
    writeCookie("_fbp", fbp, 90, true);
  }
  attr.fbp = fbp;

  const fbcCookie = readCookie("_fbc");
  const cookieMatchesClick =
    !!fbcCookie && (!attr.fbclid || fbcCookie.endsWith(`.${attr.fbclid}`));

  if (cookieMatchesClick) {
    attr.fbc = fbcCookie;
  } else if (attr.fbclid) {
    // Rebuild fbc in Meta's documented format AND write the real `_fbc`
    // cookie: fbq('init') reads document.cookie, never our store. This runs
    // at module scope, strictly before the pixel can init. Keep it there.
    attr.fbc = `fb.1.${attr.fbclid_at}.${attr.fbclid}`;
    writeCookie("_fbc", attr.fbc, COOKIE_DAYS, true);
  }

  persist(attr);
  return attr;
}

/* ── module-scope capture: runs on import, before anything inits the pixel ── */

let captured: Attribution = capture();

if (typeof window !== "undefined" && DEBUG) {
  const w = window as unknown as Record<string, unknown>;
  w.__qfDebug = {
    getAttribution,
    recapture(search: string) {
      captured = capture(search);
      return getAttribution();
    },
    reset() {
      try {
        window.localStorage.removeItem(STORE_KEY);
      } catch {
        /* private mode */
      }
      for (const c of [COOKIE_KEY, "_fbc", "_fbp"]) {
        document.cookie = `${c}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/`;
      }
      return "cleared";
    },
  };
   
  console.log("[attr] captured", getAttribution());
}

/** Forces module evaluation from an explicit call site (lib/pixels.ts). */
export function ensureAttribution(): Attribution {
  return getAttribution();
}

/** Current attribution; re-reads Meta cookies to pick up a late _fbp/_fbc. */
export function getAttribution(): Attribution {
  if (typeof window === "undefined") return { ...captured };
  const fbp = readCookie("_fbp");
  const fbc = readCookie("_fbc");
  let changed = false;
  if (fbp && fbp !== captured.fbp) {
    captured.fbp = fbp;
    changed = true;
  }
  if (fbc && fbc !== captured.fbc) {
    captured.fbc = fbc;
    changed = true;
  }
  if (changed) persist(captured);
  return { ...captured };
}
