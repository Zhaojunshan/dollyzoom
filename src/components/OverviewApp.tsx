"use client";

import { useEffect, useState } from "react";

import { BreakdownPanel } from "@/components/BreakdownPanel";
import { DelayedSignalFeed } from "@/components/DelayedSignalFeed";
import { MetricGrid } from "@/components/MetricGrid";
import { PerformanceChartPanel } from "@/components/PerformanceChartPanel";
import { PeriodStatsPanel } from "@/components/PeriodStatsPanel";
import { TradeTable } from "@/components/TradeTable";
import { formatAge, formatTime } from "@/lib/format.mjs";
import { fetchPublishedData } from "@/lib/liveFeedClient";
import { buildViewModel } from "@/lib/performanceFeed.mjs";
import { LIVE_FEED_URL, LIVE_POLL_INTERVAL_MS } from "@/lib/site";

const DEMO_KEY = "tj.demo.v1";

type Mode = "pending" | "public" | "demo";
type Phase = "loading" | "error" | "sensitive" | "local-only" | "invalid" | "ready";

const WARNING_TEXT: Record<string, string> = {
  "still-open": "A position was still open and was left off the table",
  "unsupported-inout": "A reversing in/out deal is outside this format and was dropped",
  "volume-mismatch": "Closed volume did not match opened volume, so the position was dropped",
  "credit-ignored": "A credit adjustment was ignored and is not P&L",
  "missing-position-id": "A deal without a position id was dropped",
  "ignored-deal-type": "An unsupported deal type was dropped",
  "mixed-entry-side": "One position mixed entry sides and was dropped",
  "mixed-symbol": "One position mixed symbols and was dropped",
  "bad-deal": "A deal had unreadable fields and was dropped",
  "bad-time": "A time was invalid or out of order and was dropped",
  "ignored-zero-balance": "A zero balance adjustment was ignored",
  "verified-flag-ignored": "A verified flag in the file was ignored",
};

const ACCOUNT: Record<string, string> = {
  unknown: "Account type unknown",
  demo: "Demo account",
  live: "Live, self-reported, not verified",
  contest: "Contest, not verified",
};

const SOURCE: Record<string, string> = {
  unconnected: "Unconnected",
  demo: "Sample data DEMO",
  "manual-static-export": "Manually published snapshot",
  "local-journal": "Local journal",
};

export function OverviewApp() {
  const [mode, setMode] = useState<Mode>("pending");
  const [phase, setPhase] = useState<Phase>("loading");
  const [accounts, setAccounts] = useState<ReturnType<typeof buildViewModel>[]>([]);
  const [accountIndex, setAccountIndex] = useState(0);
  const [setNote, setSetNote] = useState<string | null>(null);
  const [viaLiveApi, setViaLiveApi] = useState(false);
  const model = accounts[accountIndex] ?? null;

  useEffect(() => {
    let cancel = false;
    const apply = () => {
      if (!cancel) setMode(window.localStorage.getItem(DEMO_KEY) === "1" ? "demo" : "public");
    };
    queueMicrotask(apply);
    window.addEventListener("tj-demo", apply);
    return () => {
      cancel = true;
      window.removeEventListener("tj-demo", apply);
    };
  }, []);

  useEffect(() => {
    if (mode === "pending") return;
    let cancel = false;

    const load = async (silent: boolean) => {
      if (!silent) {
        await Promise.resolve();
        if (cancel) return;
        setPhase("loading");
        setAccounts([]);
        setSetNote(null);
      }
      const res = await fetchPublishedData(mode);
      if (cancel) return;
      if (!res.ok) {
        if (!silent) {
          setPhase(
            res.error === "sensitive"
              ? "sensitive"
              : res.error === "local-only"
                ? "local-only"
                : res.error === "invalid"
                  ? "invalid"
                  : "error",
          );
        }
        return;
      }
      const now = Date.now();
      const nextAccounts = res.parsed.accounts.map((item) => buildViewModel(item, now));
      setAccounts(nextAccounts);
      setAccountIndex((current) => (current < nextAccounts.length ? current : 0));
      setSetNote(res.parsed.note);
      setViaLiveApi(res.viaLiveApi);
      setPhase("ready");
    };

    void load(false);

    if (mode === "public" && LIVE_FEED_URL.trim()) {
      const timer = window.setInterval(() => {
        if (document.visibilityState === "visible") {
          void load(true);
        }
      }, LIVE_POLL_INTERVAL_MS);
      return () => {
        cancel = true;
        window.clearInterval(timer);
      };
    }

    return () => {
      cancel = true;
    };
  }, [mode]);

  function setDemo(next: boolean) {
    window.localStorage.setItem(DEMO_KEY, next ? "1" : "0");
    setMode(next ? "demo" : "public");
  }

  return (
    <div className="space-y-5">
      {mode === "demo" ? (
        <div className="notice-warning px-4 py-3.5 text-sm leading-6 sm:px-5" role="status">
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge badge-warning">Sample data DEMO</span>
            <p className="font-semibold text-warning">Fictional demonstration board</p>
          </div>
          <p className="mt-1.5 text-[13.5px]">
            These figures are fictional and only show the interface. They are not your account and not a verified record. Closing the sample returns to the published DEMO snapshots.
          </p>
        </div>
      ) : null}

      {phase === "loading" ? (
        <div className="space-y-4" role="status">
          <div className="panel loading-pulse px-5 py-5">
            <p className="font-mono text-xs uppercase tracking-[0.12em] text-muted-soft">
              Reading the static data file…
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
              {Array.from({ length: 5 }, (_, index) => (
                <div key={index} className="space-y-2">
                  <div className="h-2.5 w-16 rounded bg-card-subtle" />
                  <div className="h-4 w-24 rounded bg-card-subtle" />
                </div>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="panel loading-pulse h-28 px-4 py-4">
                <div className="h-2.5 w-20 rounded bg-card-subtle" />
                <div className="mt-3 h-7 w-28 rounded bg-card-subtle" />
                <div className="mt-4 h-2.5 w-full rounded bg-card-subtle" />
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {phase === "error" ? (
        <p className="notice-danger px-4 py-4 text-sm leading-6" role="alert">
          The public data file could not be read. The page will not switch to the sample, and it will not fill the board with zeros.
        </p>
      ) : null}
      {phase === "sensitive" ? (
        <p className="notice-danger px-4 py-4 text-sm leading-6" role="alert">
          This file contains fields that must not be public, such as positions, a login, or a server. The page refused to show it.
        </p>
      ) : null}
      {phase === "local-only" ? (
        <p className="notice-warning px-4 py-4 text-sm leading-6" role="alert">
          This export is still marked local-only. The public page will not show it. Review it, remove localOnly, then copy it to public/data/performance.json yourself.
        </p>
      ) : null}
      {phase === "invalid" ? (
        <p className="notice-danger px-4 py-4 text-sm leading-6" role="alert">
          The data file is not in a recognized shape, or the sample file is not marked source demo. No performance figures are shown.
        </p>
      ) : null}

      {phase === "ready" && model ? (
        <>
          {accounts.length > 1 ? (
            <div
              className="panel flex flex-col gap-4 px-4 py-4 sm:px-5 lg:flex-row lg:items-center lg:justify-between"
              role="tablist"
              aria-label="Published DEMO accounts"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-foreground">Published MT5 Strategy Tracks</p>
                  <span className="badge badge-warning">DEMO · Unverified</span>
                  {viaLiveApi ? <span className="badge badge-positive">Auto-sync 60s</span> : null}
                </div>
                <p className="mt-1 max-w-xl text-[13px] leading-5 text-muted">
                  Switch between the two published DEMO snapshots to audit each delayed signal tape, balance curve, drawdown profile, and closed-trade book.
                </p>
              </div>
              <div className="grid shrink-0 grid-cols-1 gap-1.5 rounded-[7px] border border-card-border bg-card-subtle p-1 sm:inline-flex sm:flex-nowrap">
                {accounts.map((account, index) => {
                  const selected = index === accountIndex;
                  return (
                    <button
                      key={account.label ?? String(index)}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      className={`flex w-full items-center justify-between gap-3 whitespace-nowrap rounded-[5px] px-3.5 py-2 text-left text-sm transition-all duration-150 sm:w-auto sm:justify-start ${
                        selected
                          ? "bg-card font-semibold text-accent shadow-[0_1px_2px_rgba(15,23,42,0.08)] ring-1 ring-card-border"
                          : "font-medium text-muted hover:text-foreground"
                      }`}
                      onClick={() => setAccountIndex(index)}
                    >
                      <span>{account.label ?? `Account ${index + 1}`}</span>
                      {account.tradeCount != null ? (
                        <span className={`num text-[11px] ${selected ? "text-muted" : "text-muted-soft"}`}>
                          {account.tradeCount} trades
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {mode !== "demo" && model.accountClass === "demo" ? (
            <div className="notice-warning px-4 py-3 text-sm leading-6 sm:px-5" role="status">
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge badge-warning">DEMO</span>
                <p className="font-semibold text-warning">
                  {model.label ?? "This account"} · Unverified static snapshot ({model.timezone ?? "UTC"})
                </p>
              </div>
              <p className="mt-1 text-[13px]">
                {model.label ?? "This account"} is a demo-account snapshot published for strategy verification, not audited live performance. {setNote ?? ""}
              </p>
            </div>
          ) : null}

          <Dashboard key={model.label ?? model.asOf ?? "account"} model={model} />
        </>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-card-border pt-4">
        <p className="text-xs text-muted-soft">
          {mode === "demo"
            ? "Viewing the fictional interface sample stored locally in this browser."
            : "Viewing the published static DEMO MT5 snapshots."}
        </p>
        {mode === "demo" ? (
          <button type="button" className="btn btn-primary" onClick={() => setDemo(false)}>
            Close sample and use the published file
          </button>
        ) : (
          <button type="button" className="btn btn-ghost" onClick={() => setDemo(true)}>
            View interface sample
          </button>
        )}
      </div>
    </div>
  );
}

function Dashboard({ model }: { model: NonNullable<ReturnType<typeof buildViewModel>> }) {
  const freshness =
    model.freshness.kind === "unconnected"
      ? "No as-of time. This is not a delayed quote."
      : model.freshness.kind === "stale"
        ? `This static snapshot is ${formatAge(model.freshness.ageMs)} old. It is an old file, not a delayed quote.`
        : model.freshness.kind === "undated"
          ? "The snapshot has no as-of time, so its age is unknown."
          : model.freshness.kind === "future"
            ? "The as-of time is later than this device's clock."
            : `Static snapshot, ${formatAge(model.freshness.ageMs)} after as-of. Not a live push.`;

  return (
    <div className="space-y-5">
      <DelayedSignalFeed
        label={model.label}
        trades={model.trades}
        activeSignals={model.activeSignals}
        currency={model.currency}
        timeZone={model.timezone}
      />

      <MetricGrid model={model} />

      <section className="panel overflow-hidden" aria-label="Connection status">
        <dl className="grid gap-y-4 divide-card-border px-4 py-4 sm:grid-cols-2 sm:gap-x-6 sm:px-5 lg:grid-cols-5 lg:gap-0 lg:divide-x lg:px-0">
          <StatusItem label="Data" value={SOURCE[model.source] ?? model.source} />
          <StatusItem
            label="Account"
            value={
              model.accountClass === "demo"
                ? `DEMO · ${ACCOUNT.demo}`
                : (ACCOUNT[model.accountClass] ?? "Account type unknown")
            }
          />
          <StatusItem label="As of" value={model.asOf ? formatTime(model.asOf, model.timezone) : "Unknown"} mono />
          <StatusItem label="Currency" value={model.currency ?? "Unknown"} mono />
          <StatusItem label="Time zone" value={model.timezone ?? "Unknown"} mono />
        </dl>
        <div className="border-t border-card-border bg-card-subtle/60 px-4 py-3 text-[13px] leading-6 text-muted sm:px-5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <p>{freshness}</p>
            {model.label ? (
              <p className="font-mono text-xs font-medium text-foreground">Label: {model.label}</p>
            ) : null}
          </div>
          {model.freshnessNote ? <p className="mt-0.5 text-muted-soft">{model.freshnessNote}</p> : null}
          {model.freshness.kind === "stale" ? (
            <p className="notice-warning mt-2.5 px-3 py-2 text-xs" role="status">
              This snapshot is older than 7 days. It is not described as delayed data.
            </p>
          ) : null}
          {model.balanceMismatch != null ? (
            <p className="mt-2.5 rounded-[5px] border border-card-border bg-card px-3 py-2 text-xs leading-5 text-foreground">
              Reconstructed balance and the exported point balance differ by{" "}
              <span className="num font-semibold">{model.balanceMismatch}</span>. Both numbers stay visible. The starting balance, a missing record, or the point reading may not agree.
            </p>
          ) : null}
        </div>
      </section>

      {model.status === "unconnected" ? (
        <p className="panel border-dashed px-4 py-4 text-sm leading-6 text-muted">
          No trading record has been published. Account type, balance, equity, win rate, and the curves are unknown. The tiles use a dash, not a zero.
        </p>
      ) : null}

      <PerformanceChartPanel
        balancePoints={model.balanceSeries.available ? model.balanceSeries.points : []}
        equityPoints={model.equitySeries.points}
        pnlPoints={model.realizedPnlDrawdown.points}
        startingBalance={model.startingBalance}
        maxBalanceDrop={model.balanceSeries.available ? model.balanceSeries.maxDrop : null}
        maxPnlDrawdown={model.realizedPnlDrawdown.available ? model.realizedPnlDrawdown.maxDrawdown : null}
        dietzRate={model.dietz.available ? model.dietz.rate : null}
        currency={model.currency}
        timeZone={model.timezone}
        equitySnapshotsNote={model.equitySnapshotsNote}
        status={model.status}
      />

      <PeriodStatsPanel model={model} />

      {model.warnings.length ? (
        <div className="panel-subtle border-l-2 border-l-warning-bar px-4 py-3.5 text-[13px] leading-6 sm:px-5">
          <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-warning">
            Export filter notes
          </p>
          <ul className="mt-1.5 space-y-1 text-muted">
            {model.warnings.map((warning) => (
              <li key={warning.code} className="flex items-baseline justify-between gap-4">
                <span>{WARNING_TEXT[warning.code] ?? warning.code}</span>
                <span className="num shrink-0 font-medium text-foreground">× {warning.count}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <TradeTable
        trades={model.trades}
        currency={model.currency}
        timeZone={model.timezone}
        empty={
          model.status === "unconnected"
            ? "No closed trades. The file is still unconnected, not an empty real history."
            : "This snapshot has no closed trades. Win rate is therefore unknown."
        }
      />
      <BreakdownPanel view={model} />
    </div>
  );
}

function StatusItem({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="lg:px-5">
      <dt className="font-mono text-[10.5px] font-medium uppercase tracking-[0.1em] text-muted-soft">{label}</dt>
      <dd className={`mt-1 text-sm font-medium leading-5 text-foreground ${mono ? "num" : ""}`}>{value}</dd>
    </div>
  );
}
