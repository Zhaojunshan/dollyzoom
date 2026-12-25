import Link from "next/link";

import { EXTERNAL_LINKS, SITE_NAME, SITE_URL } from "@/lib/site";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-card-border bg-card">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="grid gap-8 text-sm sm:grid-cols-12">
          <div className="space-y-3 sm:col-span-5">
            <div className="flex items-center gap-2.5">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[5px] bg-foreground font-mono text-[10px] font-semibold tracking-wider text-white">
                TJ
              </span>
              <p className="font-semibold tracking-[-0.01em] text-foreground">{SITE_NAME}</p>
            </div>
            <p className="max-w-sm text-[13.5px] leading-6 text-muted">
              Automated MT5 strategy records, 1-hour delayed public signal tape, and risk calculators. Not a broker. No guaranteed returns.
            </p>
            {EXTERNAL_LINKS.xProfile ? (
              <a
                href={EXTERNAL_LINKS.xProfile}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-accent transition-colors hover:text-accent-hover hover:underline hover:underline-offset-4"
              >
                Follow execution recaps on X →
              </a>
            ) : null}
          </div>

          <div className="space-y-2.5 sm:col-span-3">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-muted-soft">Explore</p>
            <div className="flex flex-col gap-2 text-[13.5px] text-muted">
              <Link href="/#signals" className="w-fit transition-colors hover:text-accent hover:underline hover:underline-offset-4">
                1-hour delayed signal tape
              </Link>
              <Link href="/#records" className="w-fit transition-colors hover:text-accent hover:underline hover:underline-offset-4">
                Full closed-trade record
              </Link>
              <Link href="/pricing/" className="w-fit transition-colors hover:text-accent hover:underline hover:underline-offset-4">
                Signal &amp; copy-trading plans
              </Link>
              <Link href="/tools/#size" className="w-fit transition-colors hover:text-accent hover:underline hover:underline-offset-4">
                Free position calculator
              </Link>
              <Link href="/guide/" className="w-fit transition-colors hover:text-accent hover:underline hover:underline-offset-4">
                Calculation notes
              </Link>
            </div>
          </div>

          <nav aria-label="Policies" className="space-y-2.5 sm:col-span-4">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-muted-soft">Disclosures</p>
            <div className="flex flex-col gap-2 text-[13.5px] text-muted">
              <Link href="/terms/" className="w-fit transition-colors hover:text-accent hover:underline hover:underline-offset-4">
                Terms of service
              </Link>
              <Link href="/privacy/" className="w-fit transition-colors hover:text-accent hover:underline hover:underline-offset-4">
                Privacy policy
              </Link>
              <Link href="/acceptable-use/" className="w-fit transition-colors hover:text-accent hover:underline hover:underline-offset-4">
                Acceptable use &amp; risk rules
              </Link>
            </div>
          </nav>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-card-border pt-5 text-xs text-muted-soft">
          <p className="font-mono">
            {SITE_URL.replace("https://", "")} · © 2026 {SITE_NAME}
          </p>
          <p>Published records are self-reported DEMO snapshots. Past performance does not guarantee future results.</p>
        </div>
      </div>
    </footer>
  );
}
