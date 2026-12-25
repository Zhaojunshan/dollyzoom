"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { BreakdownPanel } from "@/components/BreakdownPanel";
import { MetricGrid } from "@/components/MetricGrid";
import { TradeTable } from "@/components/TradeTable";
import { formatLots, formatSignedMoney } from "@/lib/format.mjs";
import { journalToCsv, parseJournalText } from "@/lib/journalImport.mjs";
import { buildViewModel, parseFeed, type PerformanceFeed } from "@/lib/performanceFeed.mjs";
import { calculatePositionSize } from "@/lib/positionSize.mjs";
import { browserPublicPath, PLANNED_MONTHLY_USD } from "@/lib/site";

const JOURNAL_KEY = "tj.journal.v1";

const FIELD_ERROR: Record<string, string> = {
  tickSize: "Tick size must be a price increment greater than 0.",
  tickValue: "Tick value must be greater than 0, in account currency per 1 lot per tick.",
  volumeStep: "Volume step must be greater than 0.",
  minLot: "Minimum lot must be greater than 0.",
  maxLot: "Maximum lot must be greater than 0 and at least the minimum lot.",
  stopDistance: "Stop distance must be a price difference greater than 0, not a default pip.",
  riskAmount: "Risk amount must be greater than 0.",
  accountCurrency: "Use a three-letter account currency, for example USD.",
  "minLot-step": "Minimum lot must be a whole number of volume steps.",
  "maxLot-step": "Maximum lot must be a whole number of volume steps.",
  lossPerLot: "These inputs do not produce a loss per lot.",
};

const EMPTY_FORM = {
  accountCurrency: "",
  tickSize: "",
  tickValue: "",
  volumeStep: "",
  minLot: "",
  maxLot: "",
  stopDistance: "",
  riskAmount: "",
};

export function ToolsApp() {
  const [form, setForm] = useState(EMPTY_FORM);
  const [acknowledged, setAcknowledged] = useState(false);
  const [journal, setJournal] = useState<StoredJournal | null>(null);
  const [journalReady, setJournalReady] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [importNote, setImportNote] = useState("");

  useEffect(() => {
    let cancel = false;
    queueMicrotask(() => {
      if (cancel) return;
      const raw = window.localStorage.getItem(JOURNAL_KEY);
      if (raw) {
        try {
          const stored = JSON.parse(raw) as StoredJournal;
          if (stored?.published !== false || stored?.feed?.source !== "local-journal") {
            setErrors(["A stored journal in this browser is not in a usable shape, so it was not loaded."]);
          } else {
            setJournal(stored);
          }
        } catch {
          setErrors(["The journal stored in this browser could not be read."]);
        }
      }
      setJournalReady(true);
    });
    return () => {
      cancel = true;
    };
  }, []);

  const result = useMemo(() => calculatePositionSize(form), [form]);
  const formStarted = Object.values(form).some((value) => value.trim() !== "");
  const view = journal ? buildViewModel(journal.feed, Date.parse(journal.savedAt)) : null;

  function update(field: keyof typeof EMPTY_FORM, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function saveJournal(feed: StoredJournal["feed"]) {
    const stored = { published: false as const, savedAt: new Date().toISOString(), feed };
    window.localStorage.setItem(JOURNAL_KEY, JSON.stringify(stored));
    setJournal(stored);
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (!acknowledged) {
      setErrors(["Check the box first: an import stays in this browser and is not published."]);
      return;
    }
    const text = await file.text();
    const parsed = parseJournalText(text, {
      currency: form.accountCurrency || "USD",
      timezone: "UTC",
      startingBalance: "",
      startingBalanceTime: "",
    });
    if (!parsed.ok) {
      setErrors(parsed.errors);
      setImportNote("");
      return;
    }
    saveJournal(parsed.journal);
    setErrors([]);
    setImportNote("Saved in this browser. Nothing was uploaded, and the public overview was not changed.");
  }

  async function loadSample() {
    const response = await fetch(browserPublicPath("/data/demo-performance.json"), { cache: "no-store" });
    if (!response.ok) {
      setErrors(["The fictional sample file could not be read."]);
      return;
    }
    const parsed = parseFeed(await response.json());
    if (!parsed.ok || parsed.feed.source !== "demo") {
      setErrors(["The sample file cannot be loaded into the local journal."]);
      return;
    }
    saveJournal({
      ...parsed.feed,
      source: "local-journal",
      account: { class: "unknown", verified: false, label: "Local journal" },
      freshness: { kind: "static-snapshot", note: "Local journal loaded from the fictional sample. Not published." },
    });
    setErrors([]);
    setImportNote("The fictional sample is in the local journal and marked unpublished. The public overview is unchanged.");
  }

  function exportCsv() {
    if (!journal) return;
    const blob = new Blob([journalToCsv(journal.feed)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "trade-journal-local.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  function clearJournal() {
    window.localStorage.removeItem(JOURNAL_KEY);
    setJournal(null);
    setImportNote("The local journal was removed from this browser.");
  }

  return (
    <div className="mt-8 space-y-8">
      <section id="size" className="panel overflow-hidden" aria-labelledby="size-heading">
        <div className="border-b border-card-border px-5 py-5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="size-heading" className="editorial-title text-2xl font-medium text-foreground">
              Position size
            </h2>
            <span className="badge badge-accent">Arithmetic only</span>
          </div>
          <p className="mt-2 max-w-[68ch] text-sm leading-6 text-muted">
            Lots are floored to the volume step so rounding does not spend more than the risk amount. Type tick size and tick value yourself. There is no symbol table, and gold is not treated as a 0.0001 FX pip.{" "}
            <Link href="/guide/position-size/" className="font-medium text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent">
              Common XAUUSD mistakes
            </Link>
          </p>
        </div>

        <div className="p-5 sm:p-6">
          <form className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(event) => event.preventDefault()}>
            <Field label="Account currency" value={form.accountCurrency} placeholder="USD" inputMode="text" onChange={(value) => update("accountCurrency", value)} />
            <Field label="Tick size" value={form.tickSize} placeholder="e.g. 0.01" onChange={(value) => update("tickSize", value)} />
            <Field label="Tick value per 1 lot" value={form.tickValue} placeholder="Currency per tick" onChange={(value) => update("tickValue", value)} />
            <Field label="Volume step" value={form.volumeStep} placeholder="e.g. 0.01" onChange={(value) => update("volumeStep", value)} />
            <Field label="Minimum lot" value={form.minLot} placeholder="e.g. 0.01" onChange={(value) => update("minLot", value)} />
            <Field label="Maximum lot, optional" value={form.maxLot} placeholder="Blank for no cap" onChange={(value) => update("maxLot", value)} />
            <Field label="Stop distance" value={form.stopDistance} placeholder="Price units" onChange={(value) => update("stopDistance", value)} />
            <Field label="Risk amount" value={form.riskAmount} placeholder="Account currency" onChange={(value) => update("riskAmount", value)} />
          </form>

          <div className="panel-subtle mt-5 px-4 py-4 text-sm leading-6 sm:px-5" aria-live="polite">
            {!formStarted ? (
              <p className="text-muted">
                Enter the contract terms and a risk amount. The floored lot size appears here. A blank is not zero.
              </p>
            ) : result.ok ? (
              <div className="space-y-3">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-muted-soft">Suggested lots</p>
                    <p className="num mt-1 text-2xl font-semibold text-accent">{formatLots(result.lots)}</p>
                  </div>
                  <div>
                    <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-muted-soft">Estimated loss at stop</p>
                    <p className="num mt-1 text-xl font-semibold text-negative">
                      {formatSignedMoney(-result.estimatedLoss, result.accountCurrency)}
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-muted-soft">Unused risk</p>
                    <p className="num mt-1 text-xl font-semibold text-foreground">
                      {formatLots(result.unusedRisk)} {result.accountCurrency}
                    </p>
                  </div>
                </div>
                {result.belowMin ? (
                  <p className="text-xs font-medium text-warning">
                    Below the minimum lot, so the size stays at zero instead of stretching the risk.
                  </p>
                ) : null}
                {result.capped ? (
                  <p className="text-xs font-medium text-muted">Capped at the maximum lot.</p>
                ) : null}
                <p className="border-t border-card-border pt-2.5 text-xs text-muted">
                  Raw lots <span className="num font-medium text-foreground">{formatLots(result.rawLots)}</span>. About{" "}
                  <span className="num font-medium text-foreground">{formatLots(result.lossPerLot)}</span> {result.accountCurrency} per lot at the stop. Arithmetic only. No terminal connection and no order.
                </p>
              </div>
            ) : (
              <ul className="space-y-1 text-negative">
                {result.errors.map((code) => (
                  <li key={code}>{FIELD_ERROR[code] ?? code}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      <section id="journal" className="panel overflow-hidden" aria-labelledby="journal-heading">
        <div className="border-b border-card-border px-5 py-5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="journal-heading" className="editorial-title text-2xl font-medium text-foreground">
              Local journal
            </h2>
            <span className="badge badge-neutral">Browser storage only</span>
          </div>
          <p className="notice-warning mt-3 px-4 py-3 text-[13.5px] leading-6">
            An imported file stays in this browser. Importing does not publish it and does not send it to a server. Do not put an account number, password, or server name in the file. Clearing site data, or switching browsers, removes the journal.
          </p>
        </div>

        <div className="p-5 sm:p-6">
          <label className="flex cursor-pointer items-start gap-2.5 text-sm leading-6 text-foreground">
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 rounded border-card-border-strong accent-accent"
              checked={acknowledged}
              onChange={(event) => setAcknowledged(event.target.checked)}
            />
            <span>I understand this import stays local and will not be published.</span>
          </label>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
            <label className="text-sm">
              <span className="sr-only">Choose a CSV or JSON file</span>
              <input
                type="file"
                accept=".csv,.json,text/csv,application/json"
                disabled={!acknowledged}
                onChange={(event) => {
                  void onFile(event.target.files?.[0]);
                  event.target.value = "";
                }}
                className="block w-full max-w-full cursor-pointer text-sm text-muted file:mr-3 file:cursor-pointer file:rounded-[6px] file:border-0 file:bg-accent file:px-3.5 file:py-2 file:text-xs file:font-medium file:text-white file:transition-colors hover:file:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
              />
            </label>
            <button type="button" className="btn btn-ghost" onClick={() => void loadSample()}>
              Load the fictional sample into the local journal
            </button>
          </div>

          <p className="mt-4 rounded-[6px] border border-card-border bg-card-subtle/60 px-3.5 py-2.5 font-mono text-[11.5px] leading-5 text-muted">
            CSV header: recordType,symbol,side,volume,openTime,closeTime,openPrice,closePrice,profit,commission,swap,time,amount,cashflowType. Use trade for a trade row and cashflow for cash, with a positive amount and type deposit or withdrawal. JSON uses closedTrades and cashflows. Account currency comes from the form above; a blank CSV import uses USD.
          </p>

          {errors.length ? (
            <ul className="notice-danger mt-4 list-disc space-y-1 py-3 pl-8 pr-4 text-sm" role="alert">
              {errors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          ) : null}

          {importNote ? (
            <p className="mt-4 rounded-[6px] border border-card-border bg-accent-soft/60 px-3.5 py-2.5 text-sm text-foreground">
              {importNote}
            </p>
          ) : null}

          {!journalReady ? <p className="mt-4 text-sm text-muted">Reading the journal stored in this browser…</p> : null}
          {journalReady && !journal ? (
            <p className="mt-4 text-sm leading-6 text-muted">
              No local journal yet. The public overview does not show what you import here.
            </p>
          ) : null}

          {journal && view ? (
            <div className="mt-6 space-y-5 border-t border-card-border pt-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="badge badge-warning">Unpublished · This browser only</span>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn btn-primary" onClick={exportCsv}>
                    Export CSV
                  </button>
                  <Link href="/pricing/" className="btn btn-ghost">
                    This analysis is free now
                  </Link>
                  <button type="button" className="btn btn-ghost" onClick={clearJournal}>
                    Clear local journal
                  </button>
                </div>
              </div>
              <MetricGrid model={view} />
              <BreakdownPanel view={view} />
              <TradeTable
                trades={view.trades}
                currency={view.currency}
                timeZone={view.timezone}
                empty="The local journal has no closed trades."
              />
            </div>
          ) : null}
        </div>
      </section>

      <section className="panel border-dashed px-5 py-6 sm:px-6" aria-labelledby="planned-heading">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted-soft">Planned scope</p>
            <h2 id="planned-heading" className="editorial-title mt-1 text-2xl font-medium text-foreground">
              Further analysis · planned
            </h2>
            <p className="mt-2 max-w-[64ch] text-sm leading-6 text-muted">
              Position sizing, the symbol and month summaries, fee drag, and CSV export are free and unlocked. What is not built is multi-period comparison and a longer risk report. ${PLANNED_MONTHLY_USD}/month is an illustration of a possible later price. Nothing can be purchased, and there is no payment-success state or login.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2.5">
            <Link href="/pricing/" className="btn btn-ghost">
              Compare free and planned
            </Link>
            <button type="button" className="btn btn-ghost opacity-55" disabled>
              Subscriptions are not yet open
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

function Field({
  label,
  value,
  placeholder,
  onChange,
  inputMode = "decimal",
}: {
  label: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
  inputMode?: "decimal" | "text";
}) {
  const id = label.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
  return (
    <label htmlFor={id} className="block text-sm">
      <span className="font-mono text-[10.5px] font-medium uppercase tracking-[0.09em] text-muted-soft">{label}</span>
      <input
        id={id}
        value={value}
        placeholder={placeholder}
        inputMode={inputMode}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1.5 w-full rounded-[6px] border border-card-border-strong bg-card px-3 py-2 text-sm text-foreground"
      />
    </label>
  );
}

type StoredJournal = {
  published: false;
  savedAt: string;
  feed: PerformanceFeed;
};
