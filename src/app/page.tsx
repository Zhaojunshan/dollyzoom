import type { Metadata } from "next";
import Link from "next/link";

import { CandleBackdrop } from "@/components/CandleBackdrop";
import { Disclosure } from "@/components/Disclosure";
import { HeroTelemetryCard } from "@/components/HeroTelemetryCard";
import { OverviewApp } from "@/components/OverviewApp";
import { PricingTiers } from "@/components/PricingTiers";
import { SubscribeAction } from "@/components/SubscribeAction";
import { EXTERNAL_LINKS, SIGNAL_DELAY_MINUTES, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: `${SITE_NAME} | Automated MT5 Signals & Closed-Trade Record`,
  description:
    "Verify our automated MT5 trading capability through a 1-hour delayed public signal tape, full closed-trade ledger, and drawdown curves. Subscribe for real-time signals or managed copy trading. Published snapshots are DEMO and unverified.",
  keywords: [
    "automated MT5 signals",
    "delayed trade signal feed",
    "MT5 copy trading",
    "closed trade journal",
    "drawdown and fee attribution",
  ],
  alternates: { canonical: "/" },
};

const edgeSteps = [
  {
    step: "01",
    title: "Rule-driven MT5 automation",
    text: "Systematic entries, fixed stop-loss boundaries, and disciplined lot sizing across major FX pairs and XAUUSD with zero emotional override.",
  },
  {
    step: "02",
    title: `${SIGNAL_DELAY_MINUTES}-minute delayed public tape`,
    text: "Completed executions surface publicly after a 1-hour delay so visitors from X can audit real timing, hold length, and fees before paying anything.",
  },
  {
    step: "03",
    title: "Real-time member execution",
    text: "Subscribers choose instant signal alerts for self-directed accounts or managed MT5 copy trading with a transparent monthly management fee.",
  },
];

const guides = [
  {
    index: "01",
    href: "/guide/position-size/",
    title: "Position size & tick math",
    text: "Why XAUUSD is not a 0.0001 FX pip and how lot flooring caps risk.",
  },
  {
    index: "02",
    href: "/guide/drawdown/",
    title: "Drawdown vs. return",
    text: "How realized P&L drawdown, equity snapshots, and Modified Dietz differ.",
  },
  {
    index: "03",
    href: "/guide/mt5-journal/",
    title: "Closed MT5 round turns",
    text: "How partial closes aggregate and why open tickets stay off the ledger.",
  },
];

export default function HomePage() {
  return (
    <main id="main" className="flex-1">
      {/* 1. Asymmetric Split Hero with Live Quant Telemetry Card */}
      <section className="relative overflow-hidden border-b border-card-border bg-background">
        <div className="absolute inset-0 hidden md:block">
          <CandleBackdrop />
        </div>
        <div className="relative mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-12 lg:items-center lg:gap-10">
          <div className="lg:col-span-7">
            <p className="kicker">
              {SIGNAL_DELAY_MINUTES}-MINUTE DELAYED MT5 FEED · AUTOMATED EXECUTION · PUBLIC DEMO PROOF
            </p>
            <h1 className="editorial-title mt-3.5 max-w-2xl text-4xl font-medium leading-[1.06] text-foreground sm:text-5xl lg:text-[3.45rem]">
              Automated MT5 execution. Every closed trade on tape.
            </h1>
            <p className="mt-4 max-w-[56ch] text-[15.5px] leading-7 text-muted">
              Verify our algorithmic trading desk through 1-hour delayed MT5 records, net fees, and drawdown math before subscribing to real-time signals or managed copy trading.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link href="/pricing/" className="btn btn-primary">
                Explore subscription plans →
              </Link>
              <a href="#signals" className="btn btn-ghost">
                View 1-hour delayed tape
              </a>
            </div>
          </div>

          <div className="lg:col-span-5">
            <HeroTelemetryCard />
          </div>
        </div>
      </section>

      {/* 2. Systematic Edge Story — Rule-Separated 3-Column Editorial Band */}
      <section className="border-b border-card-border bg-card">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-14">
          <div className="max-w-2xl">
            <h2 className="editorial-title text-2xl font-medium leading-tight text-foreground sm:text-3xl">
              Systematic discipline first. Paid access only if you trust the numbers.
            </h2>
            <p className="mt-2.5 text-[14.5px] leading-6 text-muted">
              No cropped screenshots and no cherry-picked winners. Every published account shows wins, losses, commissions, swaps, and drawdown side by side.
            </p>
          </div>
          <div className="mt-8 grid gap-6 border-t border-card-border pt-7 lg:grid-cols-3 lg:gap-0 lg:divide-x lg:divide-card-border">
            {edgeSteps.map((item, idx) => (
              <div
                key={item.step}
                className={idx === 0 ? "lg:pr-7" : idx === 1 ? "lg:px-7" : "lg:pl-7"}
              >
                <span className="font-mono text-xs font-semibold text-accent">{item.step}</span>
                <h3 className="mt-2 text-base font-semibold text-foreground">{item.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3 & 4. Interactive 1H Delayed Signal Tape + Complete Closed-Trade Ledger */}
      <div id="records" className="mx-auto w-full min-w-0 max-w-6xl scroll-mt-28 px-4 py-10 sm:scroll-mt-20 sm:px-6 sm:py-12">
        <noscript>
          <p className="panel mb-6 px-4 py-4 text-sm leading-6 text-foreground">
            JavaScript is required to read the static data file. The published records are DEMO snapshots, not a live feed.
          </p>
        </noscript>
        <OverviewApp />
      </div>

      {/* 5. High-Conversion Subscription & Copy-Trading Funnel */}
      <section id="subscribe" className="scroll-mt-28 border-y border-card-border bg-card/75 sm:scroll-mt-20">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <div className="max-w-2xl">
            <p className="kicker">SUBSCRIPTIONS &amp; MANAGED COPY TRADING</p>
            <h2 className="editorial-title mt-2.5 text-3xl font-medium leading-tight text-foreground sm:text-[2.25rem]">
              Start with the delayed tape. Upgrade to real-time execution when ready.
            </h2>
            <p className="mt-3 text-[15px] leading-7 text-muted">
              Choose self-directed zero-delay signal alerts or automated MT5 mirror execution under a clear monthly management fee. Your capital stays in your own broker account.
            </p>
          </div>
          <div className="mt-8">
            <PricingTiers />
          </div>
        </div>
      </section>

      {/* 6. X Recaps, Free Tools & Transparent Methodology */}
      <section id="method" className="mx-auto max-w-6xl scroll-mt-28 px-4 py-12 sm:scroll-mt-20 sm:px-6 sm:py-14">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
          <div className="space-y-4 lg:col-span-5">
            <div className="panel border-l-[3px] border-l-accent p-5 sm:p-6">
              <h2 className="editorial-title text-2xl font-medium text-foreground">
                Follow daily execution recaps on X
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted">
                We post daily closed-trade summaries, equity curve milestones, and risk breakdowns so followers can verify performance over time before joining.
              </p>
              <div className="mt-5 flex flex-wrap gap-2.5">
                <SubscribeAction
                  href={EXTERNAL_LINKS.xProfile}
                  label="Follow on X"
                  variant="ink"
                  pendingMessage="Official X profile link is being linked here. Bookmark dollyzoom.top for daily updated MT5 snapshots."
                />
                <Link href="/tools/#size" className="btn btn-ghost">
                  Free position calculator
                </Link>
              </div>
            </div>

            <div className="panel overflow-hidden">
              <div className="flex items-center justify-between border-b border-card-border bg-card-subtle px-4 py-2.5">
                <p className="font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-muted">
                  Calculation notes
                </p>
                <Link href="/guide/" className="font-mono text-[11px] text-accent hover:underline">
                  All notes →
                </Link>
              </div>
              <ul className="divide-y divide-card-border">
                {guides.map((guide) => (
                  <li key={guide.href}>
                    <Link
                      href={guide.href}
                      className="group flex items-baseline justify-between gap-3 px-4 py-3 transition-colors hover:bg-card-subtle/60"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground group-hover:text-accent">
                          <span className="mr-2 font-mono text-xs text-muted-soft">{guide.index}</span>
                          {guide.title}
                        </p>
                        <p className="mt-0.5 text-xs leading-5 text-muted">{guide.text}</p>
                      </div>
                      <span className="shrink-0 font-mono text-xs text-accent">→</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="lg:col-span-7">
            <h2 className="editorial-title text-2xl font-medium text-foreground sm:text-[1.85rem]">
              How the figures and delay work
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              Every metric on {SITE_NAME} follows strict accounting rules with zero hidden smoothing or simulated fills.
            </p>
            <div className="mt-6 divide-y divide-card-border border-y border-card-border text-sm leading-7 text-muted">
              <div className="py-4">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-foreground">
                  01 · Why a {SIGNAL_DELAY_MINUTES}-minute public delay?
                </p>
                <p className="mt-1.5">
                  Delaying public signal release by 1 hour protects paying members from entry crowding while still allowing anyone to verify exact execution timestamps, price levels, and net results on the public board.
                </p>
              </div>
              <div className="py-4">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-foreground">
                  02 · Closed round turns, commissions &amp; swap
                </p>
                <p className="mt-1.5">
                  One closed trade is a fully flat round turn, not a partial MT5 deal. Net P&amp;L always includes commission and swap. Cash flows change balance and are excluded from win rate. See the{" "}
                  <Link href="/guide/mt5-journal/" className="font-medium text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent">
                    MT5 journal note
                  </Link>
                  .
                </p>
              </div>
              <div className="py-4">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-foreground">
                  03 · Realized balance vs. recorded equity drawdown
                </p>
                <p className="mt-1.5">
                  Realized balance reflects closed trades plus cash flows. Equity drawdown is computed strictly from recorded equity snapshots because closed deals alone cannot reconstruct intra-trade floating equity. See{" "}
                  <Link href="/guide/drawdown/" className="font-medium text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent">
                    drawdown and return
                  </Link>
                  .
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Compliance & Data Status Disclosure */}
      <div className="mx-auto w-full max-w-6xl px-4 pb-12 sm:px-6">
        <Disclosure />
      </div>
    </main>
  );
}
