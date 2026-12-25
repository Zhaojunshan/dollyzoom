import Link from "next/link";

export function LegalDocument({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: React.ReactNode;
}) {
  return (
    <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 font-mono text-xs text-muted transition-colors hover:text-accent"
      >
        ← Back to overview
      </Link>
      <header className="mt-5 border-b border-card-border pb-7">
        <p className="kicker">POLICY</p>
        <h1 className="editorial-title mt-2.5 text-4xl font-medium text-foreground">{title}</h1>
        <p className="mt-2 font-mono text-xs text-muted-soft">Updated {updated}</p>
      </header>
      <article className="mt-8 max-w-[66ch] space-y-5 text-[15px] leading-[1.78] text-foreground/90 [&_a]:font-medium [&_a]:text-accent [&_a]:underline [&_a]:decoration-accent/40 [&_a]:underline-offset-4 hover:[&_a]:decoration-accent [&_h2]:border-t [&_h2]:border-card-border [&_h2]:pt-6 [&_h2]:font-serif [&_h2]:text-2xl [&_h2]:font-medium [&_h2]:tracking-[-0.02em] [&_h2]:text-foreground [&_li]:mt-2 [&_ul]:list-disc [&_ul]:pl-5">
        {children}
      </article>
    </main>
  );
}
