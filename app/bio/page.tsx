import type { Metadata } from "next";
import Analytics, { BIO_CTA_ID } from "@/components/Analytics";
import ApplyButton from "@/components/ApplyButton";
import Footer from "@/components/Footer";
import Wordmark from "@/components/Wordmark";
import { BRAND } from "@/config/tracking";

// /bio: the Instagram-bio landing. The VSL page with NO video: wordmark ·
// headline · subhead · CTA · footer. The CTA opens the SEPARATE bio Typeform
// (NEXT_PUBLIC_TYPEFORM_ID_BIO) with cta_source forced to ig_bio and
// landing_path forced to /bio. Same tracking spine as /, minus every vsl_*
// event. Never indexed.
export const metadata: Metadata = {
  title: `${BRAND} | Apply`,
  robots: { index: false, follow: false },
};

export default function BioPage() {
  return (
    <>
      <Analytics content="bio" />

      <main className="relative flex-1 overflow-hidden">
        <div className="hero-glow" aria-hidden="true" />

        <section className="relative mx-auto flex w-full max-w-[1040px] flex-col items-center px-4 pt-10 pb-16 sm:pt-14 sm:pb-24">
          <div className="flex w-full max-w-[820px] flex-col items-center">
            <Wordmark />

            <h1 className="font-display mt-8 max-w-[22ch] text-center text-[2rem] font-bold leading-[1.1] tracking-[-0.02em] text-text sm:mt-10 sm:text-[2.75rem] md:text-[3.25rem]">
              Trading is hard when you&rsquo;re doing it alone.
            </h1>

            <p className="mt-5 max-w-[46ch] text-center text-[1.0625rem] leading-relaxed text-muted sm:text-lg">
              Apply below and a member of the team will reach out to walk you through how it works.
            </p>
          </div>

          <div id={BIO_CTA_ID} className="mt-9 w-full sm:mt-12">
            <ApplyButton form="bio" />
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
