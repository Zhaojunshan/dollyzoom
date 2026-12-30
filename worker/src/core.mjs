/**
 * Core sanitization, server-enforced 60-minute delay filtering, event state reducer,
 * and 0-delay Telegram alert formatting for the MT5 signal Cloudflare Worker.
 */

const FORBIDDEN_KEYS = new Set([
  "password",
  "login",
  "server",
  "accountnumber",
  "accountid",
  "account_number",
  "investor",
  "investorpassword",
  "session",
  "token",
  "secret",
  "apikey",
  "api_key",
  "positions",
  "openpositions",
  "open_positions",
  "orders",
  "deals",
]);

const VALID_CLASSES = new Set(["unknown", "demo", "live", "contest"]);
const MAX_SENT_IDS = 500;
const MAX_SNAPSHOTS = 4000;
const MAX_TRADES = 4500;

export function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 1e8) / 1e8;
}

export function isIsoTime(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(value) && Number.isFinite(Date.parse(value));
}

export function containsForbidden(value) {
  const stack = [value];
  while (stack.length) {
    const current = stack.pop();
    if (!current || typeof current !== "object") continue;
    if (Array.isArray(current)) {
      stack.push(...current);
      continue;
    }
    for (const [key, child] of Object.entries(current)) {
      const normalized = String(key).toLowerCase().replace(/[^a-z0-9_]/g, "");
      if (FORBIDDEN_KEYS.has(normalized)) return true;
      stack.push(child);
    }
  }
  return false;
}

export function constantTimeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || !a || !b) return false;
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function sanitizeActiveSignal(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (typeof raw.id !== "string" || !raw.id || raw.id.length > 64) return null;
  if (typeof raw.symbol !== "string" || !/^[A-Z0-9._]{1,24}$/.test(raw.symbol)) return null;
  if (raw.side !== "buy" && raw.side !== "sell") return null;
  if (!isIsoTime(raw.openTime)) return null;
  if (typeof raw.openPrice !== "number" || !Number.isFinite(raw.openPrice) || raw.openPrice <= 0) return null;
  const sl = raw.sl == null || raw.sl === 0 ? null : Number(raw.sl);
  const tp = raw.tp == null || raw.tp === 0 ? null : Number(raw.tp);
  if (sl != null && !Number.isFinite(sl)) return null;
  if (tp != null && !Number.isFinite(tp)) return null;
  return {
    id: raw.id,
    symbol: raw.symbol,
    side: raw.side,
    openTime: raw.openTime,
    openPrice: roundMoney(raw.openPrice),
    sl: sl == null ? null : roundMoney(sl),
    tp: tp == null ? null : roundMoney(tp),
  };
}

function sanitizeClosedTrade(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (typeof raw.id !== "string" || !raw.id || raw.id.length > 64) return null;
  if (typeof raw.symbol !== "string" || !/^[A-Z0-9._]{1,24}$/.test(raw.symbol)) return null;
  if (raw.side !== "buy" && raw.side !== "sell") return null;
  if (typeof raw.volume !== "number" || !Number.isFinite(raw.volume) || raw.volume <= 0) return null;
  if (!isIsoTime(raw.openTime) || !isIsoTime(raw.closeTime)) return null;
  if (Date.parse(raw.closeTime) < Date.parse(raw.openTime)) return null;
  for (const field of ["openPrice", "closePrice", "profit", "commission", "swap"]) {
    if (typeof raw[field] !== "number" || !Number.isFinite(raw[field])) return null;
  }
  const partialCloses = Number.isInteger(raw.partialCloses) && raw.partialCloses >= 1 ? raw.partialCloses : 1;
  return {
    id: raw.id,
    symbol: raw.symbol,
    side: raw.side,
    volume: roundMoney(raw.volume),
    openTime: raw.openTime,
    closeTime: raw.closeTime,
    openPrice: roundMoney(raw.openPrice),
    closePrice: roundMoney(raw.closePrice),
    profit: roundMoney(raw.profit),
    commission: roundMoney(raw.commission),
    swap: roundMoney(raw.swap),
    partialCloses,
    note: raw.note === "aggregated-partial-closes" ? "aggregated-partial-closes" : null,
  };
}

function sanitizeSnapshotPoint(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (!isIsoTime(raw.time)) return null;
  if (typeof raw.equity !== "number" || !Number.isFinite(raw.equity)) return null;
  if (raw.balance != null && (typeof raw.balance !== "number" || !Number.isFinite(raw.balance))) return null;
  return {
    time: raw.time,
    equity: roundMoney(raw.equity),
    balance: raw.balance == null ? null : roundMoney(raw.balance),
  };
}

function sanitizeCashflow(raw, index) {
  if (!raw || typeof raw !== "object") return null;
  if (!isIsoTime(raw.time)) return null;
  if (raw.type !== "deposit" && raw.type !== "withdrawal") return null;
  if (typeof raw.amount !== "number" || !Number.isFinite(raw.amount) || raw.amount <= 0) return null;
  return {
    id: typeof raw.id === "string" && raw.id ? raw.id : `cashflow-${index + 1}`,
    time: raw.time,
    type: raw.type,
    amount: roundMoney(raw.amount),
  };
}

export function sanitizeAccountSnapshot(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "invalid" };
  }
  if (containsForbidden(raw)) {
    return { ok: false, error: "sensitive" };
  }
  if (raw.localOnly === true) {
    return { ok: false, error: "local-only" };
  }
  const account = raw.account;
  if (!account || typeof account !== "object") return { ok: false, error: "invalid-account" };
  const label = typeof account.label === "string" ? account.label.trim() : "";
  if (!label || label.length > 40) return { ok: false, error: "invalid-label" };
  const accountClass = VALID_CLASSES.has(account.class) ? account.class : "unknown";
  const currency = typeof raw.currency === "string" && /^[A-Z]{3}$/.test(raw.currency) ? raw.currency : "USD";
  const timezone = typeof raw.timezone === "string" && raw.timezone.length <= 64 ? raw.timezone : "UTC";
  const asOf = isIsoTime(raw.asOf) ? raw.asOf : new Date().toISOString().replace(/\.\d{3}Z$/, "Z");

  const closedTrades = Array.isArray(raw.closedTrades)
    ? raw.closedTrades.map(sanitizeClosedTrade).filter(Boolean).slice(-MAX_TRADES)
    : [];
  closedTrades.sort((a, b) => Date.parse(a.closeTime) - Date.parse(b.closeTime) || a.symbol.localeCompare(b.symbol));

  const activeSignals = Array.isArray(raw.activeSignals)
    ? raw.activeSignals.map(sanitizeActiveSignal).filter(Boolean).slice(-200)
    : [];

  const equitySnapshots = Array.isArray(raw.equitySnapshots)
    ? raw.equitySnapshots.map(sanitizeSnapshotPoint).filter(Boolean).slice(-MAX_SNAPSHOTS)
    : [];
  equitySnapshots.sort((a, b) => Date.parse(a.time) - Date.parse(b.time));

  const cashflows = Array.isArray(raw.cashflows)
    ? raw.cashflows.map(sanitizeCashflow).filter(Boolean)
    : [];

  const startingBalance =
    typeof raw.startingBalance === "number" && Number.isFinite(raw.startingBalance)
      ? roundMoney(raw.startingBalance)
      : null;
  const startingBalanceTime =
    startingBalance != null && isIsoTime(raw.startingBalanceTime) ? raw.startingBalanceTime : null;

  const overview = raw.overview && typeof raw.overview === "object" ? raw.overview : {};
  const balance =
    typeof overview.balance === "number" && Number.isFinite(overview.balance) ? roundMoney(overview.balance) : null;
  const equity =
    typeof overview.equity === "number" && Number.isFinite(overview.equity) ? roundMoney(overview.equity) : null;

  const warnings = Array.isArray(raw.warnings)
    ? raw.warnings
        .filter((w) => w && typeof w.code === "string" && Number.isInteger(w.count) && w.count >= 1)
        .map((w) => ({ code: w.code, count: w.count }))
    : [];

  return {
    ok: true,
    account: {
      schemaVersion: "1",
      source: "manual-static-export",
      asOf,
      timezone,
      currency,
      account: {
        class: accountClass,
        verified: false,
        label,
      },
      freshness: {
        kind: "static-snapshot",
        note:
          typeof raw.freshness?.note === "string" && raw.freshness.note.trim()
            ? raw.freshness.note.trim().slice(0, 380)
            : "Read-only MT5 feed snapshot.",
      },
      startingBalance,
      startingBalanceTime,
      overview: {
        balance,
        equity,
        balanceAsOf: balance != null ? (isIsoTime(overview.balanceAsOf) ? overview.balanceAsOf : asOf) : null,
        equityAsOf: equity != null ? (isIsoTime(overview.equityAsOf) ? overview.equityAsOf : asOf) : null,
      },
      equitySnapshots,
      equitySnapshotsNote:
        typeof raw.equitySnapshotsNote === "string" ? raw.equitySnapshotsNote.slice(0, 380) : null,
      cashflows,
      closedTrades,
      activeSignals,
      warnings,
      limits: Array.isArray(raw.limits)
        ? raw.limits.filter((item) => typeof item === "string" && item.length > 0 && item.length < 80)
        : ["closed-positions-only"],
    },
  };
}

export function sanitizeSignalEvent(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "invalid" };
  }
  if (containsForbidden(raw)) {
    return { ok: false, error: "sensitive" };
  }
  const eventType = raw.eventType;
  if (!["signal_open", "signal_modify", "signal_close", "equity_heartbeat"].includes(eventType)) {
    return { ok: false, error: "unsupported-event-type" };
  }
  const accountLabel = typeof raw.accountLabel === "string" ? raw.accountLabel.trim() : "";
  if (!accountLabel || accountLabel.length > 40) return { ok: false, error: "invalid-label" };
  const accountClass = VALID_CLASSES.has(raw.accountClass) ? raw.accountClass : "demo";
  const currency = typeof raw.currency === "string" && /^[A-Z]{3}$/.test(raw.currency) ? raw.currency : "USD";
  const time = isIsoTime(raw.time) ? raw.time : new Date().toISOString().replace(/\.\d{3}Z$/, "Z");

  if (eventType === "equity_heartbeat") {
    if (typeof raw.equity !== "number" || !Number.isFinite(raw.equity)) {
      return { ok: false, error: "invalid-equity" };
    }
    const balance =
      typeof raw.balance === "number" && Number.isFinite(raw.balance) ? roundMoney(raw.balance) : null;
    return {
      ok: true,
      event: {
        eventType,
        accountLabel,
        accountClass,
        currency,
        time,
        equity: roundMoney(raw.equity),
        balance,
      },
    };
  }

  const signalId = typeof raw.signalId === "string" ? raw.signalId.trim() : "";
  if (!signalId || signalId.length > 64) return { ok: false, error: "invalid-signal-id" };
  const symbol = typeof raw.symbol === "string" ? raw.symbol.trim().toUpperCase() : "";
  if (!/^[A-Z0-9._]{1,24}$/.test(symbol)) return { ok: false, error: "invalid-symbol" };
  const side = raw.side === "buy" || raw.side === "sell" ? raw.side : null;
  if (!side) return { ok: false, error: "invalid-side" };

  const sl = raw.sl == null || raw.sl === 0 ? null : Number(raw.sl);
  const tp = raw.tp == null || raw.tp === 0 ? null : Number(raw.tp);
  if ((sl != null && !Number.isFinite(sl)) || (tp != null && !Number.isFinite(tp))) {
    return { ok: false, error: "invalid-sl-tp" };
  }

  if (eventType === "signal_open" || eventType === "signal_modify") {
    if (typeof raw.openPrice !== "number" || !Number.isFinite(raw.openPrice) || raw.openPrice <= 0) {
      return { ok: false, error: "invalid-open-price" };
    }
    const openTime = isIsoTime(raw.openTime) ? raw.openTime : time;
    return {
      ok: true,
      event: {
        eventType,
        accountLabel,
        accountClass,
        currency,
        time,
        signalId,
        symbol,
        side,
        openTime,
        openPrice: roundMoney(raw.openPrice),
        sl: sl == null ? null : roundMoney(sl),
        tp: tp == null ? null : roundMoney(tp),
      },
    };
  }

  // signal_close
  for (const field of ["volume", "openPrice", "closePrice", "profit", "commission", "swap"]) {
    if (typeof raw[field] !== "number" || !Number.isFinite(raw[field])) {
      return { ok: false, error: `invalid-${field}` };
    }
  }
  if (raw.volume <= 0 || raw.openPrice <= 0 || raw.closePrice <= 0) {
    return { ok: false, error: "invalid-close-values" };
  }
  const openTime = isIsoTime(raw.openTime) ? raw.openTime : time;
  const closeTime = isIsoTime(raw.closeTime) ? raw.closeTime : time;
  return {
    ok: true,
    event: {
      eventType,
      accountLabel,
      accountClass,
      currency,
      time: closeTime,
      signalId,
      symbol,
      side,
      volume: roundMoney(raw.volume),
      openTime: Date.parse(openTime) <= Date.parse(closeTime) ? openTime : closeTime,
      closeTime,
      openPrice: roundMoney(raw.openPrice),
      closePrice: roundMoney(raw.closePrice),
      profit: roundMoney(raw.profit),
      commission: roundMoney(raw.commission),
      swap: roundMoney(raw.swap),
      sl: sl == null ? null : roundMoney(sl),
      tp: tp == null ? null : roundMoney(tp),
    },
  };
}

function createEmptyStoredAccount(label, accountClass, currency, time) {
  return {
    schemaVersion: "1",
    source: "manual-static-export",
    asOf: time,
    timezone: "UTC",
    currency,
    account: { class: accountClass, verified: false, label },
    freshness: { kind: "static-snapshot", note: "Real-time MT5 listener feed." },
    startingBalance: null,
    startingBalanceTime: null,
    overview: { balance: null, equity: null, balanceAsOf: null, equityAsOf: null },
    equitySnapshots: [],
    equitySnapshotsNote: "Recorded by MT5 heartbeat snapshots.",
    cashflows: [],
    closedTrades: [],
    activeSignals: [],
    warnings: [],
    limits: ["closed-positions-only"],
  };
}

export function applyEventToAccount(existingAccount, event) {
  const account = existingAccount
    ? structuredClone(existingAccount)
    : createEmptyStoredAccount(event.accountLabel, event.accountClass, event.currency, event.time);

  account.asOf =
    !account.asOf || Date.parse(event.time) >= Date.parse(account.asOf) ? event.time : account.asOf;
  account.account.class = event.accountClass;
  account.account.verified = false;
  account.currency = event.currency;

  if (event.eventType === "equity_heartbeat") {
    const snapshots = Array.isArray(account.equitySnapshots) ? account.equitySnapshots : [];
    const last = snapshots[snapshots.length - 1];
    if (!last || last.time !== event.time || last.equity !== event.equity) {
      snapshots.push({ time: event.time, equity: event.equity, balance: event.balance });
      snapshots.sort((a, b) => Date.parse(a.time) - Date.parse(b.time));
      account.equitySnapshots = snapshots.slice(-MAX_SNAPSHOTS);
    }
    account.overview = {
      balance: event.balance ?? account.overview?.balance ?? null,
      equity: event.equity,
      balanceAsOf: event.balance != null ? event.time : account.overview?.balanceAsOf ?? null,
      equityAsOf: event.time,
    };
    return { account, alertEvent: null, alertKey: null };
  }

  const active = Array.isArray(account.activeSignals) ? account.activeSignals : [];

  if (event.eventType === "signal_open") {
    const idx = active.findIndex((item) => item.id === event.signalId);
    const nextSig = {
      id: event.signalId,
      symbol: event.symbol,
      side: event.side,
      openTime: event.openTime,
      openPrice: event.openPrice,
      sl: event.sl,
      tp: event.tp,
    };
    if (idx >= 0) active[idx] = nextSig;
    else active.push(nextSig);
    account.activeSignals = active.slice(-200);
    return {
      account,
      alertEvent: event,
      alertKey: `open:${event.accountLabel}:${event.signalId}`,
    };
  }

  if (event.eventType === "signal_modify") {
    const idx = active.findIndex((item) => item.id === event.signalId);
    const prev = idx >= 0 ? active[idx] : null;
    const changed = !prev || prev.sl !== event.sl || prev.tp !== event.tp;
    const nextSig = {
      id: event.signalId,
      symbol: event.symbol,
      side: event.side,
      openTime: prev?.openTime ?? event.openTime,
      openPrice: prev?.openPrice ?? event.openPrice,
      sl: event.sl,
      tp: event.tp,
    };
    if (idx >= 0) active[idx] = nextSig;
    else active.push(nextSig);
    account.activeSignals = active.slice(-200);
    return {
      account,
      alertEvent: changed ? event : null,
      alertKey: changed ? `mod:${event.accountLabel}:${event.signalId}:${event.sl ?? "n"}:${event.tp ?? "n"}` : null,
    };
  }

  // signal_close
  account.activeSignals = active.filter((item) => item.id !== event.signalId);
  const trades = Array.isArray(account.closedTrades) ? account.closedTrades : [];
  const dupKey = `${event.symbol}|${event.side}|${event.openTime}|${event.closeTime}|${event.volume}`;
  const alreadyPresent = trades.some(
    (t) => `${t.symbol}|${t.side}|${t.openTime}|${t.closeTime}|${t.volume}` === dupKey,
  );
  if (!alreadyPresent) {
    trades.push({
      id: event.signalId.slice(0, 40),
      symbol: event.symbol,
      side: event.side,
      volume: event.volume,
      openTime: event.openTime,
      closeTime: event.closeTime,
      openPrice: event.openPrice,
      closePrice: event.closePrice,
      profit: event.profit,
      commission: event.commission,
      swap: event.swap,
      partialCloses: 1,
      note: null,
    });
    trades.sort((a, b) => Date.parse(a.closeTime) - Date.parse(b.closeTime) || a.symbol.localeCompare(b.symbol));
    account.closedTrades = trades.slice(-MAX_TRADES);
  }
  return {
    account,
    alertEvent: event,
    alertKey: `close:${event.accountLabel}:${event.signalId}:${event.closeTime}`,
  };
}

function tradeFingerprint(label, trade) {
  return `close:${label}:${trade.symbol}:${trade.side}:${trade.openTime}:${trade.closeTime}:${trade.volume}`;
}

export function diffSnapshotAlerts(previousAccount, nextAccount, sentIdsList = []) {
  const sentSet = new Set(Array.isArray(sentIdsList) ? sentIdsList : []);
  const label = nextAccount.account.label;
  const alerts = [];

  // Bootstrap guard: on first ingest or when upgrading an event-only stub (0 closed trades)
  // via bulk historical backfill, seed seen keys without spamming old history to Telegram.
  if (
    !previousAccount ||
    ((previousAccount.closedTrades?.length ?? 0) === 0 && (nextAccount.closedTrades?.length ?? 0) > 3)
  ) {
    for (const sig of nextAccount.activeSignals ?? []) {
      sentSet.add(`open:${label}:${sig.id}`);
    }
    for (const trade of nextAccount.closedTrades ?? []) {
      sentSet.add(tradeFingerprint(label, trade));
    }
    return { alerts: [], nextSentIds: [...sentSet].slice(-MAX_SENT_IDS) };
  }

  for (const sig of nextAccount.activeSignals ?? []) {
    const key = `open:${label}:${sig.id}`;
    if (!sentSet.has(key)) {
      sentSet.add(key);
      alerts.push({
        eventType: "signal_open",
        accountLabel: label,
        accountClass: nextAccount.account.class,
        currency: nextAccount.currency,
        time: sig.openTime,
        signalId: sig.id,
        symbol: sig.symbol,
        side: sig.side,
        openTime: sig.openTime,
        openPrice: sig.openPrice,
        sl: sig.sl,
        tp: sig.tp,
      });
    }
  }

  for (const trade of nextAccount.closedTrades ?? []) {
    const key = tradeFingerprint(label, trade);
    if (!sentSet.has(key)) {
      sentSet.add(key);
      alerts.push({
        eventType: "signal_close",
        accountLabel: label,
        accountClass: nextAccount.account.class,
        currency: nextAccount.currency,
        time: trade.closeTime,
        signalId: trade.id,
        symbol: trade.symbol,
        side: trade.side,
        volume: trade.volume,
        openTime: trade.openTime,
        closeTime: trade.closeTime,
        openPrice: trade.openPrice,
        closePrice: trade.closePrice,
        profit: trade.profit,
        commission: trade.commission,
        swap: trade.swap,
      });
    }
  }

  return { alerts, nextSentIds: [...sentSet].slice(-MAX_SENT_IDS) };
}

/**
 * Enforce strict server-side delay cutoff (default 60 minutes) and optional per-account display start date.
 * Nothing newer than `nowMs - delayMinutes * 60_000` can ever leave the public endpoint.
 * When `displaySinceIso` is provided, earlier closed P&L and cashflows are folded into the window's
 * opening balance so reconstructed balance reconciles exactly with real account balance.
 */
export function filterAccountForPublicDelay(account, nowMs, delayMinutes = 60, displaySinceIso = null) {
  const cutoffMs = nowMs - Math.max(0, Number(delayMinutes) || 60) * 60_000;
  const cutoffIso = new Date(cutoffMs).toISOString().replace(/\.\d{3}Z$/, "Z");

  const parsedSinceMs = typeof displaySinceIso === "string" && displaySinceIso.trim()
    ? Date.parse(displaySinceIso.trim())
    : NaN;
  const hasSince = Number.isFinite(parsedSinceMs);
  const sinceIso = hasSince ? new Date(parsedSinceMs).toISOString().replace(/\.\d{3}Z$/, "Z") : null;

  const eligibleTrades = (account.closedTrades ?? [])
    .filter((trade) => Date.parse(trade.closeTime) <= cutoffMs)
    .sort((a, b) => Date.parse(a.closeTime) - Date.parse(b.closeTime) || a.symbol.localeCompare(b.symbol));

  const eligibleCashflows = (account.cashflows ?? [])
    .filter((cf) => Date.parse(cf.time) <= cutoffMs)
    .sort((a, b) => Date.parse(a.time) - Date.parse(b.time));

  let effectiveStartingBalance = account.startingBalance ?? null;
  let effectiveStartingBalanceTime = account.startingBalanceTime ?? null;

  let windowTrades = eligibleTrades;
  let windowCashflows = eligibleCashflows;

  if (hasSince) {
    let priorTradeNet = 0;
    windowTrades = [];
    for (const trade of eligibleTrades) {
      if (Date.parse(trade.closeTime) < parsedSinceMs) {
        priorTradeNet += trade.profit + trade.commission + trade.swap;
      } else {
        windowTrades.push(trade);
      }
    }

    let priorCashflowNet = 0;
    windowCashflows = [];
    for (const cf of eligibleCashflows) {
      if (Date.parse(cf.time) < parsedSinceMs) {
        priorCashflowNet += cf.type === "withdrawal" ? -cf.amount : cf.amount;
      } else {
        windowCashflows.push(cf);
      }
    }

    if (effectiveStartingBalance != null) {
      effectiveStartingBalance = roundMoney(effectiveStartingBalance + priorTradeNet + priorCashflowNet);
      effectiveStartingBalanceTime = sinceIso;
    }
  }

  const delayedTrades = windowTrades.map((trade, index) => ({
    ...trade,
    id: `closed-${index + 1}`,
  }));

  const delayedActiveSignals = (account.activeSignals ?? [])
    .filter((sig) => Date.parse(sig.openTime) <= cutoffMs)
    .sort((a, b) => Date.parse(b.openTime) - Date.parse(a.openTime));

  const delayedCashflows = windowCashflows.map((cf, index) => ({ ...cf, id: `cashflow-${index + 1}` }));

  const delayedSnapshots = (account.equitySnapshots ?? [])
    .filter((shot) => {
      const ms = Date.parse(shot.time);
      return ms <= cutoffMs && (!hasSince || ms >= parsedSinceMs);
    })
    .sort((a, b) => Date.parse(a.time) - Date.parse(b.time));

  const lastShot = delayedSnapshots[delayedSnapshots.length - 1] ?? null;

  let delayedBalance = lastShot?.balance ?? null;
  if (delayedBalance == null && effectiveStartingBalance != null) {
    const cfNet = delayedCashflows.reduce((sum, cf) => sum + (cf.type === "withdrawal" ? -cf.amount : cf.amount), 0);
    const tradeNetSum = delayedTrades.reduce((sum, t) => sum + t.profit + t.commission + t.swap, 0);
    delayedBalance = roundMoney(effectiveStartingBalance + cfNet + tradeNetSum);
  }
  const delayedEquity = lastShot?.equity ?? null;

  const rawAsOfMs = account.asOf ? Date.parse(account.asOf) : cutoffMs;
  const effectiveAsOf = Number.isFinite(rawAsOfMs) && rawAsOfMs < cutoffMs ? account.asOf : cutoffIso;
  const windowNote = hasSince
    ? ` Display window starts ${sinceIso.slice(0, 10)} UTC (prior closed history carried into opening balance).`
    : "";

  return {
    schemaVersion: "1",
    source: "manual-static-export",
    asOf: effectiveAsOf,
    timezone: account.timezone || "UTC",
    currency: account.currency || "USD",
    account: {
      class: account.account?.class || "demo",
      verified: false,
      label: account.account?.label || "Account",
    },
    freshness: {
      kind: "static-snapshot",
      note: `Server-enforced ${delayMinutes}-minute delayed public feed. Events within the last ${delayMinutes} minutes are withheld.${windowNote}`,
    },
    startingBalance: effectiveStartingBalance,
    startingBalanceTime: effectiveStartingBalanceTime,
    overview: {
      balance: delayedBalance,
      equity: delayedEquity,
      balanceAsOf: delayedBalance != null ? (lastShot?.time ?? effectiveAsOf) : null,
      equityAsOf: delayedEquity != null ? lastShot.time : null,
    },
    equitySnapshots: delayedSnapshots,
    equitySnapshotsNote: account.equitySnapshotsNote ?? null,
    cashflows: delayedCashflows,
    closedTrades: delayedTrades,
    delayedActiveSignals,
    warnings: account.warnings ?? [],
    limits: account.limits ?? ["closed-positions-only"],
  };
}

export function buildPublicAccountSet(storedAccounts, nowMs, delayMinutes = 60, displaySinceByLabel = null) {
  const sinceMap = displaySinceByLabel && typeof displaySinceByLabel === "object" ? displaySinceByLabel : null;
  const accounts = storedAccounts.map((acc) => {
    const label = acc?.account?.label;
    const displaySince = label && sinceMap && typeof sinceMap[label] === "string" ? sinceMap[label] : null;
    return filterAccountForPublicDelay(acc, nowMs, delayMinutes, displaySince);
  });
  return {
    schemaVersion: "1",
    source: "manual-static-export",
    kind: "account-set",
    note: `Server-enforced ${delayMinutes}-minute delayed public MT5 feed. Published records remain unverified.`,
    accounts,
  };
}

function escapeHtml(text) {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function formatNum(value) {
  if (value == null || !Number.isFinite(Number(value))) return "None";
  const n = Number(value);
  if (Math.abs(n) >= 100) {
    return n.toFixed(2).replace(/\.00$/, "");
  }
  return n.toFixed(5).replace(/\.?0+$/, "");
}

function formatSigned(value, currency) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "—";
  const sign = n > 0 ? "+" : n < 0 ? "-" : "";
  return `${sign}${Math.abs(n).toFixed(2)} ${currency || "USD"}`;
}

export function formatTelegramAlert(event) {
  const sideLabel = event.side === "buy" ? "BUY" : "SELL";
  const sideDot = event.side === "buy" ? "🟢" : "🔴";
  const classTag = event.accountClass === "demo" ? " [DEMO]" : "";
  const headerAccount = `${escapeHtml(event.accountLabel)}${classTag}`;

  if (event.eventType === "signal_open") {
    return [
      `${sideDot} <b>NEW SIGNAL · ${sideLabel} ${escapeHtml(event.symbol)}</b>`,
      `Account: <code>${headerAccount}</code>`,
      `Entry: <code>${escapeHtml(String(event.openPrice))}</code>`,
      `SL: <code>${escapeHtml(formatNum(event.sl))}</code>  |  TP: <code>${escapeHtml(formatNum(event.tp))}</code>`,
      `Time (UTC): <code>${escapeHtml(event.openTime)}</code>`,
      `<i>Zero-delay member alert · Not financial advice</i>`,
    ].join("\n");
  }

  if (event.eventType === "signal_modify") {
    return [
      `✏️ <b>SL/TP UPDATE · ${sideLabel} ${escapeHtml(event.symbol)}</b>`,
      `Account: <code>${headerAccount}</code>`,
      `Entry: <code>${escapeHtml(String(event.openPrice))}</code>`,
      `New SL: <code>${escapeHtml(formatNum(event.sl))}</code>  |  New TP: <code>${escapeHtml(formatNum(event.tp))}</code>`,
      `Time (UTC): <code>${escapeHtml(event.time)}</code>`,
    ].join("\n");
  }

  const net = roundMoney((event.profit ?? 0) + (event.commission ?? 0) + (event.swap ?? 0));
  const netMark = net > 0 ? "✅" : net < 0 ? "🔻" : "➖";
  return [
    `${netMark} <b>CLOSED · ${sideLabel} ${escapeHtml(event.symbol)}</b>`,
    `Account: <code>${headerAccount}</code>`,
    `Price: <code>${escapeHtml(String(event.openPrice))} → ${escapeHtml(String(event.closePrice))}</code> (${escapeHtml(String(event.volume))} lots)`,
    `Net P&amp;L (after fees): <b>${escapeHtml(formatSigned(net, event.currency))}</b>`,
    `Closed (UTC): <code>${escapeHtml(event.closeTime)}</code>`,
  ].join("\n");
}
