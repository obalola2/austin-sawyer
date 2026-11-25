import type { Metadata, Viewport } from "next";
import Link from "next/link";
import PageViewOnly from "@/components/PageViewOnly";
import CreamTheme from "@/components/cream/CreamTheme";
import CreamWordmark from "@/components/cream/CreamWordmark";
import SiteFooter from "@/components/cream/SiteFooter";
import { BRAND, LEGAL_ENTITY, SUPPORT_EMAIL } from "@/config/tracking";

// /disclosures: the "Full Disclosures" link in the site footer. A plain page
// on the cream theme. The wording follows the factsheet's own disclosure
// sections (role of the provider, no custody, regulatory status, not an
// offer, hypothetical results incl. the statement required for hypothetical
// performance, risk of loss, no reliance). It quotes NO figure from the
// factsheet. PageView only, noindex.
const UPDATED = "November 23, 2026";

export const metadata: Metadata = {
  title: `Full Disclosures | ${BRAND}`,
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#F6F3EC", width: "device-width", initialScale: 1 };

export default function DisclosuresPage() {
  return (
    <CreamTheme>
      <PageViewOnly />
      <main className="d-legal">
        <div className="d-wrap">
          <CreamWordmark />
          <h1 className="d-h1">Disclosures and risk disclosure statement</h1>
          <p className="d-legal-updated">Last updated {UPDATED}</p>

          <p className="d-legal-callout">
            Past performance, whether actual or simulated, is not a guarantee of future results. All
            trading involves substantial risk of loss and is not suitable for every person. You may
            lose some or all of the capital you commit. Do not commit capital you cannot afford to
            lose.
          </p>

          <section>
            <h2>1. Role of the provider</h2>
            <p>
              {BRAND}, published by {LEGAL_ENTITY}, is a technology provider only. It supplies
              systematic trading logic, the software that executes it, and educational material. It
              is not an investment adviser, asset manager, fund, commodity trading advisor,
              commodity pool operator, broker-dealer, futures commission merchant, introducing
              broker or custodian, and nothing on this site should be read as holding it out as any
              of those.
            </p>
            <p>
              We do not take custody of, hold, receive, control or have access to any client money
              or assets, and we do not exercise discretionary authority over any account. Any
              account remains opened in the client&rsquo;s own name, at a broker of the
              client&rsquo;s own choosing, under the client&rsquo;s sole control. Funds are never
              pooled and can never be withdrawn by us. Every decision to deploy, size, pause, modify
              or discontinue a strategy is the client&rsquo;s alone, and the client bears sole
              responsibility for the outcome of those decisions and for the suitability of any
              instrument used.
            </p>
          </section>

          <section>
            <h2>2. Regulatory status</h2>
            <p>
              We are not registered with, nor authorised, licensed, supervised or approved by, the
              U.S. Securities and Exchange Commission, the Commodity Futures Trading Commission, the
              National Futures Association, FINRA or any other United States federal or state
              regulatory authority. No United States or other authority has passed upon the merits
              of, reviewed, endorsed or approved this site or the strategies described on it.
            </p>
            <p>
              Nothing on this site constitutes investment, legal, tax, accounting or regulatory
              advice, a recommendation to buy, sell or hold any instrument, or an inducement to
              enter into any transaction. We do not provide personalized advice. You should obtain
              independent advice from a licensed professional, and you are responsible for
              determining your own regulatory position and for satisfying yourself that any use of
              the strategies described here is lawful in your jurisdiction.
            </p>
          </section>

          <section>
            <h2>3. Not an offer</h2>
            <p>
              This site is provided for informational and educational purposes. It is not an offer
              to sell, nor a solicitation of an offer to buy, any security, futures contract, swap,
              interest in a pooled vehicle, or any other financial instrument, and it is not
              directed at any person in any jurisdiction where such an offer, solicitation or
              distribution would be unlawful.
            </p>
          </section>

          <section>
            <h2>4. Hypothetical and back-tested results</h2>
            <p>
              Any performance figures presented in our materials, including the factsheet, were not
              achieved with real capital and are not an actual trading record. They are
              reconstructed by applying the strategies&rsquo; rules to historical market data, with
              the benefit of hindsight. No representation is made that any account will or is likely
              to achieve comparable results. The following statement is required in respect of
              hypothetical performance and is given in full:
            </p>
            <p className="d-legal-required">
              HYPOTHETICAL PERFORMANCE RESULTS HAVE MANY INHERENT LIMITATIONS, SOME OF WHICH ARE
              DESCRIBED BELOW. NO REPRESENTATION IS BEING MADE THAT ANY ACCOUNT WILL OR IS LIKELY TO
              ACHIEVE PROFITS OR LOSSES SIMILAR TO THOSE SHOWN. IN FACT, THERE ARE FREQUENTLY SHARP
              DIFFERENCES BETWEEN HYPOTHETICAL PERFORMANCE RESULTS AND THE ACTUAL RESULTS
              SUBSEQUENTLY ACHIEVED BY ANY PARTICULAR TRADING PROGRAM. ONE OF THE LIMITATIONS OF
              HYPOTHETICAL PERFORMANCE RESULTS IS THAT THEY ARE GENERALLY PREPARED WITH THE BENEFIT
              OF HINDSIGHT. IN ADDITION, HYPOTHETICAL TRADING DOES NOT INVOLVE FINANCIAL RISK, AND NO
              HYPOTHETICAL TRADING RECORD CAN COMPLETELY ACCOUNT FOR THE IMPACT OF FINANCIAL RISK IN
              ACTUAL TRADING. FOR EXAMPLE, THE ABILITY TO WITHSTAND LOSSES OR TO ADHERE TO A
              PARTICULAR TRADING PROGRAM IN SPITE OF TRADING LOSSES ARE MATERIAL POINTS WHICH CAN
              ALSO ADVERSELY AFFECT ACTUAL TRADING RESULTS. THERE ARE NUMEROUS OTHER FACTORS RELATED
              TO THE MARKETS IN GENERAL OR TO THE IMPLEMENTATION OF ANY SPECIFIC TRADING PROGRAM
              WHICH CANNOT BE FULLY ACCOUNTED FOR IN THE PREPARATION OF HYPOTHETICAL PERFORMANCE
              RESULTS AND ALL OF WHICH CAN ADVERSELY AFFECT ACTUAL TRADING RESULTS.
            </p>
            <p>
              Back-tested results do not reflect all factors that affect live trading, such as
              liquidity, latency, partial fills, gapping, platform or broker outages, margin calls
              and the pressure of managing an open position. Costs in a back-test are modelled, not
              incurred. Each of these would be expected to make real results worse than hypothetical
              ones. The factsheet sets out the specific limitations of its figures and should be
              read complete, together with its own disclosures.
            </p>
          </section>

          <section>
            <h2>5. Risk of loss</h2>
            <p>
              Trading futures and foreign exchange is leveraged and carries a substantial risk of
              loss. Small market movements produce proportionally larger effects on the account.
              Losses can exceed the amount deposited, and on some instruments and with some brokers
              a client may become liable for more than the initial capital committed. Most traders
              lose money. Systematic strategies can and do sustain extended losing periods, and a
              strategy that performed well in one market regime may fail in another. There is no
              assurance that any strategy will remain executable, remain profitable, or continue to
              be supported.
            </p>
          </section>

          <section>
            <h2>6. No reliance and no liability</h2>
            <p>
              Information on this site is believed accurate at the date shown but is provided as is,
              without warranty of any kind, express or implied, including as to accuracy,
              completeness or fitness for a particular purpose. To the fullest extent permitted by
              law, we accept no liability for any loss, direct or indirect, arising from reliance on
              this site or from any use of the strategies described on it. No forward-looking
              statement, target or projection is made anywhere on this site, and none should be
              inferred.
            </p>
          </section>

          <section>
            <h2>7. Contact</h2>
            <p>
              Questions about these disclosures: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
              This site is not part of Facebook or Meta.
            </p>
          </section>

          <p className="d-legal-back">
            <Link href="/">Back to the training</Link>
          </p>
        </div>
      </main>
      <SiteFooter />
    </CreamTheme>
  );
}
