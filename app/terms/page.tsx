import type { Metadata, Viewport } from "next";
import LegalPage from "@/components/LegalPage";
import { LEGAL_ENTITY, SUPPORT_EMAIL } from "@/config/tracking";

const UPDATED = "October 20, 2026";

export const metadata: Metadata = {
  title: "Terms of Service | QuantFarming",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#F6F3EC", width: "device-width", initialScale: 1 };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service" updated={UPDATED}>
      <p>By using this site you agree to these terms.</p>

      <section>
        <h2>Educational only</h2>
        <p>
          All content, tools, and materials are for general educational and informational purposes
          only. Nothing here is financial, investment, legal, or tax advice, and nothing is a
          recommendation or solicitation to buy or sell any security.
        </p>
      </section>

      <section>
        <h2>No results guaranteed</h2>
        <p>
          Trading involves substantial risk of loss and is not suitable for everyone. Past
          performance does not guarantee future results. Any examples, testimonials, or figures are
          individual experiences and are not typical or promised. You may make less, nothing, or
          lose money. We are not registered financial advisors.
        </p>
      </section>

      <section>
        <h2>Eligibility</h2>
        <p>You must be at least 18 and able to form a binding agreement to use this site.</p>
      </section>

      <section>
        <h2>Our content</h2>
        <p>
          The content on this site is owned by {LEGAL_ENTITY} and may not be copied or redistributed
          without permission.
        </p>
      </section>

      <section>
        <h2>Limitation of liability</h2>
        <p>
          The site is provided &ldquo;as is.&rdquo; To the fullest extent permitted by law,{" "}
          {LEGAL_ENTITY} is not liable for any losses or damages arising from your use of the site
          or reliance on its content.
        </p>
      </section>

      <section>
        <h2>Governing law</h2>
        <p>
          These terms are governed by the laws of the State of Arizona, without regard to
          conflict-of-law rules.
        </p>
      </section>

      <section>
        <h2>Contact</h2>
        <p>
          <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
        </p>
      </section>
    </LegalPage>
  );
}
