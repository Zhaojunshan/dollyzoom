"use client";

import { useMemo, useState } from "react";

import { formatLots, formatMoney, formatPercent, formatPlainPercent, formatSignedMoney, signedWord } from "@/lib/format.mjs";
import { buildPeriodStats } from "@/lib/periodStats.mjs";

type ViewModel = Parameters<typeof buildPeriodStats>[0];
type Granularity = "day" | "week" | "month";

const TABS: { id: Granularity; label: string; unit: string }[] = [
  { id: "day", label: "Daily", unit: "days" },
  { id: "week", label: "Weekly", unit: "weeks" },
  { id: "month", label: "Monthly", unit: "months" },
];

export function PeriodStatsPanel({ model }: { model: ViewModel }) {
  const [granularity, setGranularity] = useState<Granularity>("day");
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const stats = useMemo(() => buildPeriodStats(model, granularity), [model, granularity]);

  if (!stats.available || !stats.totals) {
    return null;
  }

  const { rows, chronologicalRows, totals, currency, zoneLabel } = stats;
  const activeTab = TABS.find((t) => t.id === granularity) ?? TABS[0];
  const hasCashflows = chronologicalRows.some((r) => Math.abs(r.cashflow) > 0);
  const maxAbsPnl = Math.max(1, ...chronologicalRows.map((r) => Math.abs(r.netPnl)));
  const hoveredRow = hoveredKey ? chronologicalRows.find((r) => r.key === hoveredKey) ?? null : null;

  return (
    <section className="panel min-w-0 max-w-full overflow-hidden" aria-labelledby="period-stats-heading">
      {/* Header + Daily / Weekly / Monthly Switcher */}
      <div className="flex flex-col gap-3 border-b border-card-border px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="period-stats-heading" className="text-base font-semibold tracking-[-0.01em] text-foreground">
              Period performance ledger
            </h2>
            <span className="badge badge-neutral">
              {totals.periodCount} {activeTab.unit}
            </span>
            <span className="font-mono text-[11px] text-muted">
              <span className="font-semibold text-positive">{totals.profitablePeriods} green</span>
              {" / "}
              <span className="font-semibold text-negative">{totals.losingPeriods} red</span>
            </span>
          </div>
          <p className="mt-1 text-xs leading-5 text-muted">
            Closed-trade rollups by {activeTab.label.toLowerCase()} period ({zoneLabel}) · Net of commissions &amp; swaps · Closed dip reflects peak-to-trough realized drops inside each period.
          </p>
        </div>

        <div
          className="inline-flex shrink-0 self-start rounded-[6px] border border-card-border bg-card-subtle p-0.5 text-xs sm:self-center"
          role="tablist"
          aria-label="Period granularity"
        >
          {TABS.map((tab) => {
            const active = granularity === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setGranularity(tab.id);
                  setHoveredKey(null);
                }}
                className={`rounded-[5px] px-3 py-1.5 font-medium transition-colors ${
                  active
                    ? "bg-card text-accent shadow-[0_1px_2px_rgba(15,23,42,0.08)]"
                    : "text-muted hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Compact Visual P&L Histogram Pulse Strip */}
      {chronologicalRows.length >= 2 ? (
        <div className="border-b border-card-border bg-card-subtle/45 px-4 py-3 sm:px-5">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
            <span className="uppercase tracking-[0.09em] text-muted-soft">
              {activeTab.label} Net P&amp;L Distribution
            </span>
            {hoveredRow ? (
              <span className="text-foreground">
                <strong className="font-semibold">{hoveredRow.label}</strong>
                {" · "}
                <span className={hoveredRow.netPnl >= 0 ? "font-semibold text-positive" : "font-semibold text-negative"}>
                  {formatSignedMoney(hoveredRow.netPnl, currency)}
                </span>
                {hoveredRow.returnPct != null ? ` (${formatPercent(hoveredRow.returnPct)})` : ""}
                {` · ${hoveredRow.tradeCount} trades`}
              </span>
            ) : (
              <span className="text-muted-soft">Hover bars or rows to inspect each period</span>
            )}
          </div>

          <div className="flex h-16 items-center gap-[3px] rounded-[5px] border border-card-border bg-white px-2.5 py-1.5">
            {chronologicalRows.map((row) => {
              const pctHeight = Math.max(8, Math.round((Math.abs(row.netPnl) / maxAbsPnl) * 100));
              const isPos = row.netPnl >= 0;
              const isHighlighted = hoveredKey === row.key;
              return (
                <button
                  key={row.key}
                  type="button"
                  aria-label={`${row.label}: ${formatSignedMoney(row.netPnl, currency)}`}
                  onMouseEnter={() => setHoveredKey(row.key)}
                  onMouseLeave={() => setHoveredKey(null)}
                  className="group relative flex h-full min-w-[6px] flex-1 flex-col justify-center"
                >
                  <div className="flex h-1/2 items-end justify-center pb-[1px]">
                    {isPos ? (
                      <span
                        className={`block w-full max-w-[26px] rounded-t-[2px] transition-opacity ${
                          isHighlighted ? "bg-positive opacity-100" : "bg-positive/75 group-hover:opacity-100"
                        }`}
                        style={{ height: `${pctHeight}%` }}
                      />
                    ) : null}
                  </div>
                  <div className="h-[1px] w-full bg-card-border" />
                  <div className="flex h-1/2 items-start justify-center pt-[1px]">
                    {!isPos ? (
                      <span
                        className={`block w-full max-w-[26px] rounded-b-[2px] transition-opacity ${
                          isHighlighted ? "bg-negative opacity-100" : "bg-negative/75 group-hover:opacity-100"
                        }`}
                        style={{ height: `${pctHeight}%` }}
                      />
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* High-Density MTDriver-Style Statistics Ledger */}
      <div className="max-h-[420px] overflow-auto">
        <table className="w-full min-w-[780px] text-left text-[13px]">
          <caption className="sr-only">Period trading statistics table</caption>
          <thead className="sticky top-0 z-10 border-b border-card-border bg-card-subtle font-mono text-[10.5px] uppercase tracking-[0.08em] text-muted-soft">
            <tr>
              <th scope="col" className="px-4 py-2.5 font-medium sm:px-5">Period</th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">Lots</th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">Trades</th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">Win rate</th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">Net P&amp;L</th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">Return %</th>
              {hasCashflows ? <th scope="col" className="px-3 py-2.5 text-right font-medium">Cashflow</th> : null}
              <th scope="col" className="px-3 py-2.5 text-right font-medium">Fees</th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">End balance</th>
              <th scope="col" className="px-4 py-2.5 text-right font-medium sm:px-5">Closed dip</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-card-border bg-card">
            {rows.map((row) => {
              const isHighlighted = hoveredKey === row.key;
              const barPct = Math.min(100, Math.round((Math.abs(row.netPnl) / maxAbsPnl) * 100));
              return (
                <tr
                  key={row.key}
                  onMouseEnter={() => setHoveredKey(row.key)}
                  onMouseLeave={() => setHoveredKey(null)}
                  className={`transition-colors ${
                    isHighlighted ? "bg-accent-soft/55" : "hover:bg-card-subtle/50"
                  }`}
                >
                  <th scope="row" className="num whitespace-nowrap px-4 py-2.5 font-semibold text-foreground sm:px-5">
                    {row.label}
                  </th>
                  <td className="num whitespace-nowrap px-3 py-2.5 text-right text-muted">
                    {formatLots(row.lots)}
                  </td>
                  <td className="num whitespace-nowrap px-3 py-2.5 text-right text-foreground">
                    {row.tradeCount}
                  </td>
                  <td className="num whitespace-nowrap px-3 py-2.5 text-right text-foreground">
                    {formatPlainPercent(row.winRate)}
                  </td>
                  <td className="num whitespace-nowrap px-3 py-2.5 text-right">
                    <div className="inline-flex flex-col items-end">
                      <span
                        className={`font-semibold ${
                          row.netPnl > 0 ? "text-positive" : row.netPnl < 0 ? "text-negative" : "text-foreground"
                        }`}
                      >
                        <span className="sr-only">{signedWord(row.netPnl)}</span>
                        {formatSignedMoney(row.netPnl, null)}
                      </span>
                      <span className="mt-1 block h-[3px] w-16 overflow-hidden rounded-full bg-card-subtle">
                        <span
                          className={`block h-full rounded-full ${row.netPnl >= 0 ? "bg-positive/70" : "bg-negative/70"}`}
                          style={{ width: `${barPct}%` }}
                        />
                      </span>
                    </div>
                  </td>
                  <td
                    className={`num whitespace-nowrap px-3 py-2.5 text-right font-medium ${
                      row.returnPct != null && row.returnPct > 0
                        ? "text-positive"
                        : row.returnPct != null && row.returnPct < 0
                          ? "text-negative"
                          : "text-muted"
                    }`}
                  >
                    {formatPercent(row.returnPct)}
                  </td>
                  {hasCashflows ? (
                    <td className="num whitespace-nowrap px-3 py-2.5 text-right text-muted">
                      {Math.abs(row.cashflow) > 0 ? formatSignedMoney(row.cashflow, null) : "0.00"}
                    </td>
                  ) : null}
                  <td className="num whitespace-nowrap px-3 py-2.5 text-right text-muted">
                    {formatSignedMoney(row.fees, null)}
                  </td>
                  <td className="num whitespace-nowrap px-3 py-2.5 text-right font-medium text-foreground">
                    {formatMoney(row.endBalance, null)}
                  </td>
                  <td className="num whitespace-nowrap px-4 py-2.5 text-right text-muted sm:px-5">
                    {row.closedDip < 0 ? (
                      <span className="text-negative">
                        {formatSignedMoney(row.closedDip, null)}
                        {row.closedDipPct != null ? (
                          <span className="ml-1 text-[11px] text-muted-soft">({formatPercent(row.closedDipPct)})</span>
                        ) : null}
                      </span>
                    ) : (
                      <span className="text-muted-soft">0.00</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot className="sticky bottom-0 border-t-2 border-card-border-strong bg-card-subtle font-semibold text-foreground">
            <tr>
              <th scope="row" className="whitespace-nowrap px-4 py-3 font-mono text-xs uppercase tracking-[0.06em] sm:px-5">
                Total ({totals.periodCount} {activeTab.unit})
              </th>
              <td className="num whitespace-nowrap px-3 py-3 text-right">{formatLots(totals.lots)}</td>
              <td className="num whitespace-nowrap px-3 py-3 text-right">{totals.tradeCount}</td>
              <td className="num whitespace-nowrap px-3 py-3 text-right">{formatPlainPercent(totals.winRate)}</td>
              <td
                className={`num whitespace-nowrap px-3 py-3 text-right ${
                  totals.netPnl > 0 ? "text-positive" : totals.netPnl < 0 ? "text-negative" : "text-foreground"
                }`}
              >
                {formatSignedMoney(totals.netPnl, currency)}
              </td>
              <td
                className={`num whitespace-nowrap px-3 py-3 text-right ${
                  totals.returnPct != null && totals.returnPct > 0
                    ? "text-positive"
                    : totals.returnPct != null && totals.returnPct < 0
                      ? "text-negative"
                      : "text-muted"
                }`}
              >
                {formatPercent(totals.returnPct)}
              </td>
              {hasCashflows ? (
                <td className="num whitespace-nowrap px-3 py-3 text-right text-muted">
                  {formatSignedMoney(totals.cashflow, null)}
                </td>
              ) : null}
              <td className="num whitespace-nowrap px-3 py-3 text-right text-muted">
                {formatSignedMoney(totals.fees, null)}
              </td>
              <td className="num whitespace-nowrap px-3 py-3 text-right">
                {formatMoney(totals.endingBalance, currency)}
              </td>
              <td className="num whitespace-nowrap px-4 py-3 text-right text-negative sm:px-5">
                {totals.worstClosedDip < 0 ? formatSignedMoney(totals.worstClosedDip, null) : "0.00"}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
