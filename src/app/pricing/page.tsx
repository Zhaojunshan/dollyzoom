import type { Metadata } from "next";
import Link from "next/link";

import { Disclosure } from "@/components/Disclosure";
import { PLANNED_MONTHLY_USD } from "@/lib/site";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "The closed-trade overview, position calculator, and local journal are free. A planned analytics subscription is illustrated at $9/month and is not open. This site cannot take payment.",
  keywords: ["trade journal pricing", "free position calculator", "planned analytics subscription"],
  alternates: { canonical: "/pricing/" },
};

const rows = [
  ["Closed-trade overview, filters, and curves", "Free. Shows the published DEMO snapshots.", "Stays free", true],
  ["Position calculator with your own ticks", "Free and working now", "Stays free", true],
  ["Local journal, symbol and month splits, fee drag, CSV", "Free. Stays in the browser.", "Stays free", true],
  ["Comparison across several periods", "Not built", "Planned. Not available now.", false],
  ["A longer risk report and fixed export templates", "Not built", "Planned. Not available now.", false],
  ["Trade signals, copy trading, or order entry", "Not offered", "Not offered", false],
  ["Checkout and login", "None", "Not yet open. No pay button.", false],
] as const;

export default function PricingPage() {
  return (
    <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-12">
      <header className="border-b border-card-border pb-7">
        <p className="kicker">FREE NOW · PRO NOT OPEN</p>
        <h1 className="editorial-title mt-2.5 max-w-3xl text-4xl font-medium leading-[1.1] text-foreground sm:text-[2.75rem]">
          Use it free. Subscribe only later, if at all.
        </h1>
        <p className="mt-3.5 max-w-[65ch] text-[15.5px] leading-7 text-muted">
          What can check closed trades, fees, and position size works now and is not behind a trial wall. If a subscription opens later, it would sell analysis that has not been built. It would not sell a profit promise. ${PLANNED_MONTHLY_USD}/month is an illustration, not a quote, and it cannot be paid here.
        </p>
        <div className="mt-6 flex flex-wrap gap-2.5">
          <Link href="/#records" className="btn btn-primary">
            View closed trades
          </Link>
          <Link href="/tools/#size" className="btn btn-ghost">
            Use the free position calculator
          </Link>
        </div>
      </header>

      <div className="panel mt-8 overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <caption className="sr-only">Free features compared with planned features</caption>
          <thead className="border-b border-card-border bg-card-subtle font-mono text-[11px] uppercase tracking-[0.09em] text-muted-soft">
            <tr>
              <th scope="col" className="px-5 py-3.5 font-medium">
                Capability
              </th>
              <th scope="col" className="px-5 py-3.5 font-medium text-positive">
                Now · Free
              </th>
              <th scope="col" className="px-5 py-3.5 font-medium">
                Planned · ${PLANNED_MONTHLY_USD}/month illustration
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-card-border bg-card">
            {rows.map(([feature, now, later, availableNow]) => (
              <tr key={feature} className="align-top transition-colors hover:bg-card-subtle/50">
                <th scope="row" className="px-5 py-4 font-semibold text-foreground">
                  {feature}
                </th>
                <td className="px-5 py-4 text-foreground">
                  {availableNow ? (
                    <span className="inline-flex items-baseline gap-2">
                      <span className="badge badge-positive shrink-0">Live</span>
                      <span>{now}</span>
                    </span>
                  ) : (
                    <span className="text-muted">{now}</span>
                  )}
                </td>
                <td className="px-5 py-4 text-muted">{later}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="panel mt-6 border-l-[3px] border-l-card-border-strong px-5 py-6 sm:px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="editorial-title text-2xl font-medium text-foreground">Why a later price might exist</h2>
            <p className="mt-2 max-w-[64ch] text-sm leading-7 text-muted">
              The free tools cover one calculation and one local journal. Ongoing comparison and a longer report, if they are built, are the only reason a fee would be discussed. Until then this page only separates what works from what does not. There is no countdown, no subscriber count, and no payment-success state.
            </p>
          </div>
          <button type="button" className="btn btn-ghost shrink-0 opacity-55" disabled>
            Subscriptions are not yet open
          </button>
        </div>
      </section>

      <div className="mt-10">
        <Disclosure />
      </div>
    </main>
  );
}
