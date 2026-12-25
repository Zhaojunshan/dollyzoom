import { formatMoney, formatPercent, formatPlainPercent, formatSignedMoney, signedWord } from "@/lib/format.mjs";

type Model = {
  currency: string | null;
  tradeCount: number | null;
  wins: number | null;
  losses: number | null;
  flats: number | null;
  winRate: number | null;
  netPnl: number | null;
  fees: number | null;
  cashflowNet: number | null;
  pointBalance: number | null;
  pointEquity: number | null;
  reconstructedBalance: number | null;
  realizedPnlDrawdown: { available: boolean; maxDrawdown: number | null; peak: number | null; reason?: string | null; label: string };
  equitySeries: { drawdown: number | null; drawdownPeak: number | null; drawdownReason: string | null; label: string };
  dietz: { available: boolean; rate: number | null; reason: string | null };
};

const REASONS: Record<string, string> = {
  unconnected: "No record has been published",
  "missing-starting-balance": "No starting balance",
  "missing-time": "A time is missing",
  "no-equity-snapshots": "No equity snapshots",
  "single-snapshot": "Only one equity reading",
  "no-closed-trades": "No closed trades",
  "non-positive-period": "The time span is not positive",
  "non-positive-capital": "The capital denominator is not positive",
};

function reasonText(code: string | null) {
  if (!code) return "Unavailable";
  return REASONS[code] ?? "Unavailable";
}

function ratio(drop: number | null, peak: number | null) {
  if (drop == null || peak == null || !(peak > 0)) return null;
  return drop / peak;
}

function toneClass(tone: number | null | undefined) {
  if (tone == null) return "text-foreground";
  if (tone < 0) return "text-negative";
  if (tone > 0) return "text-positive";
  return "text-foreground";
}

function accentBarClass(tone: number | null | undefined) {
  if (tone == null || tone === 0) return "border-t-accent";
  return tone > 0 ? "border-t-positive" : "border-t-negative";
}

export function MetricGrid({ model }: { model: Model }) {
  const currency = model.currency;
  const totalTrades = model.tradeCount ?? 0;
  const winPct = totalTrades > 0 ? ((model.wins ?? 0) / totalTrades) * 100 : 0;
  const flatPct = totalTrades > 0 ? ((model.flats ?? 0) / totalTrades) * 100 : 0;
  const lossPct = totalTrades > 0 ? ((model.losses ?? 0) / totalTrades) * 100 : 0;

  const primaryCards = [
    {
      label: "Net P&L",
      value: formatSignedMoney(model.netPnl, currency),
      word: signedWord(model.netPnl),
      note: "Price result + commission + swap",
      tone: model.netPnl,
      topRule: accentBarClass(model.netPnl),
    },
    {
      label: "Realized balance",
      value: formatMoney(model.reconstructedBalance, currency),
      word: undefined,
      note: "Needs a starting balance. Stays blank when unknown.",
      tone: undefined,
      topRule: "border-t-accent",
    },
    {
      label: "Win rate",
      value: formatPlainPercent(model.winRate),
      word: undefined,
      note: "A win is net P&L above zero. Unknown when there are no trades.",
      tone: undefined,
      topRule: "border-t-foreground",
      showDistribution: totalTrades > 0,
    },
    {
      label: "Equity drawdown",
      value: formatSignedMoney(model.equitySeries.drawdown, currency),
      word: signedWord(model.equitySeries.drawdown),
      note:
        model.equitySeries.drawdown == null
          ? `${reasonText(model.equitySeries.drawdownReason)}. Deals cannot stand in for it.`
          : `Snapshots only, ${formatPercent(ratio(model.equitySeries.drawdown, model.equitySeries.drawdownPeak))} from the snapshot peak. The path between snapshots is unknown.`,
      tone: model.equitySeries.drawdown,
      topRule: model.equitySeries.drawdown != null && model.equitySeries.drawdown < 0 ? "border-t-negative" : "border-t-card-border-strong",
    },
  ];

  const secondaryCards = [
    {
      label: "Closed trades",
      value: model.tradeCount == null ? "—" : String(model.tradeCount),
      word: undefined,
      note: model.tradeCount == null ? "Unknown, not zero" : `${model.wins ?? 0} wins · ${model.losses ?? 0} losses · ${model.flats ?? 0} flat`,
      tone: undefined,
    },
    {
      label: "Fees",
      value: formatSignedMoney(model.fees, currency),
      word: signedWord(model.fees),
      note: "Already inside net P&L. Shown again so the cost is visible.",
      tone: model.fees,
    },
    {
      label: "Cash flows",
      value: formatSignedMoney(model.cashflowNet, currency),
      word: model.cashflowNet == null ? "Unknown" : "Not P&L",
      note: "Deposits positive, withdrawals negative. Excluded from win rate.",
      tone: undefined,
    },
    {
      label: "Point balance / equity",
      value:
        model.pointBalance == null && model.pointEquity == null
          ? "—"
          : `${formatMoney(model.pointBalance, currency)} / ${formatMoney(model.pointEquity, currency)}`,
      word: undefined,
      note: "One reading at export time. Equity can differ from balance.",
      tone: undefined,
    },
    {
      label: "Realized P&L drawdown",
      value: formatSignedMoney(model.realizedPnlDrawdown.maxDrawdown, currency),
      word: signedWord(model.realizedPnlDrawdown.maxDrawdown),
      note: model.realizedPnlDrawdown.available
        ? `${formatPercent(ratio(model.realizedPnlDrawdown.maxDrawdown, model.realizedPnlDrawdown.peak))} from the cumulative net-P&L peak. Not equity drawdown.`
        : `${reasonText(model.realizedPnlDrawdown.reason ?? "no-closed-trades")}. Not equity drawdown.`,
      tone: model.realizedPnlDrawdown.maxDrawdown,
    },
    {
      label: "Realized-balance return",
      value: model.dietz.available ? formatPercent(model.dietz.rate) : "—",
      word: undefined,
      note: model.dietz.available
        ? "Modified Dietz on realized balance. Not an equity time-weighted return."
        : `${reasonText(model.dietz.reason)}, so the return stays unavailable.`,
      tone: model.dietz.available ? model.dietz.rate : undefined,
    },
  ];

  return (
    <section aria-label="Summary" className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {primaryCards.map((card) => (
          <article key={card.label} className={`panel border-t-2 ${card.topRule} flex flex-col justify-between px-4 py-4 sm:px-5`}>
            <div>
              <h3 className="font-mono text-[11px] font-medium uppercase tracking-[0.11em] text-muted-soft">{card.label}</h3>
              <p className={`num mt-2 text-2xl font-semibold leading-tight sm:text-[1.65rem] ${toneClass(card.tone)}`}>
                {card.word ? <span className="sr-only">{card.word}</span> : null}
                {card.value}
              </p>
              {card.showDistribution ? (
                <div className="mt-2.5 flex h-1.5 w-full overflow-hidden rounded-[2px] bg-card-subtle" aria-hidden="true">
                  {winPct > 0 ? <span className="bg-positive" style={{ width: `${winPct}%` }} /> : null}
                  {flatPct > 0 ? <span className="bg-[#94a3b8]" style={{ width: `${flatPct}%` }} /> : null}
                  {lossPct > 0 ? <span className="bg-negative" style={{ width: `${lossPct}%` }} /> : null}
                </div>
              ) : null}
            </div>
            <p className="mt-3 text-xs leading-5 text-muted">{card.note}</p>
          </article>
        ))}
      </div>

      <div className="panel overflow-hidden">
        <div className="grid grid-cols-2 divide-y divide-card-border sm:grid-cols-3 lg:grid-cols-6 lg:divide-y-0">
          {secondaryCards.map((card, idx) => (
            <article
              key={card.label}
              className={`flex flex-col justify-between px-4 py-3.5 ${
                idx % 2 === 1 ? "border-l border-card-border" : ""
              } sm:border-l sm:first:border-l-0 ${
                idx === 3 ? "sm:border-l-0 lg:border-l" : ""
              } border-card-border`}
            >
              <div>
                <h3 className="font-mono text-[10.5px] font-medium uppercase tracking-[0.09em] text-muted-soft">{card.label}</h3>
                <p className={`num mt-1.5 text-[15px] font-semibold leading-5 ${toneClass(card.tone)}`}>
                  {card.word ? <span className="sr-only">{card.word}</span> : null}
                  {card.value}
                </p>
              </div>
              <p className="mt-2 text-[11.5px] leading-4 text-muted">{card.note}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
