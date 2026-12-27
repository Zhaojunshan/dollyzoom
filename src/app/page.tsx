import type { Metadata } from "next";
import Link from "next/link";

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
      {/* 1. Institutional Midnight Skyline Hero with Floating White Telemetry Card */}
      <section className="relative overflow-hidden border-b border-navy/20 bg-navy-deep text-white">
        <img
          src="/images/hero-skyline.webp"
          alt=""
          aria-hidden="true"
          fetchPriority="high"
          className="absolute inset-0 h-full w-full object-cover object-[74%_center] sm:object-right"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#050d1b]/95 via-[#07162e]/84 to-[#07162e]/42"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#050d1b]/75 to-transparent"
        />

        <div className="relative mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12 lg:items-center lg:gap-10">
          <div className="lg:col-span-7">
            <p className="kicker-gold">
              {SIGNAL_DELAY_MINUTES}-MINUTE DELAYED MT5 FEED · AUTOMATED EXECUTION · PUBLIC DEMO PROOF
            </p>
            <h1 className="editorial-title mt-3.5 max-w-2xl text-4xl font-medium leading-[1.06] text-white sm:text-5xl lg:text-[3.4rem]">
              Automated MT5 execution. Every closed trade on tape.
            </h1>
            <p className="mt-4 max-w-[54ch] text-[15.5px] leading-7 text-slate-200/90">
              Verify our algorithmic trading desk through 1-hour delayed MT5 records, net fees, and drawdown math before subscribing to real-time signals or managed copy trading.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link href="/pricing/" className="btn btn-light">
                Explore subscription plans →
              </Link>
              <a href="#signals" className="btn btn-dark-ghost">
                View 1-hour delayed tape
              </a>
            </div>
          </div>

          <div className="lg:col-span-5">
            <HeroTelemetryCard />
          </div>
        </div>
      </section>

      {/* 2. Systematic Edge Story + London Quant Desk Editorial Frame */}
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

          <figure className="relative mt-9 overflow-hidden rounded-[8px] border border-card-border bg-navy-deep shadow-[0_6px_22px_rgba(8,19,38,0.08)]">
            <img
              src="/images/desk-london.webp"
              alt="Multi-monitor algorithmic trading desk overlooking the financial district with a physical trade journal on the desk"
              loading="lazy"
              className="h-44 w-full object-cover object-center sm:h-56 lg:h-64"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#050d1b]/88 via-[#050d1b]/20 to-transparent"
            />
            <figcaption className="absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-between gap-2 px-4 py-3.5 sm:px-6">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.13em] text-gold-soft">
                Systematic desk workflow · Read-only MT5 telemetry
              </span>
              <span className="text-xs text-slate-200/90">
                Automated execution paired with transparent closed-trade auditing
              </span>
            </figcaption>
          </figure>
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

      {/* 5. High-Conversion Subscription & Copy-Trading Band (Obsidian & Champagne Gold) */}
      <section
        id="subscribe"
        className="relative scroll-mt-28 overflow-hidden border-y border-navy/25 bg-navy-deep sm:scroll-mt-20"
      >
        <img
          src="/images/gold-candles.webp"
          alt=""
          aria-hidden="true"
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover object-right opacity-70"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#050d1b]/95 via-[#081326]/82 to-[#050d1b]/48"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#050d1b]/90 to-transparent"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-gold/80 via-accent to-transparent"
        />

        <div className="relative mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <div className="max-w-2xl">
            <p className="kicker-gold">SUBSCRIPTIONS &amp; MANAGED COPY TRADING</p>
            <h2 className="editorial-title mt-2.5 text-3xl font-medium leading-tight text-white sm:text-[2.3rem]">
              Start with the delayed tape. Upgrade to real-time execution when ready.
            </h2>
            <p className="mt-3 text-[15px] leading-7 text-slate-200/88">
              Choose self-directed zero-delay signal alerts or automated MT5 mirror execution under a clear monthly management fee. Your capital stays in your own broker account.
            </p>
          </div>
          <div className="mt-8">
            <PricingTiers surface="dark" />
          </div>
        </div>
      </section>

      {/* 6. X Recaps, Global Signal Delivery Infrastructure & Transparent Methodology */}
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
                          <span className="mr-2 font-mono text-[11px] text-muted-soft">{guide.index}</span>
                          {guide.title}
                        </p>
                        <p className="mt-0.5 pl-6 text-xs leading-5 text-muted">{guide.text}</p>
                      </div>
                      <span className="shrink-0 font-mono text-xs text-muted-soft transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-accent">
                        →
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-7">
            <div className="relative overflow-hidden rounded-[8px] border border-card-border bg-navy-deep text-white shadow-[0_6px_22px_rgba(8,19,38,0.1)]">
              <img
                src="/images/global-network.webp"
                alt="Global financial trading network connecting New York, London, Frankfurt, and Asia-Pacific hubs"
                loading="lazy"
                className="h-44 w-full object-cover object-center opacity-85 sm:h-52"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#050d1b]/95 via-[#050d1b]/55 to-[#050d1b]/15"
              />
              <div className="relative -mt-20 px-5 pb-5 pt-6 sm:px-6">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.13em] text-gold-soft">
                  Global edge delivery · Cloudflare Workers
                </p>
                <h3 className="editorial-title mt-1.5 text-xl font-medium text-white sm:text-2xl">
                  Server-enforced 60m public delay. Zero-delay member routing.
                </h3>
                <p className="mt-2 text-xs leading-5 text-slate-200/88 sm:text-[13px]">
                  Read-only MT5 listeners dispatch entries to our edge API across global regions. Paying subscribers receive alerts immediately while this public portal enforces a strict 60-minute lag before publication.
                </p>
              </div>
            </div>

            <div className="panel p-5 sm:p-6">
              <h3 className="editorial-title text-xl font-medium text-foreground">
                How our published records are audited
              </h3>
              <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="rounded-[6px] border border-card-border bg-card-subtle/50 p-3.5">
                  <dt className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-foreground">
                    1. Net after real costs
                  </dt>
                  <dd className="mt-1 text-xs leading-5 text-muted">
                    Every published P&amp;L line includes broker commission and overnight swap. Gross price movement alone is never shown as net return.
                  </dd>
                </div>
                <div className="rounded-[6px] border border-card-border bg-card-subtle/50 p-3.5">
                  <dt className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-foreground">
                    2. Zero credential exposure
                  </dt>
                  <dd className="mt-1 text-xs leading-5 text-muted">
                    Exports are read-only snapshots with logins, broker servers, passwords, and active live tickets stripped before reaching the web.
                  </dd>
                </div>
                <div className="rounded-[6px] border border-card-border bg-card-subtle/50 p-3.5">
                  <dt className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-foreground">
                    3. Honest DEMO labeling
                  </dt>
                  <dd className="mt-1 text-xs leading-5 text-muted">
                    Current public feeds come from MT5 DEMO accounts and remain explicitly marked DEMO and self-reported. We never disguise demo records as audited live funds.
                  </dd>
                </div>
                <div className="rounded-[6px] border border-card-border bg-card-subtle/50 p-3.5">
                  <dt className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-foreground">
                    4. Your capital stays yours
                  </dt>
                  <dd className="mt-1 text-xs leading-5 text-muted">
                    Whether you subscribe to real-time alerts or managed copy trading, funds remain in your own brokerage account at all times.
                  </dd>
                </div>
              </dl>
            </div>
            <Disclosure />
          </div>
        </div>
      </section>
    </main>
  );
}
