import type { Metadata } from "next";
import Link from "next/link";

import { LegalDocument } from "@/components/LegalDocument";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Terms",
  description: "Terms for Trade Journal. Not a broker, no profit promise, transparent DEMO labeling, and external subscription scope.",
  alternates: { canonical: "/terms/" },
};

export default function TermsPage() {
  return (
    <LegalDocument title="Terms" updated="December 25, 2026">
      <p>
        These terms apply to Trade Journal at {SITE_URL} (“we”). The site publishes closed-trade records, a 1-hour delayed public signal tape, browser calculators, and subscription plan descriptions. We are not a broker, custodian, or registered investment adviser.
      </p>
      <h2>What the service provides</h2>
      <p>
        The public overview displays static read-only MT5 exports. Published records currently hold two DEMO account snapshots labeled DEMO and unverified. Optional paid signal delivery or managed copy-trading subscriptions, when activated via external onboarding links on <Link href="/pricing/">pricing</Link>, cover technical software delivery and copy-execution management fees only. We never take custody of brokerage funds.
      </p>
      <h2>Not financial advice and no guaranteed returns</h2>
      <p>
        Records shown on this site are self-reported and unaudited. A DEMO label is not an audited funded track record. Leveraged FX and metals trading involves substantial risk of loss. Past results are not indicative of future performance, and every trading or subscription decision remains solely yours.
      </p>
      <h2>Data hygiene and sample mode</h2>
      <p>
        The optional interface sample is fictional and clearly labeled DEMO. Published data files exclude passwords, broker servers, login credentials, session tokens, and open-position tickets. See <Link href="/acceptable-use/">acceptable use</Link>.
      </p>
      <h2>Eligibility and limits</h2>
      <p>
        You must be at least 18 years old and legally permitted to trade leveraged instruments in your jurisdiction. The site is provided as is without warranty of uninterrupted availability or execution parity with any specific broker. To the fullest extent permitted by law, we are not liable for trading losses resulting from reliance on public records, delayed signals, or third-party execution infrastructure.
      </p>
    </LegalDocument>
  );
}
