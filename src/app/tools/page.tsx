import type { Metadata } from "next";

import { Disclosure } from "@/components/Disclosure";
import { ToolsApp } from "@/components/ToolsApp";

export const metadata: Metadata = {
  title: "Tools",
  description:
    "Size a position and import a local trade journal in the browser. An import is not published. The planned subscription is not open.",
  keywords: ["position size calculator", "trade journal CSV", "tick value", "fee drag"],
  alternates: { canonical: "/tools/" },
};

export default function ToolsPage() {
  return (
    <main id="main" className="flex-1">
      <header className="relative overflow-hidden border-b border-navy/25 bg-navy-deep text-white">
        <img
          src="/images/global-network.webp"
          alt=""
          aria-hidden="true"
          fetchPriority="high"
          className="absolute inset-0 h-full w-full object-cover object-center opacity-55"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#050d1b]/94 via-[#081326]/82 to-[#081326]/48"
        />
        <div className="relative mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
          <p className="kicker-gold">FREE · LOCAL · NO ORDERS</p>
          <h1 className="editorial-title mt-2.5 text-4xl font-medium text-white sm:text-[2.75rem]">Tools</h1>
          <p className="mt-3 max-w-[62ch] text-[15.5px] leading-7 text-slate-200/90">
            Both tools run in the browser now. They do not connect to a terminal, and they do not publish a result to the overview.
          </p>
        </div>
      </header>
      <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
        <ToolsApp />
        <div className="mt-10">
          <Disclosure />
        </div>
      </div>
    </main>
  );
}
