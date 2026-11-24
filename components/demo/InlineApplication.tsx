"use client";

// The Typeform embedded INLINE in the /demo Step 2 card. The only place the
// demo form is mounted (lib/typeform.ts mountInlineApplication).
//
// The hidden fields are frozen into the iframe URL at mount, so the mount is
// held back until (a) the card is near the viewport and (b) the Meta `_fbp`
// cookie exists or 2.5s have passed. A first-time visitor has no `_fbp` until
// the pixel script has run; mounting on first paint would send every such
// application to the webhook without it.
//
// With NEXT_PUBLIC_TYPEFORM_ID_DEMO unset the column shows `unsetNotice`
// instead of an empty box.

import { useEffect, useRef } from "react";
import { APPLICATION_FORMS, VENDORS } from "@/config/tracking";
import { mountInlineApplication } from "@/lib/typeform";

const FBP_WAIT_MS = 2500;

function whenFbpReady(): Promise<void> {
  if (!VENDORS.metaPixelId) return Promise.resolve();
  return new Promise((resolve) => {
    const t0 = Date.now();
    const check = () => {
      if (document.cookie.includes("_fbp=") || Date.now() - t0 >= FBP_WAIT_MS) resolve();
      else window.setTimeout(check, 100);
    };
    check();
  });
}

export default function InlineApplication({ unsetNotice }: { unsetNotice: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const configured = APPLICATION_FORMS.demo.typeformId !== "";

  useEffect(() => {
    const el = ref.current;
    if (!el || !configured) return;

    let cancelled = false;
    let unmount: (() => void) | null = null;

    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        void whenFbpReady().then(() => {
          if (cancelled) return;
          unmount = mountInlineApplication("demo", el);
          el.dataset.formReady = "demo";
        });
      },
      { rootMargin: "800px 0px" }
    );
    io.observe(el);

    return () => {
      cancelled = true;
      io.disconnect();
      unmount?.();
    };
  }, [configured]);

  if (!configured) {
    return (
      <div className="d-form d-form--unset" data-demo-form="unset">
        <p>{unsetNotice}</p>
      </div>
    );
  }

  return <div ref={ref} className="d-form" data-demo-form="inline" />;
}
