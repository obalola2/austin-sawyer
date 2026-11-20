import Link from "next/link";
import { LEGAL_ENTITY } from "@/config/tracking";

/** `riskLine`: one extra sentence after the risk-of-loss line (/webinar). */
export default function Footer({ riskLine }: { riskLine?: string }) {
  return (
    <footer className="border-t border-line px-4 py-10 sm:py-12">
      <div className="mx-auto max-w-2xl text-center">
        <nav aria-label="Legal" className="flex items-center justify-center gap-4 text-sm text-muted">
          <Link href="/terms" className="link-quiet">
            Terms
          </Link>
          <span aria-hidden="true" className="text-faint">
            ·
          </span>
          <Link href="/privacy" className="link-quiet">
            Privacy
          </Link>
        </nav>
        <p className="mt-6 text-[12px] leading-relaxed text-faint">
          {LEGAL_ENTITY}. Educational content only. Not financial advice, and not a
          recommendation to buy or sell any security. Trading involves substantial risk of loss.
          {riskLine ? ` ${riskLine}` : null} Past performance does not guarantee future results. Results are not typical.
        </p>
      </div>
    </footer>
  );
}
