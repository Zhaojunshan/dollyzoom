"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { formatPrice, formatSignedMoney, formatTime, signedWord } from "@/lib/format.mjs";
import { SIGNAL_DELAY_MINUTES } from "@/lib/site";

type Trade = {
  id: string;
  symbol: string;
  side: "buy" | "sell";
  volume: number;
  openTime: string;
  closeTime: string;
  openPrice: number;
  closePrice: number;
  profit: number;
  commission: number;
  swap: number;
  partialCloses: number;
  net: number;
};

type ActiveSignal = {
  id: string;
  symbol: string;
  side: "buy" | "sell";
  openTime: string;
  openPrice: number;
  sl: number | null;
  tp: number | null;
};

function formatDuration(openTime: string, closeTime: string) {
  const start = Date.parse(openTime);
  const end = Date.parse(closeTime);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return "—";
  const mins = Math.round((end - start) / 60_000);
  if (mins < 60) return `${Math.max(1, mins)}m`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hours < 24) return remMins ? `${hours}h ${remMins}m` : `${hours}h`;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours ? `${days}d ${remHours}h` : `${days}d`;
}

export function DelayedSignalFeed({
  label,
  trades,
  activeSignals = [],
  currency,
  timeZone,
}: {
  label: string | null;
  trades: Trade[];
  activeSignals?: ActiveSignal[];
  currency: string | null;
  timeZone: string | null;
}) {
  const [expanded, setExpanded] = useState(false);

  const recent = useMemo(() => {
    return [...trades]
      .sort((a, b) => Date.parse(b.closeTime) - Date.parse(a.closeTime))
      .slice(0, expanded ? 12 : 6);
  }, [expanded, trades]);

  if (recent.length === 0 && activeSignals.length === 0) return null;

  return (
    <section id="signals" className="panel scroll-mt-28 overflow-hidden sm:scroll-mt-20" aria-labelledby="delayed-signals-heading">
      <div className="flex flex-col gap-4 border-b border-card-border px-4 py-4 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="status-beacon inline-block h-2 w-2 rounded-full bg-positive" aria-hidden="true" />
            <h2 id="delayed-signals-heading" className="text-base font-semibold tracking-[-0.01em] text-foreground">
              1-Hour Delayed Signal Tape
            </h2>
            <span className="badge badge-accent">+{SIGNAL_DELAY_MINUTES}m public delay</span>
            {label ? <span className="badge badge-neutral">{label}</span> : null}
          </div>
          <p className="mt-1 max-w-2xl text-[13px] leading-5 text-muted">
            Most recent completed MT5 automated executions released publicly after a {SIGNAL_DELAY_MINUTES}-minute delay. Inspect entry timing, hold length, and net result after fees.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5 rounded-[6px] border border-card-border bg-accent-soft/65 px-3.5 py-2.5">
          <div className="text-xs leading-4">
            <p className="font-semibold text-foreground">Need zero-delay entries?</p>
            <p className="text-muted">Live alerts &amp; copy execution are member-only.</p>
          </div>
          <Link href="/pricing/" className="btn btn-primary px-3 py-1.5 text-xs">
            View plans →
          </Link>
        </div>
      </div>

      {activeSignals.length > 0 ? (
        <div className="border-b border-card-border bg-accent-soft/35 px-4 py-3.5 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.11em] text-accent">
              Active delayed signals · Opened ≥ {SIGNAL_DELAY_MINUTES}m ago ({activeSignals.length})
            </p>
            <span className="font-mono text-[10.5px] text-muted-soft">Entries &lt; {SIGNAL_DELAY_MINUTES}m withheld</span>
          </div>
          <ul className="mt-2.5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {activeSignals.map((sig) => (
              <li
                key={sig.id}
                className="rounded-[6px] border border-card-border bg-card px-3.5 py-2.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className={`badge ${sig.side === "buy" ? "badge-positive" : "badge-negative"}`}>
                      {sig.side === "buy" ? "Buy" : "Sell"}
                    </span>
                    <span className="font-semibold text-foreground">{sig.symbol}</span>
                  </div>
                  <span className="badge badge-accent">Active +{SIGNAL_DELAY_MINUTES}m</span>
                </div>
                <div className="num mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] text-muted">
                  <span>Entry {formatPrice(sig.openPrice)}</span>
                  <span>SL {sig.sl != null ? formatPrice(sig.sl) : "—"}</span>
                  <span>TP {sig.tp != null ? formatPrice(sig.tp) : "—"}</span>
                </div>
                <p className="num mt-1 text-[10.5px] text-muted-soft">
                  Opened {formatTime(sig.openTime, timeZone)}
                </p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[740px] text-left text-[13.5px]">
          <caption className="sr-only">Recent 1-hour delayed MT5 signal executions</caption>
          <thead className="border-b border-card-border bg-card-subtle font-mono text-[10.5px] uppercase tracking-[0.09em] text-muted-soft">
            <tr>
              <th scope="col" className="px-4 py-2.5 font-medium sm:pl-5">Signal</th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">Lots</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Entry → Exit</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Hold</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Executed ({timeZone ?? "UTC"})</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Release</th>
              <th scope="col" className="px-4 py-2.5 text-right font-medium sm:pr-5">Net P&amp;L</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-card-border">
            {recent.map((trade) => (
              <tr key={trade.id} className="transition-colors duration-100 hover:bg-card-subtle/60">
                <td className="px-4 py-3 sm:pl-5">
                  <div className="flex items-center gap-2">
                    <span className={`badge ${trade.side === "buy" ? "badge-positive" : "badge-negative"}`}>
                      {trade.side === "buy" ? "Buy" : "Sell"}
                    </span>
                    <span className="font-semibold text-foreground">{trade.symbol}</span>
                  </div>
                </td>
                <td className="num px-3 py-3 text-right text-foreground">{formatPrice(trade.volume)}</td>
                <td className="num px-3 py-3 text-[12.5px] text-muted">
                  {formatPrice(trade.openPrice)} → {formatPrice(trade.closePrice)}
                </td>
                <td className="num px-3 py-3 text-[12.5px] text-muted">
                  {formatDuration(trade.openTime, trade.closeTime)}
                </td>
                <td className="num px-3 py-3 text-[12.5px] text-muted">
                  <time dateTime={trade.closeTime}>{formatTime(trade.closeTime, timeZone)}</time>
                </td>
                <td className="px-3 py-3">
                  <span className="badge badge-neutral">Delayed +{SIGNAL_DELAY_MINUTES}m</span>
                </td>
                <td
                  className={`num px-4 py-3 text-right font-semibold sm:pr-5 ${
                    trade.net < 0 ? "text-negative" : trade.net > 0 ? "text-positive" : "text-foreground"
                  }`}
                >
                  <span className="sr-only">{signedWord(trade.net)}</span>
                  {formatSignedMoney(trade.net, currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-card-border md:hidden">
        {recent.map((trade) => (
          <li key={trade.id} className="px-4 py-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className={`badge ${trade.side === "buy" ? "badge-positive" : "badge-negative"}`}>
                  {trade.side === "buy" ? "Buy" : "Sell"}
                </span>
                <span className="font-semibold text-foreground">{trade.symbol}</span>
                <span className="num text-xs text-muted">{formatPrice(trade.volume)} lots</span>
              </div>
              <span
                className={`num text-sm font-semibold ${
                  trade.net < 0 ? "text-negative" : trade.net > 0 ? "text-positive" : "text-foreground"
                }`}
              >
                <span className="sr-only">{signedWord(trade.net)}</span>
                {formatSignedMoney(trade.net, currency)}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
              <span className="num">
                {formatPrice(trade.openPrice)} → {formatPrice(trade.closePrice)} · {formatDuration(trade.openTime, trade.closeTime)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="badge badge-neutral">+{SIGNAL_DELAY_MINUTES}m</span>
                <span className="num text-[11px] text-muted-soft">{formatTime(trade.closeTime, timeZone)}</span>
              </span>
            </div>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-card-border bg-card-subtle/50 px-4 py-3 text-xs sm:px-5">
        <span className="text-muted">
          Showing latest {recent.length} of {trades.length} closed MT5 executions (sorted newest first).
        </span>
        <div className="flex flex-wrap items-center gap-3">
          {trades.length > 6 ? (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="font-mono text-xs font-medium text-accent transition-colors hover:text-accent-hover hover:underline hover:underline-offset-4"
            >
              {expanded ? "Show fewer" : "Expand latest 12"}
            </button>
          ) : null}
          <a
            href="#closed-trades-heading"
            className="font-mono text-xs font-medium text-foreground transition-colors hover:text-accent hover:underline hover:underline-offset-4"
          >
            Full closed book ↓
          </a>
        </div>
      </div>
    </section>
  );
}
