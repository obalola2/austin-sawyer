import Link from "next/link";
import ComplianceBar from "./ComplianceBar";
import Footer from "./Footer";
import PageViewOnly from "./PageViewOnly";
import Wordmark from "./Wordmark";

/** Shell for /terms and /privacy. Server component; PageView-only tracking. */
export default function LegalPage({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <PageViewOnly />
      <ComplianceBar />
      <header className="px-4 pt-8 pb-2 text-center">
        <Wordmark />
      </header>
      <main className="legal mx-auto w-full max-w-2xl px-4 pb-16 pt-6 sm:pt-10">
        <h1 className="font-display text-3xl font-bold tracking-tight text-text sm:text-4xl">{title}</h1>
        <p className="mt-2 text-sm text-faint">Last updated {updated}</p>
        <div className="mt-8 space-y-6">{children}</div>
        <p className="mt-12 text-sm">
          <Link href="/" className="link-quiet">
            ← Back to the training
          </Link>
        </p>
      </main>
      <Footer />
    </>
  );
}
