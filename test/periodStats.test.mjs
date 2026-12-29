import assert from "node:assert/strict";
import test from "node:test";

import { buildViewModel, parseFeed } from "../src/lib/performanceFeed.mjs";
import { buildPeriodStats } from "../src/lib/periodStats.mjs";

const sampleFeed = parseFeed({
  schemaVersion: "1",
  source: "manual-static-export",
  asOf: "2026-12-29T12:00:00Z",
  timezone: "UTC",
  currency: "USD",
  account: { class: "demo", verified: false, label: "Demo Test" },
  freshness: { kind: "static-snapshot", note: "test" },
  startingBalance: 100000,
  startingBalanceTime: "2026-12-20T00:00:00Z",
  overview: {
    balance: 101140,
    equity: 101140,
    balanceAsOf: "2026-12-29T12:00:00Z",
    equityAsOf: "2026-12-29T12:00:00Z",
  },
  equitySnapshots: [],
  cashflows: [],
  closedTrades: [
    {
      id: "closed-1",
      symbol: "XAUUSD",
      side: "buy",
      volume: 1.0,
      openTime: "2026-12-28T08:00:00Z",
      closeTime: "2026-12-28T09:00:00Z",
      openPrice: 3600,
      closePrice: 3615,
      profit: 1500,
      commission: -5,
      swap: 0,
      partialCloses: 1,
      note: null,
    },
    {
      id: "closed-2",
      symbol: "XAUUSD",
      side: "sell",
      volume: 0.5,
      openTime: "2026-12-28T10:00:00Z",
      closeTime: "2026-12-28T11:00:00Z",
      openPrice: 3615,
      closePrice: 3620,
      profit: -250,
      commission: -5,
      swap: 0,
      partialCloses: 1,
      note: null,
    },
    {
      id: "closed-3",
      symbol: "EURUSD",
      side: "buy",
      volume: 0.1,
      openTime: "2026-12-29T08:00:00Z",
      closeTime: "2026-12-29T09:00:00Z",
      openPrice: 1.1,
      closePrice: 1.09,
      profit: -100,
      commission: 0,
      swap: 0,
      partialCloses: 1,
      note: null,
    },
  ],
  warnings: [],
});

test("buildPeriodStats groups daily, weekly, and monthly metrics with exact running balance and intraday dip", () => {
  assert.equal(sampleFeed.ok, true);
  const vm = buildViewModel(sampleFeed.feed, Date.parse("2026-12-29T14:00:00Z"));
  const daily = buildPeriodStats(vm, "day");

  assert.equal(daily.available, true);
  assert.equal(daily.rows.length, 2);
  // Newest first
  assert.equal(daily.rows[0].key, "2026-12-29");
  assert.equal(daily.rows[0].lots, 0.1);
  assert.equal(daily.rows[0].tradeCount, 1);
  assert.equal(daily.rows[0].netPnl, -100);
  assert.equal(daily.rows[0].startBalance, 101240);
  assert.equal(daily.rows[0].endBalance, 101140);
  assert.equal(daily.rows[0].closedDip, -100);

  assert.equal(daily.rows[1].key, "2026-12-28");
  assert.equal(daily.rows[1].lots, 1.5);
  assert.equal(daily.rows[1].tradeCount, 2);
  assert.equal(daily.rows[1].winRate, 0.5);
  assert.equal(daily.rows[1].netPnl, 1240);
  assert.equal(daily.rows[1].fees, -10);
  assert.equal(daily.rows[1].startBalance, 100000);
  assert.equal(daily.rows[1].endBalance, 101240);
  assert.equal(daily.rows[1].closedDip, -255);

  assert.equal(daily.totals.lots, 1.6);
  assert.equal(daily.totals.tradeCount, 3);
  assert.equal(daily.totals.netPnl, 1140);
  assert.equal(daily.totals.endingBalance, 101140);
  assert.equal(daily.totals.profitablePeriods, 1);
  assert.equal(daily.totals.losingPeriods, 1);

  const weekly = buildPeriodStats(vm, "week");
  assert.equal(weekly.rows.length, 1);
  assert.equal(weekly.rows[0].tradeCount, 3);
  assert.equal(weekly.rows[0].netPnl, 1140);

  const monthly = buildPeriodStats(vm, "month");
  assert.equal(monthly.rows.length, 1);
  assert.equal(monthly.rows[0].key, "2026-12");
  assert.equal(monthly.rows[0].endBalance, 101140);
});
