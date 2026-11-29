/**
 * Vendor loaders: Meta Pixel + GA4 (live), TikTok + Google Ads (scaffolded,
 * OFF). The ensureAttribution() call at the top of initPixels() is load-
 * bearing: importing lib/attribution runs the synchronous capture that writes
 * the `_fbc` cookie, strictly before fbq('init') reads it.
 */
import { DEBUG, VENDORS } from "@/config/tracking";
import { ensureAttribution } from "./attribution";

let initialised = false;

type FbqFn = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue?: unknown[];
  push?: unknown;
  loaded?: boolean;
  version?: string;
};

function initMetaPixel(pixelId: string, leadId: string): void {
  const w = window as unknown as { fbq?: FbqFn; _fbq?: unknown };

  if (!w.fbq) {
    const fbq = function (...args: unknown[]) {
      if (fbq.callMethod) fbq.callMethod(...args);
      else fbq.queue!.push(args);
    } as FbqFn;
    fbq.queue = [];
    fbq.push = fbq;
    fbq.loaded = true;
    fbq.version = "2.0";
    w.fbq = fbq;
    if (!w._fbq) w._fbq = fbq;

    const s = document.createElement("script");
    s.async = true;
    s.src = "https://connect.facebook.net/en_US/fbevents.js";
    document.head.appendChild(s);
  }

  // external_id = lead_id: the webhook sends the same value hashed via CAPI,
  // which gives Meta one more key to merge the browser and server halves on.
  w.fbq!("init", pixelId, leadId ? { external_id: leadId } : undefined);

  if (DEBUG) {
     
    console.log(
      `[pixel] fbq init ${pixelId} | _fbc at init: ${document.cookie.includes("_fbc=")}`
    );
  }
}

function initGtag(): void {
  const w = window as unknown as {
    dataLayer?: Record<string, unknown>[];
    gtag?: (...args: unknown[]) => void;
  };
  w.dataLayer = w.dataLayer || [];
  if (!w.gtag) {
    w.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      w.dataLayer!.push(arguments as unknown as Record<string, unknown>);
    };
    w.gtag("js", new Date());
  }
}

function loadGtagScript(id: string): void {
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(s);
}

/**
 * Google Tag Manager. The official snippet, minus the inline bootstrap: the
 * dataLayer already exists (initGtag) and the gtm.start event is pushed here
 * before the script loads, which is what the bootstrap does.
 */
function initGtm(containerId: string): void {
  initGtag();
  const w = window as unknown as { dataLayer: Record<string, unknown>[] };
  w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(containerId)}`;
  document.head.appendChild(s);
}

function initGa4(ga4Id: string): void {
  initGtag();
  // send_page_view off. track() owns PageView so it carries an event_id and
  // the same attribution payload as every other event.
  window.gtag!("config", ga4Id, { send_page_view: false });
  loadGtagScript(ga4Id);
}

/** Google Ads conversion tag. SCAFFOLDED, OFF until VENDORS.googleAds.enabled. */
function initGoogleAds(awId: string): void {
  initGtag();
  window.gtag!("config", awId);
  if (!VENDORS.ga4Id) loadGtagScript(awId); // GA4 already loaded gtag.js
}

/** TikTok pixel. SCAFFOLDED, OFF until VENDORS.tiktok.enabled. */
function initTikTok(pixelId: string): void {
  const w = window as unknown as Record<string, unknown>;
  if (w.ttq) return;
  const ttq: Record<string, unknown> & { methods: string[]; _i: Record<string, unknown>; _t: Record<string, number>; _o: Record<string, unknown> } = {
    methods: ["page", "track", "identify", "instances", "debug", "on", "off", "once", "ready", "alias", "group", "enableCookie", "disableCookie"],
    _i: {},
    _t: {},
    _o: {},
  };
  const queue: unknown[][] = [];
  for (const m of ttq.methods) {
    ttq[m] = (...args: unknown[]) => queue.push([m, ...args]);
  }
  (ttq as Record<string, unknown>)._q = queue;
  w.TiktokAnalyticsObject = "ttq";
  w.ttq = ttq;
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${encodeURIComponent(pixelId)}&lib=ttq`;
  document.head.appendChild(s);
  (ttq as unknown as { page: () => void }).page();
}

/** Boots every configured vendor. Idempotent; a missing id skips that vendor. */
export function initPixels(): void {
  if (initialised || typeof window === "undefined") return;
  initialised = true;

  const attr = ensureAttribution(); // _fbc exists now

  const w = window as unknown as { dataLayer?: Record<string, unknown>[] };
  w.dataLayer = w.dataLayer || [];

  if (VENDORS.metaPixelId) initMetaPixel(VENDORS.metaPixelId, attr.lead_id);
  else if (DEBUG) console.warn("[pixel] NEXT_PUBLIC_META_PIXEL_ID unset, Meta pixel not loaded");

  if (VENDORS.ga4Id) initGa4(VENDORS.ga4Id);
  else if (DEBUG) console.warn("[ga4] NEXT_PUBLIC_GA4_ID unset, GA4 not loaded");

  if (VENDORS.gtmId) initGtm(VENDORS.gtmId);

  if (VENDORS.googleAds.enabled && VENDORS.googleAds.id) initGoogleAds(VENDORS.googleAds.id);
  if (VENDORS.tiktok.enabled && VENDORS.tiktok.pixelId) initTikTok(VENDORS.tiktok.pixelId);
}

/**
 * Google Ads conversion for the Lead. SCAFFOLDED, a no-op until the vendor is
 * enabled. Called from the Typeform onSubmit alongside the Meta Lead.
 */
export function googleAdsLeadConversion(transactionId: string): void {
  const { enabled, id, leadLabel } = VENDORS.googleAds;
  if (!enabled || !id || !leadLabel || typeof window.gtag !== "function") return;
  window.gtag("event", "conversion", {
    send_to: `${id}/${leadLabel}`,
    transaction_id: transactionId,
  });
}
