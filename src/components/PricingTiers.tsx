"use client";

import Link from "next/link";
import { useState } from "react";

import {
  COPY_MANAGEMENT_MONTHLY_USD,
  EXTERNAL_LINKS,
  PLANNED_MONTHLY_USD,
  SIGNAL_DELAY_MINUTES,
} from "@/lib/site";

const tiers = [
  {
    id: "public",
    badge: "Public proof",
    badgeClass: "badge-neutral",
    name: "Delayed Audit",
    price: "$0",
    cadence: "always free",
    summary: "Verify execution discipline, drawdown, and net fees before subscribing.",
    featured: false,
    features: [
      `${SIGNAL_DELAY_MINUTES}-minute delayed public MT5 signal tape`,
      "Complete closed-trade history with symbol & result filters",
      "Realized balance curve vs. recorded equity snapshots",
      "Symbol, monthly attribution, and fee-drag breakdown",
      "Free browser position size calculator & local journal",
    ],
  },
  {
    id: "signals",
    badge: "Most popular",
    badgeClass: "badge-accent",
    name: "Real-Time Signals",
    price: `$${PLANNED_MONTHLY_USD}`,
    cadence: "/ month",
    summary: "Zero-delay MT5 entry, stop-loss, and exit alerts for self-directed traders.",
    featured: true,
    features: [
      "Real-time MT5 entry & exit delivery with zero public delay",
      "Exact instrument, direction, stop level, and exit trigger",
      "Contract-aware risk sizing notes for FX & XAUUSD",
      "Private subscriber alert channel & daily desk recap",
      "Cancel anytime via external billing management",
    ],
  },
  {
    id: "copy",
    badge: "Management fee",
    badgeClass: "badge-neutral",
    name: "Managed Copy Trading",
    price: `$${COPY_MANAGEMENT_MONTHLY_USD}`,
    cadence: "/ month",
    summary: "Zero-install cloud MT5 mirror execution scaled to your chosen risk cap.",
    featured: false,
    features: [
      "Zero-install cloud MT5 mirroring — no client EA or VPS needed",
      "Proportional lot scaling calibrated to your stop-loss & equity cap",
      "Includes instant access to the zero-delay private Telegram signal group",
      "Guided broker compatibility check & 1-on-1 cloud onboarding",
      "Cancel anytime via external billing management",
    ],
  },
] as const;

type PricingTiersProps = {
  surface?: "light" | "dark";
};

export function PricingTiers({ surface = "light" }: PricingTiersProps) {
  const [pendingNotice, setPendingNotice] = useState<{ plan: string; message: string } | null>(null);

  function toggleNotice(plan: string, message: string) {
    setPendingNotice((current) => (current?.plan === plan ? null : { plan, message }));
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-5 lg:grid-cols-3 lg:items-stretch">
        {tiers.map((tier) => (
          <article
            key={tier.id}
            className={`panel flex flex-col justify-between overflow-hidden transition-shadow duration-150 hover:shadow-[0_14px_34px_rgba(8,19,38,0.14)] ${
              tier.featured
                ? "border-t-[3px] border-t-gold border-x border-b border-accent/60 shadow-[0_12px_32px_rgba(8,19,38,0.16)]"
                : ""
            }`}
          >
            <div>
              <div
                className={`border-b border-card-border px-5 py-5 sm:px-6 ${
                  tier.featured ? "bg-accent-soft/55" : "bg-card"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`badge ${tier.badgeClass}`}>{tier.badge}</span>
                  {tier.id === "public" ? (
                    <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-muted-soft">
                      +{SIGNAL_DELAY_MINUTES}m lag
                    </span>
                  ) : (
                    <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-positive">
                      Zero delay
                    </span>
                  )}
                </div>
                <h3 className="editorial-title mt-3 text-2xl font-medium text-foreground">{tier.name}</h3>
                <div className="mt-3 flex items-baseline gap-1.5">
                  <span className="num text-3xl font-semibold tracking-tight text-foreground">{tier.price}</span>
                  <span className="font-mono text-xs text-muted">{tier.cadence}</span>
                </div>
                <p className="mt-2.5 min-h-[2.75rem] text-[13.5px] leading-5 text-muted">{tier.summary}</p>
              </div>

              <ul className="space-y-2.5 px-5 py-5 text-[13.5px] leading-5 text-foreground/90 sm:px-6">
                {tier.features.map((item) => (
                  <li key={item} className="grid grid-cols-[1.1rem_1fr] gap-2">
                    <span className="font-mono text-xs font-semibold text-positive" aria-hidden="true">
                      ✓
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border-t border-card-border bg-card-subtle/40 px-5 py-4 sm:px-6">
              {tier.id === "public" ? (
                <Link href="/#signals" className="btn btn-ghost w-full">
                  Inspect delayed tape
                </Link>
              ) : tier.id === "signals" ? (
                EXTERNAL_LINKS.signalSubscription.trim() ? (
                  <a
                    href={EXTERNAL_LINKS.signalSubscription}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-primary w-full"
                  >
                    <span>Subscribe to real-time signals</span>
                    <span aria-hidden="true">→</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    aria-expanded={pendingNotice?.plan === "signals"}
                    onClick={() =>
                      toggleNotice(
                        "signals",
                        "Real-Time Signals external checkout link is being finalized. Audit the 1-hour delayed public tape and full closed-trade ledger on the Overview page while enrollment opens.",
                      )
                    }
                    className="btn btn-primary w-full"
                  >
                    <span>Subscribe to real-time signals</span>
                    <span aria-hidden="true">→</span>
                  </button>
                )
              ) : EXTERNAL_LINKS.copyTrading.trim() ? (
                <div className="space-y-2">
                  <a
                    href={EXTERNAL_LINKS.copyTrading}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-ink w-full"
                  >
                    <span>Start managed copy trading</span>
                    <span aria-hidden="true">→</span>
                  </a>
                  {EXTERNAL_LINKS.telegramDesk.trim() ? (
                    <a
                      href={EXTERNAL_LINKS.telegramDesk}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block text-center font-mono text-[11px] text-muted transition-colors hover:text-accent hover:underline"
                    >
                      Questions first? Message @dollyzoom_desk →
                    </a>
                  ) : null}
                </div>
              ) : (
                <button
                  type="button"
                  aria-expanded={pendingNotice?.plan === "copy"}
                  onClick={() =>
                    toggleNotice(
                      "copy",
                      "Managed Copy Trading external onboarding link is being finalized. Review the closed-trade record, drawdown curves, and fee attribution on the Overview page while onboarding opens.",
                    )
                  }
                  className="btn btn-ink w-full"
                >
                  <span>Start managed copy trading</span>
                  <span aria-hidden="true">→</span>
                </button>
              )}
            </div>
          </article>
        ))}
      </div>

      {pendingNotice ? (
        <div
          role="status"
          className="panel flex flex-wrap items-center justify-between gap-3 border-l-[3px] border-l-gold px-4 py-3 text-xs leading-5 text-foreground shadow-md sm:px-5"
        >
          <p>{pendingNotice.message}</p>
          <button
            type="button"
            onClick={() => setPendingNotice(null)}
            className="shrink-0 font-mono text-[11px] font-medium text-accent hover:underline"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      <p
        className={`text-xs leading-5 ${
          surface === "dark" ? "text-slate-300/85" : "text-muted-soft"
        }`}
      >
        Management and subscription fees cover software signal delivery and technical copy-trading maintenance only. No profit guarantee. Published records on this site currently show unverified DEMO snapshots so anyone can audit execution mechanics first.
      </p>
    </div>
  );
}
