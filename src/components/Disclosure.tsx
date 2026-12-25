export function Disclosure() {
  return (
    <aside className="panel-subtle border-l-2 border-l-[#475569] px-5 py-5 text-[13.5px] leading-6 text-muted sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-card-border pb-3">
        <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground">
          Risk and data status
        </h2>
        <span className="badge badge-neutral">Self-reported · Unverified</span>
      </div>
      <div className="mt-3.5 grid gap-4 md:grid-cols-2 md:gap-8">
        <p>
          Records shown here are self-reported. They are not checked by a broker, an auditor, or this site. Account type stays unknown until the file says otherwise. A demo or live label is still not a verified funded record. Net P&amp;L includes commission and swap. Deposits and withdrawals are not P&amp;L. Deals alone cannot rebuild mark-to-market equity, so realized P&amp;L drawdown is never labeled as equity drawdown.
        </p>
        <p>
          This is not a broker. It does not give investment advice, trade signals, copy trading, or order entry, and it cannot send instructions to a terminal. Past results are not future results. The position calculator only does arithmetic with the contract terms you type.
        </p>
      </div>
    </aside>
  );
}
