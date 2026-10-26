import type { Metadata } from "next";
import Footer from "@/components/Footer";
import PageViewOnly from "@/components/PageViewOnly";
import VideoPlayer from "@/components/VideoPlayer";
import Wordmark from "@/components/Wordmark";

// Confirmation for the /bio form. The bio popup's onSubmit (lib/typeform.ts)
// fires the browser Lead, then redirects the top window here. The Lead is
// NOT fired again: this page mounts PageView only, plus the VSL (same
// Vidalytics ids as /) so a bio applicant who skipped the video can watch it
// now; vsl_play / vsl_watch_* fire from the player if they do. No
// ViewContent, no cta_click. Never indexed.
export const metadata: Metadata = {
  title: "Application received | QuantFarming",
  robots: { index: false, follow: false },
};

export default function BioThankYouPage() {
  return (
    <>
      <PageViewOnly />

      <main className="relative flex-1 overflow-hidden">
        <div className="hero-glow" aria-hidden="true" />
        <section className="relative mx-auto flex w-full max-w-[1040px] flex-col items-center px-4 pt-10 pb-16 text-center sm:pt-14 sm:pb-24">
          <div className="flex w-full max-w-2xl flex-col items-center">
            <Wordmark />
            <div
              aria-hidden="true"
              className="mt-10 grid h-14 w-14 place-items-center rounded-full border border-line-2 bg-surface text-accent"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </div>
            <h1 className="font-display mt-6 max-w-[20ch] text-[2rem] font-bold leading-[1.1] tracking-[-0.02em] text-text sm:text-[2.5rem]">
              Application received. Our team will reach out shortly.
            </h1>
            <p className="mt-5 max-w-[44ch] text-muted">
              While you wait, here&rsquo;s how the system works:
            </p>
          </div>

          <div className="mt-9 w-full sm:mt-12">
            <VideoPlayer />
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
