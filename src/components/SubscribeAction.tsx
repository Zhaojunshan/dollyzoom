"use client";

import { useState } from "react";

export function SubscribeAction({
  href,
  label,
  variant = "primary",
  className = "",
  pendingMessage = "External enrollment link is being finalized. Audit the 1-hour delayed tape and closed-trade record while onboarding opens.",
}: {
  href: string;
  label: string;
  variant?: "primary" | "ink" | "ghost";
  className?: string;
  pendingMessage?: string;
}) {
  const [showPending, setShowPending] = useState(false);

  const variantClass =
    variant === "ink" ? "btn-ink" : variant === "ghost" ? "btn-ghost" : "btn-primary";

  if (href.trim()) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={`btn ${variantClass} ${className}`}
      >
        <span>{label}</span>
        <span aria-hidden="true">→</span>
      </a>
    );
  }

  return (
    <div className="space-y-2.5">
      <button
        type="button"
        onClick={() => setShowPending((open) => !open)}
        aria-expanded={showPending}
        className={`btn ${variantClass} ${className}`}
      >
        <span>{label}</span>
        <span aria-hidden="true">→</span>
      </button>
      {showPending ? (
        <p
          role="status"
          className="rounded-[6px] border border-card-border bg-card-subtle px-3 py-2.5 text-xs leading-5 text-muted"
        >
          {pendingMessage}
        </p>
      ) : null}
    </div>
  );
}
