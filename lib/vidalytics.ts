/**
 * Vidalytics embed boot. NO TRACKING HERE — components/VideoPlayer.tsx wires
 * capture-phase media listeners on its own container.
 *
 * The dashboard snippet's `loadScript(base + 'player.min.js', cb)` does not
 * fetch the player (that URL 404s): it resolves which CDN host the embed is
 * allocated to and then invokes the callback. Keep the sequence as shipped.
 */
import { DEBUG } from "@/config/tracking";

export const containerIdFor = (embedId: string) => `vidalytics_embed_${embedId}`;
const loaderBaseFor = (accountId: string, embedId: string) =>
  `https://fast.vidalytics.com/embeds/${accountId}/${embedId}/`;

type VidalyticsLoader = { loadScript: (url: string, cb: () => void) => void };
type VidalyticsEmbed = { run: (containerId: string, customSettings?: unknown) => void };
type VidalyticsWindow = Window & {
  VidalyticsL?: { Loader?: new () => VidalyticsLoader };
  Vidalytics?: { Embed?: new () => VidalyticsEmbed };
  _vidalytics?: { embeds?: Record<string, { destroy?: () => void } | undefined> };
};

// Module scope: survives StrictMode's double-invoke and remounts.
const loaderRequests = new Map<string, Promise<void>>();
const runEmbeds = new Set<string>();

function loadLoaderScript(src: string): Promise<void> {
  const cached = loaderRequests.get(src);
  if (cached) return cached;

  const request = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[data-vidalytics-loader="${src}"]`
    );
    if (existing) {
      if (existing.dataset.loaded === "true") resolve();
      else {
        existing.addEventListener("load", () => resolve(), { once: true });
        existing.addEventListener("error", () => reject(new Error(src)), { once: true });
      }
      return;
    }
    const script = document.createElement("script");
    script.async = true;
    script.src = src;
    script.dataset.vidalyticsLoader = src;
    script.addEventListener("load", () => {
      script.dataset.loaded = "true";
      resolve();
    });
    script.addEventListener("error", () => reject(new Error(src)));
    document.head.appendChild(script);
  });

  loaderRequests.set(src, request);
  return request;
}

function runEmbed(loaderBase: string, containerId: string): void {
  const w = window as VidalyticsWindow;
  if (runEmbeds.has(containerId)) return;

  const LoaderCtor = w.VidalyticsL?.Loader;
  const EmbedCtor = w.Vidalytics?.Embed;
  if (!LoaderCtor || !EmbedCtor) {
     
    console.error("[vsl] Vidalytics loader ran but did not expose Loader/Embed");
    return;
  }

  runEmbeds.add(containerId);
  new LoaderCtor().loadScript(`${loaderBase}player.min.js`, () => {
    new EmbedCtor().run(containerId);
    if (DEBUG) console.log("[vsl] embed run", containerId);
  });
}

/** Boots `embedId` into `#vidalytics_embed_<embedId>`. Returns a cleanup. */
export function mountEmbed(accountId: string, embedId: string): () => void {
  const containerId = containerIdFor(embedId);
  const loaderBase = loaderBaseFor(accountId, embedId);

  let cancelled = false;
  loadLoaderScript(`${loaderBase}loader.min.js`)
    .then(() => {
      if (!cancelled) runEmbed(loaderBase, containerId);
    })
    .catch(() => {
       
      console.error("[vsl] Vidalytics loader failed to load", `${loaderBase}loader.min.js`);
    });

  return () => {
    cancelled = true;
    const embed = (window as VidalyticsWindow)._vidalytics?.embeds?.[containerId];
    if (typeof embed?.destroy === "function") {
      try {
        embed.destroy();
        runEmbeds.delete(containerId);
      } catch {
        /* ignore */
      }
    }
  };
}
