import Link from "next/link";
import CreamTheme from "./cream/CreamTheme";
import CreamWordmark from "./cream/CreamWordmark";
import SiteFooter from "./cream/SiteFooter";
import PageViewOnly from "./PageViewOnly";

/**
 * Shell for /terms and /privacy, on the cream theme (same wordmark,
 * typography and footer as /). Server component; PageView-only tracking.
 */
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
    <CreamTheme>
      <PageViewOnly />
      <main className="d-legal">
        <div className="d-wrap">
          <CreamWordmark />
          <h1 className="d-h1">{title}</h1>
          <p className="d-legal-updated">Last updated {updated}</p>
          {children}
          <p className="d-legal-back">
            <Link href="/">Back to the training</Link>
          </p>
        </div>
      </main>
      <SiteFooter />
    </CreamTheme>
  );
}
