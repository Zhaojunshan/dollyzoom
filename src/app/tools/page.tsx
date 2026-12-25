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
    <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-12">
      <header className="border-b border-card-border pb-7">
        <p className="kicker">FREE · LOCAL · NO ORDERS</p>
        <h1 className="editorial-title mt-2.5 text-4xl font-medium text-foreground sm:text-[2.75rem]">Tools</h1>
        <p className="mt-3 max-w-[62ch] text-[15.5px] leading-7 text-muted">
          Both tools run in the browser now. They do not connect to a terminal, and they do not publish a result to the overview.
        </p>
      </header>
      <ToolsApp />
      <div className="mt-10">
        <Disclosure />
      </div>
    </main>
  );
}
