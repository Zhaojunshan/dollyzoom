"use client";

import { useEffect, useState } from "react";

import { formatPlainPercent, formatSignedMoney, formatTime } from "@/lib/format.mjs";
import { buildViewModel, parsePublished } from "@/lib/performanceFeed.mjs";
import { browserPublicPath, SIGNAL_DELAY_MINUTES } from "@/lib/site";

type AccountView = ReturnType<typeof buildViewModel>;

export function HeroTelemetryCard() {
  const [accounts, setAccounts] = useState<AccountView[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancel = false;
    (async () => {
      try {
        const feedRes = await fetch(browserPublicPath("/data/feed.json"), { cache: "no-store" });
        if (!feedRes.ok) return;
        const feed = await feedRes.json();
        if (typeof feed.performancePath !== "string" || !feed.performancePath.startsWith("/")) return;
        const dataRes = await fetch(browserPublicPath(feed.performancePath), { cache: "no-store" });
        if (!dataRes.ok) return;
        const parsed = parsePublished(await dataRes.json());
        if (cancel || !parsed.ok) return;
        const now = Date.now();
        setAccounts(parsed.accounts.map((item) => buildViewModel(item, now)));
      } catch {
        // Keep calm fallback state if snapshot is unreachable
      } finally {
        if (!cancel) setReady(true);
      }
    })();
    return () => {
      cancel = true;
    };
  }, []);

  const totalTrades = accounts.reduce((sum, item) => sum + (item.tradeCount ?? 0), 0);
  const latestAsOf = accounts
    .map((item) => item.asOf)
    .filter((value): value is string => Boolean(value))
    .sort()
    .at(-1);

  return (
    <aside aria-label="Automated desk telemetry" className="panel overflow-hidden shadow-[0_6px_24px_rgba(15,23,42,0.06)]">
      <div className="flex items-center justify-between gap-2 border-b border-card-border bg-card-subtle px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="status-beacon inline-block h-2 w-2 shrink-0 rounded-full bg-positive" aria-hidden="true" />
          <p className="truncate font-mono text-[10px] font-semibold uppercase tracking-[0.11em] text-foreground sm:text-[10.5px]">
            MT5 automated desk
          </p>
        </div>
        <span className="badge badge-warning shrink-0 whitespace-nowrap">DEMO · {SIGNAL_DELAY_MINUTES}m delay</span>
      </div>

      <div className="grid grid-cols-2 divide-x divide-card-border border-b border-card-border">
        <div className="px-4 py-3.5">
          <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted-soft">Published round turns</p>
          <p className="num mt-1 text-2xl font-semibold text-foreground">
            {ready && totalTrades > 0 ? totalTrades.toLocaleString("en-US") : "—"}
          </p>
          <p className="mt-0.5 text-[11.5px] text-muted">Across {accounts.length || 2} MT5 DEMO feeds</p>
        </div>
        <div className="px-4 py-3.5">
          <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted-soft">Public feed latency</p>
          <p className="num mt-1 text-2xl font-semibold text-accent">{SIGNAL_DELAY_MINUTES} min</p>
          <p className="mt-0.5 text-[11.5px] text-muted">Real-time reserved for members</p>
        </div>
      </div>

      <div className="divide-y divide-card-border">
        {!ready ? (
          <div className="loading-pulse space-y-2.5 px-4 py-4">
            <div className="h-4 w-3/4 rounded bg-card-subtle" />
            <div className="h-4 w-2/3 rounded bg-card-subtle" />
          </div>
        ) : accounts.length > 0 ? (
          accounts.map((account) => (
            <a
              key={account.label ?? "account"}
              href="#records"
              className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-card-subtle/70"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">{account.label ?? "DEMO account"}</p>
                <p className="num mt-0.5 text-[11.5px] text-muted">
                  {account.tradeCount ?? 0} closed · Win {formatPlainPercent(account.winRate)}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p
                  className={`num text-sm font-semibold ${
                    account.netPnl != null && account.netPnl < 0
                      ? "text-negative"
                      : account.netPnl != null && account.netPnl > 0
                        ? "text-positive"
                        : "text-foreground"
                  }`}
                >
                  {formatSignedMoney(account.netPnl, account.currency)}
                </p>
                <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-muted-soft">Net after fees</p>
              </div>
            </a>
          ))
        ) : (
          <p className="px-4 py-4 text-xs leading-5 text-muted">
            Static DEMO snapshots load below with closed trades, fees, and equity drawdown.
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-card-border bg-card-subtle/60 px-4 py-2.5 text-[11.5px]">
        <span className="num text-muted-soft">
          {latestAsOf ? `Snapshot ${formatTime(latestAsOf, "UTC")}` : "Read-only MT5 export"}
        </span>
        <a
          href="#signals"
          className="font-mono text-[11px] font-medium text-accent transition-colors hover:text-accent-hover hover:underline hover:underline-offset-4"
        >
          Open delayed tape →
        </a>
      </div>
    </aside>
  );
}
