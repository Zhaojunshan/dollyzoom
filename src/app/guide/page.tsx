import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Notes",
  description: "How position size, drawdown, return, and an MT5 closed-trade journal are defined here. No live quotes and no profit promise.",
  keywords: ["position size", "drawdown", "MT5 closed trades"],
  alternates: { canonical: "/guide/" },
};

const articles = [
  {
    index: "01",
    href: "/guide/position-size/",
    title: "Position size and ticks",
    text: "Risk amount, volume step, and why XAUUSD is not an FX pip of 0.0001.",
  },
  {
    index: "02",
    href: "/guide/drawdown/",
    title: "Drawdown and return",
    text: "When realized P&L drawdown, equity drawdown, and Modified Dietz are available.",
  },
  {
    index: "03",
    href: "/guide/mt5-journal/",
    title: "MT5 journal",
    text: "How deals, partial closes, and open positions enter or stay off the public table.",
  },
];

export default function GuideIndexPage() {
  return (
    <main id="main" className="flex-1">
      <header className="relative overflow-hidden border-b border-navy/25 bg-navy-deep text-white">
        <img
          src="/images/desk-london.webp"
          alt=""
          aria-hidden="true"
          fetchPriority="high"
          className="absolute inset-0 h-full w-full object-cover object-center opacity-60"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#050d1b]/95 via-[#081326]/84 to-[#081326]/48"
        />
        <div className="relative mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-12">
          <p className="kicker-gold">METHODOLOGY &amp; CALCULATION NOTES</p>
          <h1 className="editorial-title mt-2.5 text-4xl font-medium text-white">Notes</h1>
          <p className="mt-3 max-w-[60ch] text-[15px] leading-7 text-slate-200/90">
            These pages explain the calculations this site actually performs. They do not quote a live market, and they do not treat the sample board as a market conclusion.
          </p>
        </div>
      </header>
      <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="divide-y divide-card-border border-b border-card-border">
          {articles.map((article) => (
            <Link
              key={article.href}
              href={article.href}
              className="group grid grid-cols-[2.25rem_1fr_auto] items-baseline gap-3 py-6 transition-colors hover:bg-card/60 sm:px-3"
            >
              <span className="font-mono text-xs font-medium text-muted-soft">{article.index}</span>
              <div>
                <h2 className="editorial-title text-2xl font-medium text-foreground transition-colors group-hover:text-accent">
                  {article.title}
                </h2>
                <p className="mt-1.5 text-sm leading-6 text-muted">{article.text}</p>
              </div>
              <span className="font-mono text-sm text-accent transition-transform duration-150 group-hover:translate-x-1">→</span>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
