import type { Metadata } from "next";
import ComplianceBar from "@/components/ComplianceBar";
import Footer from "@/components/Footer";
import Wordmark from "@/components/Wordmark";

// STATIC FALLBACK ONLY. Nothing redirects here: the Typeform popup shows its
// native ending screen and the browser Lead fires from onSubmit
// (lib/typeform.ts). This page mounts NO analytics and fires NOTHING — it
// exists in case a Typeform ending is ever pointed at it. Never indexed.
export const metadata: Metadata = {
  title: "Application received | QuantFarming",
  robots: { index: false, follow: false },
};

export default function ThankYouPage() {
  return (
    <>
      <ComplianceBar />
      <main className="relative flex-1 overflow-hidden">
        <div className="hero-glow" aria-hidden="true" />
        <section className="relative mx-auto flex w-full max-w-2xl flex-col items-center px-4 pt-10 pb-20 text-center sm:pt-14 sm:pb-28">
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
            Application received — our team will reach out shortly.
          </h1>
          <p className="mt-5 max-w-[44ch] text-muted">
            Every application is reviewed individually. Keep an eye on your inbox and your phone — the
            call may come from a number you don&rsquo;t recognize.
          </p>
        </section>
      </main>
      <Footer />
    </>
  );
}
