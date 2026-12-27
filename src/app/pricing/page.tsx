import type { Metadata } from "next";
import Link from "next/link";

import { Disclosure } from "@/components/Disclosure";
import { PricingTiers } from "@/components/PricingTiers";
import {
  COPY_MANAGEMENT_MONTHLY_USD,
  PLANNED_MONTHLY_USD,
  SIGNAL_DELAY_MINUTES,
} from "@/lib/site";

export const metadata: Metadata = {
  title: "Subscriptions & Copy Trading",
  description:
    "Compare the free 1-hour delayed public MT5 record against Real-Time Signal Subscriptions and Managed Copy Trading. Transparent monthly management fees with full drawdown disclosure.",
  keywords: [
    "MT5 signal subscription",
    "managed copy trading",
    "automated trading plans",
    "1-hour delayed trade signals",
  ],
  alternates: { canonical: "/pricing/" },
};

const comparisonRows = [
  [
    "Signal release latency",
    `+${SIGNAL_DELAY_MINUTES} min delayed`,
    "Real-time (0 delay)",
    "Automated mirror (0 delay)",
  ],
  [
    "Historical ledger, curves & fee drag",
    "Included",
    "Included",
    "Included",
  ],
  [
    "Entry, stop-loss & exit alert notes",
    "Closed trades only",
    "Instant alert channel",
    "Automatic MT5 execution",
  ],
  [
    "Proportional lot scaling to your risk cap",
    "Manual calculator",
    "Sizing template per setup",
    "Automated risk scaling",
  ],
  [
    "Account custody",
    "None required",
    "Your own broker",
    "Your own broker",
  ],
  [
    "Monthly management / software fee",
    "$0",
    `$${PLANNED_MONTHLY_USD} / month`,
    `$${COPY_MANAGEMENT_MONTHLY_USD} / month`,
  ],
] as const;

const faqs = [
  {
    q: "Why does the public website show signals with a 1-hour delay?",
    a: "The 60-minute public lag allows anyone discovering our track record on X to verify strategy behavior, fill consistency, and net P&L after fees without leaking active live entries ahead of paying subscribers.",
  },
  {
    q: "Do you ever hold my trading funds or ask for withdrawal access?",
    a: "Never. Whether you follow real-time alerts manually or use managed MT5 copy trading, funds remain strictly in your own brokerage account. Subscription fees cover software delivery and technical management only.",
  },
  {
    q: "Why are the published accounts currently labeled DEMO?",
    a: "Transparency comes first. The current public snapshots come from read-only MT5 DEMO exports and are clearly marked DEMO and unverified. We never relabel demo accounts as audited live records or promise future returns.",
  },
];

export default function PricingPage() {
  return (
    <main id="main" className="flex-1">
      <header className="relative overflow-hidden border-b border-navy/25 bg-navy-deep text-white">
        <img
          src="/images/gold-candles.webp"
          alt=""
          aria-hidden="true"
          fetchPriority="high"
          className="absolute inset-0 h-full w-full object-cover object-right opacity-65"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#050d1b]/95 via-[#081326]/86 to-[#081326]/45"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-gold/80 via-accent to-transparent"
        />
        <div className="relative mx-auto max-w-6xl px-4 py-11 sm:px-6 sm:py-14">
          <p className="kicker-gold">REAL-TIME SIGNALS · MANAGED COPY TRADING</p>
          <h1 className="editorial-title mt-2.5 max-w-3xl text-4xl font-medium leading-[1.08] text-white sm:text-[2.85rem]">
            Audit the delayed tape free. Subscribe when the edge speaks for itself.
          </h1>
          <p className="mt-3.5 max-w-[65ch] text-[15.5px] leading-7 text-slate-200/90">
            Every closed trade, commission, swap, and equity drawdown point is open for inspection with a {SIGNAL_DELAY_MINUTES}-minute public lag. Upgrade to zero-delay MT5 signal alerts or hands-free managed copy trading for a flat monthly fee.
          </p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            <Link href="/#signals" className="btn btn-light">
              Inspect 1-hour delayed tape
            </Link>
            <Link href="/tools/#size" className="btn btn-dark-ghost">
              Calculate position risk
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
        <section aria-label="Subscription tiers">
          <PricingTiers />
        </section>

        <section className="mt-12" aria-labelledby="compare-heading">
          <h2 id="compare-heading" className="editorial-title text-2xl font-medium text-foreground">
            Plan comparison
          </h2>
          <div className="panel mt-4 overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <caption className="sr-only">Detailed feature comparison across tiers</caption>
              <thead className="border-b border-card-border bg-card-subtle font-mono text-[10.5px] uppercase tracking-[0.09em] text-muted-soft">
                <tr>
                  <th scope="col" className="px-5 py-3.5 font-medium">Feature</th>
                  <th scope="col" className="px-4 py-3.5 font-medium">Delayed Audit ($0)</th>
                  <th scope="col" className="px-4 py-3.5 font-medium text-accent">Real-Time Signals (${PLANNED_MONTHLY_USD}/mo)</th>
                  <th scope="col" className="px-5 py-3.5 font-medium text-foreground">Managed Copy (${COPY_MANAGEMENT_MONTHLY_USD}/mo)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-card-border bg-card">
                {comparisonRows.map(([feature, freeCol, signalCol, copyCol]) => (
                  <tr key={feature} className="align-top transition-colors hover:bg-card-subtle/50">
                    <th scope="row" className="px-5 py-3.5 font-semibold text-foreground">{feature}</th>
                    <td className="px-4 py-3.5 text-muted">{freeCol}</td>
                    <td className="px-4 py-3.5 font-medium text-foreground">{signalCol}</td>
                    <td className="px-5 py-3.5 font-medium text-foreground">{copyCol}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mt-12" aria-labelledby="faq-heading">
          <h2 id="faq-heading" className="editorial-title text-2xl font-medium text-foreground">
            Before you subscribe
          </h2>
          <div className="mt-4 divide-y divide-card-border border-y border-card-border">
            {faqs.map((item) => (
              <div key={item.q} className="grid gap-2 py-5 md:grid-cols-12 md:gap-8">
                <h3 className="text-sm font-semibold text-foreground md:col-span-5">{item.q}</h3>
                <p className="text-sm leading-6 text-muted md:col-span-7">{item.a}</p>
              </div>
            ))}
          </div>
        </section>

        <div className="mt-10">
          <Disclosure />
        </div>
      </div>
    </main>
  );
}
