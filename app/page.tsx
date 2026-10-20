import Analytics from "@/components/Analytics";
import ApplyButton from "@/components/ApplyButton";
import Footer from "@/components/Footer";
import TrustLine from "@/components/TrustLine";
import VideoPlayer from "@/components/VideoPlayer";
import Wordmark from "@/components/Wordmark";

// The VSL page. Eight blocks, in order, nothing else.
export default function Page() {
  return (
    <>
      <Analytics />

      <main className="relative flex-1 overflow-hidden">
        <div className="hero-glow" aria-hidden="true" />

        {/* The VSL breaks out to 1040px; copy stays on the narrower 820px measure. */}
        <section className="relative mx-auto flex w-full max-w-[1040px] flex-col items-center px-4 pt-10 pb-16 sm:pt-14 sm:pb-24">
          <div className="flex w-full max-w-[820px] flex-col items-center">
            <Wordmark />

            <h1 className="font-display mt-8 max-w-[22ch] text-center text-[2rem] font-bold leading-[1.1] tracking-[-0.02em] text-text sm:mt-10 sm:text-[2.75rem] md:text-[3.25rem]">
              Trading is hard — until the algorithm makes the decisions for you.
            </h1>

            <p className="mt-5 max-w-[46ch] text-center text-[1.0625rem] leading-relaxed text-muted sm:text-lg">
              Watch the free training on the system Sawyer uses to trade the markets without the
              emotion — then apply to work with the team 1-on-1.
            </p>
          </div>

          <div className="mt-9 w-full sm:mt-12">
            <VideoPlayer />
          </div>

          <div className="mt-9 w-full sm:mt-12">
            <ApplyButton source="hero" />
          </div>

          <div className="mt-10 sm:mt-12">
            <TrustLine />
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
