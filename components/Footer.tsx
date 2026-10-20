import Link from "next/link";
import { LEGAL_ENTITY } from "@/config/tracking";

export default function Footer() {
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
          © 2026 {LEGAL_ENTITY}. All content on this site is for general
          educational and informational purposes only and is not financial, investment, legal, or
          tax advice, nor a recommendation or solicitation to buy or sell any security. Trading
          involves substantial risk of loss and is not suitable for everyone. Past performance does
          not guarantee future results. Any examples, testimonials, or figures are individual
          experiences and are not typical or promised — you may make less, nothing, or lose money.
          {" "}{LEGAL_ENTITY} is not a registered financial advisor.
        </p>
      </div>
    </footer>
  );
}
