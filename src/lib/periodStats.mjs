/**
 * Closed-trade period statistics (Daily / Weekly / Monthly).
 * Purely derived from published closed trades, starting balance, and cashflows.
 * Never fabricates floating intraday drawdown.
 */

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function round4(value) {
  return Math.round((Number(value) + Number.EPSILON) * 10000) / 10000;
}

function resolveZone(timeZone) {
  if (!timeZone) return "UTC";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format(new Date(0));
    return timeZone;
  } catch {
    return "UTC";
  }
}

function datePartsInZone(iso, zone) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = Number(parts.find((p) => p.type === "year")?.value);
  const month = Number(parts.find((p) => p.type === "month")?.value);
  const day = Number(parts.find((p) => p.type === "day")?.value);
  if (!year || !month || !day) return null;
  return { year, month, day };
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

function isoWeekBucket(year, month, day) {
  const d = new Date(Date.UTC(year, month - 1, day));
  const dayNum = d.getUTCDay() || 7; // Mon=1 .. Sun=7
  const monday = new Date(d);
  monday.setUTCDate(d.getUTCDate() - (dayNum - 1));
  const thursday = new Date(monday);
  thursday.setUTCDate(monday.getUTCDate() + 3);
  const isoYear = thursday.getUTCFullYear();
  const yearStart = new Date(Date.UTC(isoYear, 0, 1));
  const weekNo = Math.ceil(((thursday - yearStart) / 86400000 + 1) / 7);
  const key = `${isoYear}-W${pad2(weekNo)}`;
  const monLabel = `${monday.getUTCFullYear()}-${pad2(monday.getUTCMonth() + 1)}-${pad2(monday.getUTCDate())}`;
  return { key, label: `${key} (${monLabel})` };
}

function periodBucket(iso, granularity, zone) {
  const parts = datePartsInZone(iso, zone);
  if (!parts) return null;
  const { year, month, day } = parts;
  if (granularity === "month") {
    const key = `${year}-${pad2(month)}`;
    return { key, label: key };
  }
  if (granularity === "week") {
    return isoWeekBucket(year, month, day);
  }
  const key = `${year}-${pad2(month)}-${pad2(day)}`;
  return { key, label: key };
}

function signedCashflow(cf) {
  if (!cf || typeof cf.amount !== "number") return 0;
  return cf.type === "withdrawal" ? -cf.amount : cf.amount;
}

/**
 * Build period performance rows for Daily, Weekly, or Monthly views.
 * @param {import("./performanceFeed.mjs").ViewModel} model - ViewModel returned by buildViewModel()
 * @param {"day" | "week" | "month"} granularity
 */
export function buildPeriodStats(model, granularity = "day") {
  const zone = resolveZone(model?.timezone);
  const currency = model?.currency ?? null;
  const trades = Array.isArray(model?.trades) ? model.trades : [];
  const cashflows = Array.isArray(model?.cashflows) ? model.cashflows : [];
  const hasStartBalance = typeof model?.startingBalance === "number" && Number.isFinite(model.startingBalance);

  if (model?.status === "unconnected" || trades.length === 0) {
    return {
      available: false,
      zoneLabel: zone,
      currency,
      granularity,
      rows: [],
      chronologicalRows: [],
      totals: null,
    };
  }

  // Merge closed trades and cashflows chronologically so running balance is exact per period
  const events = [];
  for (const trade of trades) {
    const ms = Date.parse(trade.closeTime);
    if (!Number.isFinite(ms)) continue;
    const net =
      typeof trade.net === "number"
        ? trade.net
        : round2((trade.profit ?? 0) + (trade.commission ?? 0) + (trade.swap ?? 0));
    const fees = round2((trade.commission ?? 0) + (trade.swap ?? 0));
    events.push({ kind: "trade", ms, time: trade.closeTime, trade, net, fees });
  }
  for (const cf of cashflows) {
    const ms = Date.parse(cf.time);
    if (!Number.isFinite(ms)) continue;
    events.push({ kind: "cashflow", ms, time: cf.time, amount: signedCashflow(cf) });
  }
  events.sort((a, b) => a.ms - b.ms || (a.kind === "cashflow" ? -1 : 1));

  const buckets = new Map();
  let runningBalance = hasStartBalance ? model.startingBalance : null;

  for (const ev of events) {
    const bucket = periodBucket(ev.time, granularity, zone);
    if (!bucket) continue;

    if (!buckets.has(bucket.key)) {
      buckets.set(bucket.key, {
        key: bucket.key,
        label: bucket.label,
        lots: 0,
        tradeCount: 0,
        wins: 0,
        losses: 0,
        netPnl: 0,
        fees: 0,
        cashflow: 0,
        startBalance: runningBalance,
        endBalance: runningBalance,
        intraPeak: 0,
        intraRunning: 0,
        closedDip: 0,
      });
    }

    const row = buckets.get(bucket.key);
    if (ev.kind === "cashflow") {
      row.cashflow = round2(row.cashflow + ev.amount);
      if (runningBalance != null) {
        runningBalance = round2(runningBalance + ev.amount);
        row.endBalance = runningBalance;
      }
    } else {
      row.lots = round4(row.lots + (Number(ev.trade.volume) || 0));
      row.tradeCount += 1;
      if (ev.net > 0) row.wins += 1;
      else if (ev.net < 0) row.losses += 1;
      row.netPnl = round2(row.netPnl + ev.net);
      row.fees = round2(row.fees + ev.fees);

      row.intraRunning = round2(row.intraRunning + ev.net);
      if (row.intraRunning > row.intraPeak) {
        row.intraPeak = row.intraRunning;
      }
      const dip = round2(row.intraRunning - row.intraPeak);
      if (dip < row.closedDip) {
        row.closedDip = dip;
      }

      if (runningBalance != null) {
        runningBalance = round2(runningBalance + ev.net);
        row.endBalance = runningBalance;
      }
    }
  }

  // Keep only periods that had at least 1 closed trade (or non-zero cashflow)
  const chronologicalRows = [...buckets.values()]
    .filter((row) => row.tradeCount > 0 || Math.abs(row.cashflow) > 0)
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((row) => {
      const baseBal = row.startBalance != null && row.startBalance > 0 ? row.startBalance : null;
      return {
        key: row.key,
        label: row.label,
        lots: round2(row.lots),
        tradeCount: row.tradeCount,
        wins: row.wins,
        losses: row.losses,
        winRate: row.tradeCount > 0 ? row.wins / row.tradeCount : null,
        netPnl: row.netPnl,
        fees: row.fees,
        cashflow: row.cashflow,
        startBalance: row.startBalance,
        endBalance: row.endBalance,
        returnPct: baseBal != null ? row.netPnl / baseBal : null,
        closedDip: row.closedDip,
        closedDipPct: baseBal != null ? row.closedDip / baseBal : null,
      };
    });

  const rows = [...chronologicalRows].reverse();

  const totalLots = round2(chronologicalRows.reduce((s, r) => s + r.lots, 0));
  const totalTrades = chronologicalRows.reduce((s, r) => s + r.tradeCount, 0);
  const totalWins = chronologicalRows.reduce((s, r) => s + r.wins, 0);
  const totalNetPnl = round2(chronologicalRows.reduce((s, r) => s + r.netPnl, 0));
  const totalFees = round2(chronologicalRows.reduce((s, r) => s + r.fees, 0));
  const totalCashflow = round2(chronologicalRows.reduce((s, r) => s + r.cashflow, 0));
  const worstClosedDip = round2(
    chronologicalRows.reduce((min, r) => (r.closedDip < min ? r.closedDip : min), 0),
  );
  const worstClosedDipPct = chronologicalRows.reduce((min, r) => {
    if (r.closedDipPct == null) return min;
    return min == null || r.closedDipPct < min ? r.closedDipPct : min;
  }, null);

  const profitablePeriods = chronologicalRows.filter((r) => r.netPnl > 0).length;
  const losingPeriods = chronologicalRows.filter((r) => r.netPnl < 0).length;
  const startBal = hasStartBalance && model.startingBalance > 0 ? model.startingBalance : null;
  const endingBalance = chronologicalRows.length ? chronologicalRows[chronologicalRows.length - 1].endBalance : null;
  const totalReturnPct =
    model?.dietz?.available && typeof model.dietz.rate === "number"
      ? model.dietz.rate
      : startBal != null
        ? totalNetPnl / startBal
        : null;

  return {
    available: true,
    zoneLabel: zone,
    currency,
    granularity,
    rows,
    chronologicalRows,
    totals: {
      periodCount: chronologicalRows.length,
      profitablePeriods,
      losingPeriods,
      lots: totalLots,
      tradeCount: totalTrades,
      winRate: totalTrades > 0 ? totalWins / totalTrades : null,
      netPnl: totalNetPnl,
      returnPct: totalReturnPct,
      fees: totalFees,
      cashflow: totalCashflow,
      endingBalance,
      worstClosedDip,
      worstClosedDipPct,
    },
  };
}
