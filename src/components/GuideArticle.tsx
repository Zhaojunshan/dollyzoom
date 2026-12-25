import Link from "next/link";

const links = [
  { href: "/guide/position-size/", label: "Position size" },
  { href: "/guide/drawdown/", label: "Drawdown" },
  { href: "/guide/mt5-journal/", label: "MT5 journal" },
];

export function GuideArticle({
  kicker,
  title,
  children,
}: {
  kicker: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
      <Link
        href="/guide/"
        className="inline-flex items-center gap-1.5 font-mono text-xs text-muted transition-colors hover:text-accent"
      >
        ← All notes
      </Link>
      <header className="mt-5 border-b border-card-border pb-7">
        <p className="kicker">{kicker}</p>
        <h1 className="editorial-title mt-2.5 text-4xl font-medium leading-[1.12] text-foreground sm:text-[2.65rem]">
          {title}
        </h1>
      </header>
      <article className="mt-8 max-w-[66ch] space-y-5 text-[15.5px] leading-[1.78] text-foreground/90 [&_a]:font-medium [&_a]:text-accent [&_a]:underline [&_a]:decoration-accent/40 [&_a]:underline-offset-4 hover:[&_a]:decoration-accent [&_h2]:border-t [&_h2]:border-card-border [&_h2]:pt-6 [&_h2]:font-serif [&_h2]:text-2xl [&_h2]:font-medium [&_h2]:tracking-[-0.02em] [&_h2]:text-foreground [&_li]:mt-2 [&_ul]:list-disc [&_ul]:pl-5">
        {children}
      </article>
      <nav aria-label="Related notes" className="mt-12 border-t border-card-border pt-6">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted-soft">Continue reading</p>
        <div className="mt-3 flex flex-wrap gap-2 text-sm">
          {links.map((link) => (
            <Link key={link.href} href={link.href} className="btn btn-ghost px-3.5 py-1.5 text-xs">
              {link.label}
            </Link>
          ))}
          <Link href="/tools/#size" className="btn btn-ghost px-3.5 py-1.5 text-xs">
            Use the free position calculator
          </Link>
          <Link href="/pricing/" className="btn btn-ghost px-3.5 py-1.5 text-xs">
            Pricing
          </Link>
        </div>
      </nav>
    </main>
  );
}
