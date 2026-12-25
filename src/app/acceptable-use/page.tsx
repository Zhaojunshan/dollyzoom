import type { Metadata } from "next";
import Link from "next/link";

import { LegalDocument } from "@/components/LegalDocument";

export const metadata: Metadata = {
  title: "Acceptable use",
  description: "Rules for using Trade Journal records, 1-hour delayed signals, and browser risk calculators responsibly.",
  alternates: { canonical: "/acceptable-use/" },
};

export default function AcceptableUsePage() {
  return (
    <LegalDocument title="Acceptable use" updated="December 25, 2026">
      <p>
        These rules are part of the <Link href="/terms/">terms</Link>.
      </p>
      <h2>Permitted use</h2>
      <ul>
        <li>Audit the public 1-hour delayed signal tape and closed-trade ledger as self-reported, unverified records.</li>
        <li>Use the position calculator with your own broker contract specifications to understand stop-loss risk before trading.</li>
        <li>Share public record links on social platforms such as X with accurate context, including DEMO and risk disclosures.</li>
      </ul>
      <h2>Prohibited use</h2>
      <ul>
        <li>Do not misrepresent published DEMO snapshots or the fictional interface sample as audited live profits or guaranteed returns.</li>
        <li>Do not redistribute paid real-time member alerts or copy-trading feeds publicly without permission.</li>
        <li>Do not submit broker passwords, login numbers, or server credentials anywhere in public files or local exports meant for sharing.</li>
      </ul>
      <h2>Age requirement</h2>
      <p>This website covers leveraged trading records and is intended strictly for adults aged 18 and older.</p>
    </LegalDocument>
  );
}
