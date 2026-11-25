import type { Metadata, Viewport } from "next";
import LegalPage from "@/components/LegalPage";
import { LEGAL_ENTITY, SUPPORT_EMAIL } from "@/config/tracking";

const UPDATED = "October 20, 2026";

export const metadata: Metadata = {
  title: "Privacy Policy | QuantFarming",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#F6F3EC", width: "device-width", initialScale: 1 };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated={UPDATED}>
      <p>
        {LEGAL_ENTITY} (&ldquo;we,&rdquo; &ldquo;us&rdquo;) operates this site.
      </p>

      <section>
        <h2>What we collect</h2>
        <p>
          Information you give us through our application form (name, email, and your answers) and
          basic technical data (pages viewed, referring source, campaign parameters) collected
          through analytics and cookies.
        </p>
      </section>

      <section>
        <h2>How we use it</h2>
        <p>
          To contact you about our programs, respond to your application, operate and improve the
          site, and understand where our audience comes from.
        </p>
      </section>

      <section>
        <h2>Sharing</h2>
        <p>
          We use third-party services to run the site and process submissions (our form provider
          and analytics providers); they handle your data only to provide those services. We do not
          sell your personal information.
        </p>
      </section>

      <section>
        <h2>Your choices</h2>
        <p>
          Email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> to access or delete what
          you&rsquo;ve submitted or to opt out of further contact.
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
