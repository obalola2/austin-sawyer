import Link from "next/link";
import { HOME } from "@/data/home";
import CreamWordmark from "./CreamWordmark";

/** Footer for every cream-theme page. Copy: data/home.ts `footer`. */
export default function SiteFooter() {
  const { footer } = HOME;
  return (
    <footer className="d-footer">
      <div className="d-wrap">
        <div className="d-footer-top">
          <div>
            <CreamWordmark />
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
          {footer.disclosures.map((p) => (
            <p key={p.label}>
              <strong>{p.label}.</strong> {p.body}
            </p>
          ))}
          <p>{footer.meta}</p>
        </div>
      </div>
    </footer>
  );
}
