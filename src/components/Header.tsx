"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { SITE_NAME } from "@/lib/site";

const links = [
  { href: "/#records", match: "/", label: "Overview" },
  { href: "/tools/", match: "/tools", label: "Tools" },
  { href: "/guide/", match: "/guide", label: "Notes" },
  { href: "/pricing/", match: "/pricing", label: "Pricing" },
];

function isActivePath(pathname: string, match: string) {
  if (match === "/") return pathname === "/" || pathname === "";
  return pathname === match || pathname.startsWith(`${match}/`);
}

export function Header() {
  const pathname = usePathname() || "/";

  return (
    <header className="sticky top-0 z-40 border-t-2 border-t-accent border-b border-card-border bg-white/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2.5 sm:flex-nowrap sm:px-6 sm:py-3">
        <Link href="/" className="group flex shrink-0 items-center gap-2.5">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[5px] bg-foreground font-mono text-[11px] font-semibold tracking-wider text-white transition-colors duration-150 group-hover:bg-accent">
            TJ
          </span>
          <span className="flex items-baseline gap-2.5 whitespace-nowrap">
            <span className="text-[15px] font-semibold tracking-[-0.01em] text-foreground">{SITE_NAME}</span>
            <span className="hidden border-l border-card-border pl-2.5 font-mono text-[11px] uppercase tracking-[0.12em] text-muted-soft md:inline">
              Closed ledger
            </span>
          </span>
        </Link>
        <nav aria-label="Pages" className="flex shrink-0 items-center gap-0.5 text-sm sm:gap-1">
          {links.map((link) => {
            const active = isActivePath(pathname, link.match);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`shrink-0 rounded-[5px] px-2.5 py-1.5 text-[13.5px] transition-colors duration-150 sm:px-3 ${
                  active
                    ? "bg-accent-soft font-medium text-accent"
                    : "text-muted hover:bg-card-subtle hover:text-foreground"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
