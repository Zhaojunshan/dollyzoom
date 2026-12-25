export function Disclosure() {
  return (
    <aside className="panel-subtle border-l-2 border-l-[#475569] px-5 py-5 text-[13.5px] leading-6 text-muted sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-card-border pb-3">
        <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground">
          Risk and data status
        </h2>
        <span className="badge badge-neutral">Self-reported · Unverified DEMO</span>
      </div>
      <div className="mt-3.5 grid gap-4 md:grid-cols-2 md:gap-8">
        <p>
          Records shown here are self-reported static MT5 exports. They are not audited by a broker or third party, and published accounts remain labeled DEMO and unverified. Net P&amp;L includes commission and swap. Deposits and withdrawals are excluded from win rate. Equity drawdown is computed solely from recorded equity snapshots.
        </p>
        <p>
          This site is not a broker and does not provide personalized investment advice or guaranteed profits. Paid subscription fees cover real-time signal delivery software and copy-trading technical management only. Leveraged FX and metals trading carries substantial risk of loss, and past results are not indicative of future performance.
        </p>
      </div>
    </aside>
  );
}
