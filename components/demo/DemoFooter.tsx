import Link from "next/link";
import { DEMO } from "@/data/demo";
import DemoWordmark from "./DemoWordmark";

/** Footer for /demo, /demo/thank-you and /disclosures. Copy: data/demo.ts. */
export default function DemoFooter() {
  const { footer } = DEMO;
  return (
    <footer className="d-footer">
      <div className="d-wrap">
        <div className="d-footer-top">
          <div>
            <DemoWordmark />
            <p className="d-footer-pub">{footer.publishedBy}</p>
          </div>
          <nav aria-label="Legal" className="d-footer-links">
            {footer.links.map((l) => (
              <Link key={l.href} href={l.href}>
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="d-footer-legal">
          <p>
            <strong>Performance.</strong> {footer.performance}{" "}
            <Link href="/disclosures">See full disclosures</Link>.
          </p>
          <p>
            <strong>General.</strong> {footer.general}
          </p>
          <p>{footer.meta}</p>
        </div>
      </div>
    </footer>
  );
}
