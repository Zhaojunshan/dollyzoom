import { buildBreakdown } from "@/lib/breakdown.mjs";
import { formatPercent, formatPlainPercent, formatSignedMoney, signedWord } from "@/lib/format.mjs";

type View = Parameters<typeof buildBreakdown>[0];

export function BreakdownPanel({ view }: { view: View }) {
  const breakdown = buildBreakdown(view);
  const currency = breakdown.currency;

  return (
    <section className="panel min-w-0 max-w-full overflow-hidden" aria-labelledby="breakdown-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-card-border px-4 py-4 sm:px-5">
        <h2 id="breakdown-heading" className="text-base font-semibold tracking-[-0.01em] text-foreground">
          Symbol, month, and fees
        </h2>
        <p className="font-mono text-[11px] uppercase tracking-[0.09em] text-muted-soft">
          Closed-trade fields only · Not a forecast
        </p>
      </div>

      {!breakdown.available ? (
        <p className="px-4 py-5 text-sm leading-6 text-muted sm:px-5">
          Unconnected, so there is no symbol split, month split, or fee drag. Those figures are not shown as zero.
        </p>
      ) : breakdown.reason === "no-closed-trades" ? (
        <p className="px-4 py-5 text-sm leading-6 text-muted sm:px-5">
          This connected file has no closed trades. Fee drag needs positive price P&amp;L, so it stays unavailable.
        </p>
      ) : (
        <div className="space-y-5 p-4 sm:p-5">
          <div className="panel-subtle flex flex-col gap-2 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-mono text-[10.5px] font-medium uppercase tracking-[0.11em] text-muted-soft">Fee drag</p>
              {breakdown.feeDrag ? (
                <p className="num mt-1 flex flex-wrap items-baseline gap-x-2.5 gap-y-1 text-xl font-semibold text-foreground">
                  <span className="sr-only">{signedWord(breakdown.feeDrag.fees)}</span>
                  <span>{formatPercent(breakdown.feeDrag.rate)}</span>
                  <span className="text-xs font-normal text-muted">
                    {formatSignedMoney(breakdown.feeDrag.fees, currency)} / price P&amp;L{" "}
                    {formatSignedMoney(breakdown.feeDrag.gross, currency)}
                  </span>
                </p>
              ) : (
                <p className="mt-1 text-sm text-foreground">
                  — Price P&amp;L is not positive, so the ratio is unavailable. The fee total is still in the summary above.
                </p>
              )}
            </div>
            <p className="max-w-sm text-xs leading-5 text-muted">
              The ratio only compares fees with price P&amp;L. It is not an edge and not an estimate of the next trade.
            </p>
          </div>

          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
            <div className="min-w-0 max-w-full overflow-x-auto rounded-[6px] border border-card-border">
              <table className="w-full text-left text-[13px]">
                <caption className="border-b border-card-border bg-card-subtle/60 px-3.5 py-2 text-left font-mono text-[11px] text-muted">
                  By symbol · Time zone: {breakdown.zoneLabel}
                </caption>
                <thead className="border-b border-card-border bg-card-subtle font-mono text-[10.5px] uppercase tracking-[0.08em] text-muted-soft">
                  <tr>
                    <th scope="col" className="px-3.5 py-2 font-medium">Symbol</th>
                    <th scope="col" className="px-2.5 py-2 text-right font-medium">Trades</th>
                    <th scope="col" className="px-2.5 py-2 text-right font-medium">Win rate</th>
                    <th scope="col" className="px-2.5 py-2 text-right font-medium">Net P&amp;L</th>
                    <th scope="col" className="px-3.5 py-2 text-right font-medium">Fees</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-card-border bg-card">
                  {breakdown.symbols.map((row) => (
                    <tr key={row.symbol} className="transition-colors hover:bg-card-subtle/50">
                      <th scope="row" className="whitespace-nowrap px-3.5 py-2.5 font-semibold text-foreground">
                        {row.symbol}
                      </th>
                      <td className="num whitespace-nowrap px-2.5 py-2.5 text-right text-muted">{row.tradeCount}</td>
                      <td className="num whitespace-nowrap px-2.5 py-2.5 text-right text-foreground">{formatPlainPercent(row.winRate)}</td>
                      <td
                        className={`num whitespace-nowrap px-2.5 py-2.5 text-right font-semibold ${
                          row.net < 0 ? "text-negative" : row.net > 0 ? "text-positive" : "text-foreground"
                        }`}
                      >
                        <span className="sr-only">{signedWord(row.net)}</span>
                        {formatSignedMoney(row.net, currency)}
                      </td>
                      <td className="num whitespace-nowrap px-3.5 py-2.5 text-right text-muted">
                        <span className="sr-only">{signedWord(row.fees)}</span>
                        {formatSignedMoney(row.fees, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {breakdown.months.length ? (
              <div className="min-w-0 max-w-full overflow-x-auto rounded-[6px] border border-card-border">
                <table className="w-full text-left text-[13px]">
                  <caption className="border-b border-card-border bg-card-subtle/60 px-3.5 py-2 text-left font-mono text-[11px] text-muted">
                    By close month · {breakdown.zoneLabel}
                  </caption>
                  <thead className="border-b border-card-border bg-card-subtle font-mono text-[10.5px] uppercase tracking-[0.08em] text-muted-soft">
                    <tr>
                      <th scope="col" className="px-3.5 py-2 font-medium">Month</th>
                      <th scope="col" className="px-2.5 py-2 text-right font-medium">Trades</th>
                      <th scope="col" className="px-2.5 py-2 text-right font-medium">Net P&amp;L</th>
                      <th scope="col" className="px-3.5 py-2 text-right font-medium">Fees</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-card-border bg-card">
                    {breakdown.months.map((row) => (
                      <tr key={row.month} className="transition-colors hover:bg-card-subtle/50">
                        <th scope="row" className="num whitespace-nowrap px-3.5 py-2.5 font-semibold text-foreground">
                          {row.month}
                        </th>
                        <td className="num whitespace-nowrap px-2.5 py-2.5 text-right text-muted">{row.tradeCount}</td>
                        <td
                          className={`num whitespace-nowrap px-2.5 py-2.5 text-right font-semibold ${
                            row.net < 0 ? "text-negative" : row.net > 0 ? "text-positive" : "text-foreground"
                          }`}
                        >
                          <span className="sr-only">{signedWord(row.net)}</span>
                          {formatSignedMoney(row.net, currency)}
                        </td>
                        <td className="num whitespace-nowrap px-3.5 py-2.5 text-right text-muted">{formatSignedMoney(row.fees, currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="panel-subtle flex items-center px-4 py-5 text-sm text-muted">
                Close times could not be grouped by month, so there is no month table.
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
