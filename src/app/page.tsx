import type { Metadata } from "next";
import Link from "next/link";

import { CandleBackdrop } from "@/components/CandleBackdrop";
import { DemoButton } from "@/components/DemoButton";
import { Disclosure } from "@/components/Disclosure";
import { OverviewApp } from "@/components/OverviewApp";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: `${SITE_NAME} — closed-trade record`,
  description:
    "See closed-trade results and risk, not signals. The public board shows two DEMO account snapshots. Position sizing is free. The fictional sample stays opt-in and labeled DEMO.",
  keywords: ["closed trade journal", "MT5 trade journal", "position size calculator", "drawdown", "commission and swap"],
  alternates: { canonical: "/" },
};

const guides = [
  {
    index: "01",
    href: "/guide/position-size/",
    title: "Size a position",
    text: "Use your own tick size and tick value. XAUUSD is not a 0.0001 FX pip.",
  },
  {
    index: "02",
    href: "/guide/drawdown/",
    title: "Drawdown is not return",
    text: "Realized P&L drawdown, equity drawdown, and Modified Dietz each need different inputs.",
  },
  {
    index: "03",
    href: "/guide/mt5-journal/",
    title: "An MT5 journal of closed trades",
    text: "A deal is not a finished round turn. Open positions stay off the public table.",
  },
];

const principles = [
  ["01", "Closed trades only", "The public view does not list open positions or a signal feed."],
  ["02", "Free risk math", "The position calculator works now, from the contract terms you type."],
  ["03", "No checkout yet", "Later analytics, if priced, will be described first. Nothing can be paid for here."],
];

export default function HomePage() {
  return (
    <main id="main" className="flex-1">
      <section className="relative overflow-hidden border-b border-card-border bg-background">
        <div className="absolute inset-0 hidden md:block">
          <CandleBackdrop />
        </div>
        <div className="relative mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-[minmax(0,1.3fr)_minmax(18rem,0.7fr)] lg:items-end lg:gap-10">
          <div>
            <p className="kicker">CLOSED RECORDS · NOT LIVE · NOT A BROKER</p>
            <h1 className="editorial-title mt-3 max-w-2xl text-4xl font-medium leading-[1.08] text-foreground sm:text-5xl lg:text-[3.35rem]">
              Read the closed book. See the risk.
            </h1>
            <p className="mt-4 max-w-[62ch] text-[15.5px] leading-7 text-muted">
              {SITE_NAME} keeps a closed-trade record: count, fees, drawdown, and balance, each named for what it actually is. It does not stream quotes, call entries, or promise a profit. The published board currently shows two DEMO account snapshots. Switch between Demo 60171469 and Demo 60071404 to read each closed-trade record and capital curve. Both are unverified demo records, not live performance.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <a href="#records" className="btn btn-primary">
                View closed trades
              </a>
              <Link href="/tools/#size" className="btn btn-ghost">
                Use the free position calculator
              </Link>
              <DemoButton />
            </div>
            <p id="demo-cta-note" className="mt-3 max-w-[62ch] text-xs leading-5 text-muted-soft">
              “View sample” opens a fictional board and keeps a DEMO mark on it. It is not your account and it does not become the published file.
            </p>
            <p className="mt-4 hidden font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted-soft md:block">
              Illustrative chart · Not market data
            </p>
          </div>

          <div className="relative h-32 overflow-hidden rounded-[8px] border border-card-border bg-card md:hidden">
            <CandleBackdrop />
            <p className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#f7f8fa] via-[#f7f8fa]/85 to-transparent px-4 pb-2.5 pt-8 font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted-soft">
              Illustrative chart · Not market data
            </p>
          </div>

          <aside aria-label="Ledger principles" className="panel overflow-hidden">
            <div className="border-b border-card-border bg-card-subtle px-4 py-2.5">
              <p className="font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] text-muted">
                Scope &amp; boundaries
              </p>
            </div>
            <ul className="divide-y divide-card-border text-sm">
              {principles.map(([index, title, text]) => (
                <li key={index} className="grid grid-cols-[1.8rem_1fr] gap-2.5 px-4 py-3.5">
                  <span className="font-mono text-xs font-medium text-accent">{index}</span>
                  <div>
                    <p className="font-semibold text-foreground">{title}</p>
                    <p className="mt-0.5 text-[13px] leading-5 text-muted">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      </section>

      <div id="records" className="mx-auto w-full min-w-0 max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <noscript>
          <p className="panel mb-6 px-4 py-4 text-sm leading-6 text-foreground">
            JavaScript is required to read the static data file. The published records are DEMO snapshots, not a live feed.
          </p>
        </noscript>
        <OverviewApp />
      </div>

      <section className="border-t border-card-border bg-card/60">
        <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-6">
            <h2 className="editorial-title text-2xl font-medium text-foreground sm:text-[1.75rem]">
              Reference notes
            </h2>
            <Link
              href="/guide/"
              className="font-mono text-xs uppercase tracking-[0.1em] text-accent transition-colors hover:text-accent-hover hover:underline hover:underline-offset-4"
            >
              All notes →
            </Link>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {guides.map((guide) => (
              <Link
                key={guide.href}
                href={guide.href}
                className="panel group flex flex-col justify-between p-5 transition-all duration-150 hover:border-card-border-strong hover:shadow-[0_4px_14px_rgba(15,23,42,0.06)]"
              >
                <div>
                  <span className="font-mono text-[11px] font-medium text-muted-soft">NOTE {guide.index}</span>
                  <h3 className="editorial-title mt-2 text-xl font-medium text-foreground transition-colors group-hover:text-accent">
                    {guide.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-muted">{guide.text}</p>
                </div>
                <span className="mt-5 inline-flex items-center gap-1 font-mono text-xs font-medium text-accent">
                  Read note <span className="transition-transform duration-150 group-hover:translate-x-0.5">→</span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
        <div className="panel border-l-[3px] border-l-accent grid gap-6 px-6 py-6 md:grid-cols-[1.45fr_0.85fr] md:items-center sm:px-7 sm:py-7">
          <div>
            <h2 className="editorial-title text-2xl font-medium text-foreground">
              Free tools now. A subscription only if it is built later.
            </h2>
            <p className="mt-2.5 max-w-[64ch] text-sm leading-7 text-muted">
              Start with the closed-trade board, then use the calculator and the local journal to check fees and drawdown. Those stay free and unlocked. A planned subscription would cover analysis that does not exist yet. It would not sell a profit or a copy-trading service.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 md:justify-end">
            <Link href="/tools/#journal" className="btn btn-ghost">
              Open the local journal
            </Link>
            <Link href="/pricing/" className="btn btn-primary">
              Compare free and planned
            </Link>
          </div>
        </div>
      </section>

      <section id="method" className="border-t border-card-border">
        <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <h2 className="editorial-title text-2xl font-medium text-foreground sm:text-[1.75rem]">
              How the figures are defined
            </h2>
            <p className="mt-2.5 text-sm leading-6 text-muted">
              Accounting definitions applied consistently across the public snapshots and the browser-local journal.
            </p>
          </div>
          <div className="divide-y divide-card-border border-t border-card-border text-sm leading-7 text-muted lg:col-span-8 lg:border-t-0">
            <div className="py-4 first:pt-0">
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-foreground">
                01 · Closed round turns
              </p>
              <p className="mt-1.5 max-w-[66ch]">
                One closed trade is a round turn whose volume is fully flat. It is not a single MT5 deal. Partial closes are combined only after the remainder is zero. A position that is still open stays off the public table. Reversing in/out deals are outside this format and are dropped on export. See the{" "}
                <Link href="/guide/mt5-journal/" className="font-medium text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent">
                  MT5 journal note
                </Link>
                .
              </p>
            </div>
            <div className="py-4">
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-foreground">
                02 · Net P&amp;L and cash flows
              </p>
              <p className="mt-1.5 max-w-[66ch]">
                Net P&amp;L is price result plus commission plus swap. Cash flows change balance and are excluded from win rate. With no closed trades, win rate is unknown, not 0%.
              </p>
            </div>
            <div className="py-4 last:pb-0">
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-foreground">
                03 · Balance, equity, and return
              </p>
              <p className="mt-1.5 max-w-[66ch]">
                A realized balance needs a starting balance. Equity drawdown is computed only when at least two equity snapshots are supplied. Deals cannot rebuild mark-to-market equity. Modified Dietz stays unavailable when it cannot be computed. See{" "}
                <Link href="/guide/drawdown/" className="font-medium text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent">
                  drawdown and return
                </Link>
                .
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-6xl px-4 pb-12 sm:px-6">
        <Disclosure />
      </div>
    </main>
  );
}
