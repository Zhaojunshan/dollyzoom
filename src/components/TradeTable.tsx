"use client";

import { useMemo, useState } from "react";

import { formatPrice, formatSignedMoney, formatTime, signedWord } from "@/lib/format.mjs";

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

const PAGE_SIZE = 8;

export function TradeTable({
  trades,
  currency,
  timeZone,
  empty,
}: {
  trades: Trade[];
  currency: string | null;
  timeZone: string | null;
  empty: string;
}) {
  const [symbol, setSymbol] = useState("");
  const [side, setSide] = useState("all");
  const [outcome, setOutcome] = useState("all");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    return trades.filter((trade) => {
      if (symbol && !trade.symbol.toLowerCase().includes(symbol.trim().toLowerCase())) return false;
      if (side !== "all" && trade.side !== side) return false;
      if (outcome === "win" && !(trade.net > 0)) return false;
      if (outcome === "loss" && !(trade.net < 0)) return false;
      if (outcome === "flat" && trade.net !== 0) return false;
      return true;
    });
  }, [outcome, side, symbol, trades]);

  const hasFilters = symbol.trim() !== "" || side !== "all" || outcome !== "all";
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const start = (current - 1) * PAGE_SIZE;
  const visible = filtered.slice(start, start + PAGE_SIZE);

  function update(setter: (value: string) => void, value: string) {
    setter(value);
    setPage(1);
  }

  function clearFilters() {
    setSymbol("");
    setSide("all");
    setOutcome("all");
    setPage(1);
  }

  return (
    <section className="panel overflow-hidden" aria-labelledby="closed-trades-heading">
      <div className="border-b border-card-border px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 id="closed-trades-heading" className="text-base font-semibold tracking-[-0.01em] text-foreground">
              Closed trades
            </h2>
            <p className="mt-0.5 text-[13px] text-muted">Fully closed round turns only. Open positions are not listed.</p>
          </div>
          <div className="flex items-center gap-3">
            {hasFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="font-mono text-xs text-accent transition-colors hover:text-accent-hover hover:underline hover:underline-offset-4"
              >
                Clear filters
              </button>
            ) : null}
            <p className="num text-xs font-medium text-muted">
              {filtered.length === 0 ? "0 matches" : `${start + 1}–${start + visible.length} of ${filtered.length}`}
            </p>
          </div>
        </div>

        <form className="mt-4 grid gap-3 sm:grid-cols-3" onSubmit={(event) => event.preventDefault()}>
          <label className="block text-xs">
            <span className="font-mono text-[10.5px] font-medium uppercase tracking-[0.09em] text-muted-soft">Symbol</span>
            <input
              value={symbol}
              onChange={(event) => update(setSymbol, event.target.value)}
              className="mt-1.5 w-full rounded-[6px] border border-card-border-strong bg-card px-3 py-2 text-sm text-foreground"
              placeholder="For example EURUSD"
            />
          </label>
          <label className="block text-xs">
            <span className="font-mono text-[10.5px] font-medium uppercase tracking-[0.09em] text-muted-soft">Side</span>
            <select
              value={side}
              onChange={(event) => update(setSide, event.target.value)}
              className="mt-1.5 w-full rounded-[6px] border border-card-border-strong bg-card px-3 py-2 text-sm text-foreground"
            >
              <option value="all">All</option>
              <option value="buy">Buy</option>
              <option value="sell">Sell</option>
            </select>
          </label>
          <label className="block text-xs">
            <span className="font-mono text-[10.5px] font-medium uppercase tracking-[0.09em] text-muted-soft">Result</span>
            <select
              value={outcome}
              onChange={(event) => update(setOutcome, event.target.value)}
              className="mt-1.5 w-full rounded-[6px] border border-card-border-strong bg-card px-3 py-2 text-sm text-foreground"
            >
              <option value="all">All</option>
              <option value="win">Net gain</option>
              <option value="loss">Net loss</option>
              <option value="flat">Flat</option>
            </select>
          </label>
        </form>
      </div>

      {visible.length === 0 ? (
        <p className="px-4 py-8 text-sm leading-6 text-muted sm:px-5">
          {trades.length === 0 ? empty : "No closed trades match these filters."}
        </p>
      ) : (
        <>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[740px] text-left text-[13.5px]">
              <caption className="sr-only">Closed trades</caption>
              <thead className="border-b border-card-border bg-card-subtle font-mono text-[10.5px] uppercase tracking-[0.09em] text-muted-soft">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium sm:pl-5">Symbol</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Side</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Lots</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Close time</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Open / close</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Price P&amp;L</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Fees</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium sm:pr-5">Net</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-card-border">
                {visible.map((trade) => (
                  <tr key={trade.id} className="align-top transition-colors duration-100 hover:bg-card-subtle/60">
                    <td className="px-4 py-3 font-semibold text-foreground sm:pl-5">
                      {trade.symbol}
                      {trade.partialCloses > 1 ? (
                        <span className="mt-1 block font-mono text-[11px] font-normal text-muted-soft">
                          Partial closes combined × {trade.partialCloses}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-3 py-3">
                      <span className={`badge ${trade.side === "buy" ? "badge-positive" : "badge-negative"}`}>
                        {trade.side === "buy" ? "Buy" : "Sell"}
                      </span>
                    </td>
                    <td className="num px-3 py-3 text-right text-foreground">{formatPrice(trade.volume)}</td>
                    <td className="num px-3 py-3 text-[12.5px] text-muted">
                      <time dateTime={trade.closeTime}>{formatTime(trade.closeTime, timeZone)}</time>
                    </td>
                    <td className="num px-3 py-3 text-[12.5px] text-muted">
                      {formatPrice(trade.openPrice)} → {formatPrice(trade.closePrice)}
                    </td>
                    <td className="num px-3 py-3 text-right text-foreground">{formatSignedMoney(trade.profit, currency)}</td>
                    <td className="num px-3 py-3 text-right text-muted">
                      {formatSignedMoney(trade.commission + trade.swap, currency)}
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
            {visible.map((trade) => (
              <li key={trade.id} className="px-4 py-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-foreground">{trade.symbol}</p>
                      <span className={`badge ${trade.side === "buy" ? "badge-positive" : "badge-negative"}`}>
                        {trade.side === "buy" ? "Buy" : "Sell"}
                      </span>
                    </div>
                    <p className="num mt-0.5 text-xs text-muted">{formatPrice(trade.volume)} lots</p>
                  </div>
                  <p
                    className={`num text-right text-sm font-semibold ${
                      trade.net < 0 ? "text-negative" : trade.net > 0 ? "text-positive" : "text-foreground"
                    }`}
                  >
                    <span className="sr-only">{signedWord(trade.net)}</span>
                    {formatSignedMoney(trade.net, currency)}
                  </p>
                </div>
                <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-card-border pt-2.5 text-xs">
                  <div>
                    <dt className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted-soft">Close</dt>
                    <dd className="num mt-0.5 text-muted">
                      <time dateTime={trade.closeTime}>{formatTime(trade.closeTime, timeZone)}</time>
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted-soft">Price</dt>
                    <dd className="num mt-0.5 text-foreground">
                      {formatPrice(trade.openPrice)} → {formatPrice(trade.closePrice)}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted-soft">Price P&amp;L</dt>
                    <dd className="num mt-0.5 text-foreground">{formatSignedMoney(trade.profit, currency)}</dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted-soft">Commission + swap</dt>
                    <dd className="num mt-0.5 text-muted">{formatSignedMoney(trade.commission + trade.swap, currency)}</dd>
                  </div>
                </dl>
                {trade.partialCloses > 1 ? (
                  <p className="mt-2 font-mono text-[11px] text-muted-soft">
                    Partial closes combined × {trade.partialCloses}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      )}

      {pages > 1 ? (
        <div className="flex items-center justify-between gap-3 border-t border-card-border bg-card-subtle/50 px-4 py-3 sm:px-5">
          <button
            type="button"
            className="btn btn-ghost px-3 py-1.5 text-xs disabled:opacity-40"
            onClick={() => setPage(current - 1)}
            disabled={current === 1}
          >
            ← Previous
          </button>
          <p className="num text-xs text-muted">
            Page {current} of {pages}
          </p>
          <button
            type="button"
            className="btn btn-ghost px-3 py-1.5 text-xs disabled:opacity-40"
            onClick={() => setPage(current + 1)}
            disabled={current === pages}
          >
            Next →
          </button>
        </div>
      ) : null}
    </section>
  );
}
