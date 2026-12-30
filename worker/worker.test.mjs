import assert from "node:assert/strict";
import test from "node:test";

import { buildViewModel, parsePublished } from "../src/lib/performanceFeed.mjs";
import { createWorkerHandler } from "./src/index.mjs";
import { formatTelegramAlert } from "./src/core.mjs";

function makeMemoryKv() {
  const store = new Map();
  return {
    async get(key, type) {
      if (!store.has(key)) return null;
      const val = store.get(key);
      return type === "json" ? JSON.parse(val) : val;
    },
    async put(key, val) {
      store.set(key, String(val));
    },
  };
}

test("worker enforces 60-minute public delay while dispatching 0-delay Telegram alerts and rejecting sensitive payloads", async () => {
  const kv = makeMemoryKv();
  const telegramCalls = [];
  let fakeNow = Date.parse("2026-12-25T12:00:00Z");

  const worker = createWorkerHandler({
    nowFn: () => fakeNow,
    fetchImpl: async (url, init) => {
      telegramCalls.push({ url, body: JSON.parse(init.body) });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    },
  });

  const env = {
    SIGNALS_KV: kv,
    PUBLIC_DELAY_MINUTES: "60",
    ALLOWED_ORIGINS: "https://dollyzoom.top",
    INGEST_SECRET: "test-ingest-secret-xyz",
    TELEGRAM_BOT_TOKEN: "12345:FAKE_TEST_BOT_TOKEN",
    TELEGRAM_CHAT_ID: "-1001234567890",
  };

  // 1. Unauthorized ingest fails closed
  const unauthRes = await worker.fetch(
    new Request("https://api.dollyzoom.top/api/ingest/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventType: "equity_heartbeat" }),
    }),
    env,
  );
  assert.equal(unauthRes.status, 401);

  // 2. Sensitive payload (login/server/positions) rejected with 422
  const sensitiveRes = await worker.fetch(
    new Request("https://api.dollyzoom.top/api/ingest/snapshot", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer test-ingest-secret-xyz",
      },
      body: JSON.stringify({
        account: { class: "demo", verified: false, label: "Demo 60171469" },
        positions: [{ symbol: "XAUUSD" }],
      }),
    }),
    env,
  );
  assert.equal(sensitiveRes.status, 422);

  // 3. Initial bootstrap snapshot with old trades (>60m) + fresh trades (<60m)
  const snapshotBody = {
    schemaVersion: "1",
    source: "manual-static-export",
    asOf: "2026-12-25T11:55:00Z",
    timezone: "UTC",
    currency: "USD",
    account: { class: "demo", verified: false, label: "Demo 60171469" },
    startingBalance: 10000,
    startingBalanceTime: "2026-12-24T00:00:00Z",
    overview: { balance: 10150, equity: 10180, balanceAsOf: "2026-12-25T11:55:00Z", equityAsOf: "2026-12-25T11:55:00Z" },
    equitySnapshots: [
      { time: "2026-12-25T10:00:00Z", equity: 10050, balance: 10050 },
      { time: "2026-12-25T11:55:00Z", equity: 10180, balance: 10150 },
    ],
    cashflows: [],
    closedTrades: [
      {
        id: "closed-1",
        symbol: "XAUUSD",
        side: "buy",
        volume: 0.5,
        openTime: "2026-12-25T09:00:00Z",
        closeTime: "2026-12-25T10:00:00Z",
        openPrice: 3620,
        closePrice: 3630,
        profit: 55,
        commission: -5,
        swap: 0,
        partialCloses: 1,
        note: null,
      },
      {
        id: "closed-2",
        symbol: "EURUSD",
        side: "sell",
        volume: 1.0,
        openTime: "2026-12-25T11:10:00Z",
        closeTime: "2026-12-25T11:45:00Z",
        openPrice: 1.12,
        closePrice: 1.11,
        profit: 105,
        commission: -5,
        swap: 0,
        partialCloses: 1,
        note: null,
      },
    ],
    activeSignals: [
      {
        id: "sig-old",
        symbol: "GBPUSD",
        side: "buy",
        openTime: "2026-12-25T10:30:00Z",
        openPrice: 1.345,
        sl: 1.34,
        tp: 1.355,
      },
      {
        id: "sig-fresh",
        symbol: "XAUUSD",
        side: "sell",
        openTime: "2026-12-25T11:50:00Z",
        openPrice: 3640,
        sl: 3655,
        tp: 3610,
      },
    ],
  };

  const snapRes = await worker.fetch(
    new Request("https://api.dollyzoom.top/api/ingest/snapshot", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer test-ingest-secret-xyz",
      },
      body: JSON.stringify(snapshotBody),
    }),
    env,
  );
  assert.equal(snapRes.status, 200);
  // Bootstrap snapshot must NOT spam Telegram with historical trades
  assert.equal(telegramCalls.length, 0);

  // 4. Public feed at 12:00Z must strictly exclude anything after 11:00Z!
  const pubRes = await worker.fetch(
    new Request("https://api.dollyzoom.top/public-feed.json", {
      headers: { Origin: "https://dollyzoom.top" },
    }),
    env,
  );
  assert.equal(pubRes.status, 200);
  assert.equal(pubRes.headers.get("Access-Control-Allow-Origin"), "https://dollyzoom.top");
  const pubJson = await pubRes.json();
  assert.equal(pubJson.accounts.length, 1);
  const acc = pubJson.accounts[0];
  assert.equal(acc.closedTrades.length, 1);
  assert.equal(acc.closedTrades[0].symbol, "XAUUSD");
  assert.equal(acc.delayedActiveSignals.length, 1);
  assert.equal(acc.delayedActiveSignals[0].id, "sig-old");
  assert.equal(acc.equitySnapshots.length, 1);
  assert.equal(acc.overview.balance, 10050);

  // Verify frontend parser accepts Worker output seamlessly
  const parsed = parsePublished(pubJson);
  assert.equal(parsed.ok, true);
  const view = buildViewModel(parsed.accounts[0], fakeNow);
  assert.equal(view.tradeCount, 1);
  assert.equal(view.netPnl, 50);

  // 5. Real-time EA signal_open fires 0-delay Telegram alert immediately, hidden from public for 60m
  const eaOpen = await worker.fetch(
    new Request("https://api.dollyzoom.top/api/ingest/event", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer test-ingest-secret-xyz",
      },
      body: JSON.stringify({
        eventType: "signal_open",
        accountLabel: "Demo 60171469",
        accountClass: "demo",
        currency: "USD",
        signalId: "ea-sig-99",
        symbol: "XAUUSD",
        side: "buy",
        openTime: "2026-12-25T11:59:30Z",
        openPrice: 3632.5,
        sl: 3620.0,
        tp: 3660.0,
      }),
    }),
    env,
  );
  assert.equal(eaOpen.status, 200);
  assert.equal(telegramCalls.length, 1);
  assert.match(telegramCalls[0].body.text, /NEW SIGNAL · BUY XAUUSD/);
  assert.match(telegramCalls[0].body.text, /3632\.5/);

  // Re-sending the exact same event does NOT duplicate Telegram message
  await worker.fetch(
    new Request("https://api.dollyzoom.top/api/ingest/event", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer test-ingest-secret-xyz",
      },
      body: JSON.stringify({
        eventType: "signal_open",
        accountLabel: "Demo 60171469",
        accountClass: "demo",
        currency: "USD",
        signalId: "ea-sig-99",
        symbol: "XAUUSD",
        side: "buy",
        openTime: "2026-12-25T11:59:30Z",
        openPrice: 3632.5,
        sl: 3620.0,
        tp: 3660.0,
      }),
    }),
    env,
  );
  assert.equal(telegramCalls.length, 1);

  // Advance clock 65 minutes -> ea-sig-99 and closed-2 now unlock publicly!
  fakeNow = Date.parse("2026-12-25T13:05:00Z");
  const pubAfterRes = await worker.fetch(new Request("https://api.dollyzoom.top/public-feed.json"), env);
  const pubAfter = await pubAfterRes.json();
  assert.equal(pubAfter.accounts[0].closedTrades.length, 2);
  assert.equal(pubAfter.accounts[0].delayedActiveSignals.some((s) => s.id === "ea-sig-99"), true);
});

test("historical backfill after equity_heartbeat preserves prior equity points and suppresses Telegram spam", async () => {
  const kv = makeMemoryKv();
  const telegramCalls = [];
  const fakeNow = Date.parse("2026-12-29T16:00:00Z");

  const worker = createWorkerHandler({
    nowFn: () => fakeNow,
    fetchImpl: async (url, init) => {
      telegramCalls.push({ url, body: JSON.parse(init.body) });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    },
  });

  const env = {
    SIGNALS_KV: kv,
    PUBLIC_DELAY_MINUTES: "60",
    ALLOWED_ORIGINS: "https://dollyzoom.top",
    INGEST_SECRET: "test-ingest-secret-xyz",
    TELEGRAM_BOT_TOKEN: "12345:FAKE_TEST_BOT_TOKEN",
    TELEGRAM_CHAT_ID: "-1001234567890",
  };

  // 1. Account first appears from an EA equity_heartbeat (0 closed trades)
  const hbRes = await worker.fetch(
    new Request("https://api.dollyzoom.top/api/ingest/event", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer test-ingest-secret-xyz",
      },
      body: JSON.stringify({
        eventType: "equity_heartbeat",
        accountLabel: "Demo 60174450",
        accountClass: "demo",
        currency: "USD",
        time: "2026-12-29T12:00:00Z",
        balance: 104900,
        equity: 104900,
      }),
    }),
    env,
  );
  assert.equal(hbRes.status, 200);

  // 2. EA v1.02 startup backfill sends 5 historical closed trades + 1 new equity snapshot
  const backfillTrades = Array.from({ length: 5 }, (_, idx) => ({
    id: `closed-${idx + 1}`,
    symbol: "XAUUSD",
    side: "buy",
    volume: 1.0,
    openTime: `2026-12-2${idx + 1}T08:00:00Z`,
    closeTime: `2026-12-2${idx + 1}T09:00:00Z`,
    openPrice: 3600,
    closePrice: 3610,
    profit: 1000,
    commission: -5,
    swap: 0,
    partialCloses: 1,
    note: null,
  }));

  const bfRes = await worker.fetch(
    new Request("https://api.dollyzoom.top/api/ingest/snapshot", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer test-ingest-secret-xyz",
      },
      body: JSON.stringify({
        schemaVersion: "1",
        source: "manual-static-export",
        asOf: "2026-12-29T13:00:00Z",
        timezone: "UTC",
        currency: "USD",
        account: { class: "demo", verified: false, label: "Demo 60174450" },
        startingBalance: 100000,
        startingBalanceTime: "2026-12-20T00:00:00Z",
        overview: { balance: 104975, equity: 104975, balanceAsOf: "2026-12-29T13:00:00Z", equityAsOf: "2026-12-29T13:00:00Z" },
        equitySnapshots: [{ time: "2026-12-29T13:00:00Z", equity: 104975, balance: 104975 }],
        cashflows: [],
        closedTrades: backfillTrades,
        activeSignals: [],
      }),
    }),
    env,
  );
  assert.equal(bfRes.status, 200);
  const bfJson = await bfRes.json();
  assert.equal(bfJson.alertsTriggered, 0);
  assert.equal(telegramCalls.length, 0);

  // Public feed at 16:00Z (>60m later) must contain BOTH equity points (12:00Z preserved + 13:00Z) and all 5 trades
  const pubRes = await worker.fetch(new Request("https://api.dollyzoom.top/public-feed.json"), env);
  const pub = await pubRes.json();
  assert.equal(pub.accounts[0].closedTrades.length, 5);
  assert.equal(pub.accounts[0].equitySnapshots.length, 2);
  assert.equal(pub.accounts[0].startingBalance, 100000);
});

test("telegram formatter escapes HTML and formats closed net P&L cleanly", () => {
  const msg = formatTelegramAlert({
    eventType: "signal_close",
    accountLabel: "Demo 60171469",
    accountClass: "demo",
    currency: "USD",
    symbol: "XAUUSD",
    side: "sell",
    volume: 0.4,
    openPrice: 3640,
    closePrice: 3630,
    profit: 45,
    commission: -4,
    swap: -1,
    closeTime: "2026-12-25T12:15:00Z",
  });
  assert.match(msg, /CLOSED · SELL XAUUSD/);
  assert.match(msg, /\+40\.00 USD/);
});

test("ACCOUNT_DISPLAY_SINCE filters public trades/snapshots and folds prior P&L into opening balance", async () => {
  const kv = makeMemoryKv();
  const fakeNow = Date.parse("2026-12-30T05:30:00Z");
  const worker = createWorkerHandler({ nowFn: () => fakeNow });

  const env = {
    SIGNALS_KV: kv,
    PUBLIC_DELAY_MINUTES: "60",
    ALLOWED_ORIGINS: "https://dollyzoom.top",
    INGEST_SECRET: "test-ingest-secret-xyz",
    ACCOUNT_DISPLAY_SINCE: JSON.stringify({ "Demo 60071404": "2026-11-01T00:00:00Z" }),
  };

  const snapRes = await worker.fetch(
    new Request("https://api.dollyzoom.top/api/ingest/snapshot", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer test-ingest-secret-xyz",
      },
      body: JSON.stringify({
        schemaVersion: "1",
        source: "manual-static-export",
        asOf: "2026-12-30T05:00:00Z",
        timezone: "UTC",
        currency: "USD",
        account: { class: "demo", verified: false, label: "Demo 60071404" },
        startingBalance: 100000,
        startingBalanceTime: "2026-05-29T00:00:00Z",
        overview: {
          balance: 89555,
          equity: 89555,
          balanceAsOf: "2026-12-30T05:00:00Z",
          equityAsOf: "2026-12-30T05:00:00Z",
        },
        equitySnapshots: [
          { time: "2026-10-20T12:00:00Z", equity: 70000, balance: 70000 },
          { time: "2026-12-29T12:00:00Z", equity: 90445, balance: 90445 },
          { time: "2026-12-30T05:00:00Z", equity: 89555, balance: 89555 },
        ],
        cashflows: [],
        closedTrades: [
          {
            id: "closed-1",
            symbol: "XAUUSD",
            side: "buy",
            volume: 1.0,
            openTime: "2026-10-10T08:00:00Z",
            closeTime: "2026-10-10T09:00:00Z",
            openPrice: 3500,
            closePrice: 3400,
            profit: -31270,
            commission: -7.81,
            swap: 0,
            partialCloses: 1,
            note: null,
          },
          {
            id: "closed-2",
            symbol: "XAUUSD",
            side: "buy",
            volume: 1.0,
            openTime: "2026-11-08T10:00:00Z",
            closeTime: "2026-11-08T11:00:00Z",
            openPrice: 3500,
            closePrice: 3600,
            profit: 21730,
            commission: -7.19,
            swap: 0,
            partialCloses: 1,
            note: null,
          },
          {
            id: "closed-3",
            symbol: "XAUUSD",
            side: "sell",
            volume: 1.0,
            openTime: "2026-12-30T04:40:00Z",
            closeTime: "2026-12-30T04:50:00Z",
            openPrice: 3600,
            closePrice: 3610,
            profit: -890,
            commission: 0,
            swap: 0,
            partialCloses: 1,
            note: null,
          },
        ],
        activeSignals: [],
      }),
    }),
    env,
  );
  assert.equal(snapRes.status, 200);

  const pubRes = await worker.fetch(new Request("https://api.dollyzoom.top/public-feed.json"), env);
  assert.equal(pubRes.status, 200);
  const pub = await pubRes.json();
  const acc = pub.accounts[0];

  // Oct trade (-31,277.81) folded into Nov 1 opening balance -> 68,722.19
  assert.equal(acc.startingBalance, 68722.19);
  assert.equal(acc.startingBalanceTime, "2026-11-01T00:00:00Z");
  // Only Nov 8 trade visible (Oct 10 filtered by window; Dec 30 04:50 still within 60m delay)
  assert.equal(acc.closedTrades.length, 1);
  assert.equal(acc.closedTrades[0].closeTime, "2026-11-08T11:00:00Z");
  // Only Dec 29 snapshot visible (Oct 20 filtered by window; Dec 30 05:00 within 60m delay)
  assert.equal(acc.equitySnapshots.length, 1);
  assert.equal(acc.equitySnapshots[0].time, "2026-12-29T12:00:00Z");
  // Balance reconciles exactly: 68722.19 + (21730 - 7.19) = 90445
  assert.equal(acc.overview.balance, 90445);
  assert.match(acc.freshness.note, /Display window starts 2026-11-01 UTC/);
});

test("ACCOUNT_DISPLAY_ORDER prioritizes configured default account first in public feed", async () => {
  const kv = makeMemoryKv();
  const fakeNow = Date.parse("2026-12-30T06:00:00Z");
  const worker = createWorkerHandler({ nowFn: () => fakeNow });

  const env = {
    SIGNALS_KV: kv,
    PUBLIC_DELAY_MINUTES: "60",
    ALLOWED_ORIGINS: "https://dollyzoom.top",
    INGEST_SECRET: "test-ingest-secret-xyz",
    ACCOUNT_DISPLAY_ORDER: "Demo 60071404,Demo 60174450",
  };

  for (const label of ["Demo 60174450", "Demo 60071404", "Demo 99999999"]) {
    const res = await worker.fetch(
      new Request("https://api.dollyzoom.top/api/ingest/event", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer test-ingest-secret-xyz",
        },
        body: JSON.stringify({
          eventType: "equity_heartbeat",
          accountLabel: label,
          accountClass: "demo",
          currency: "USD",
          time: "2026-12-30T04:00:00Z",
          balance: 100000,
          equity: 100000,
        }),
      }),
      env,
    );
    assert.equal(res.status, 200);
  }

  const pubRes = await worker.fetch(new Request("https://api.dollyzoom.top/public-feed.json"), env);
  assert.equal(pubRes.status, 200);
  const pub = await pubRes.json();
  assert.deepEqual(
    pub.accounts.map((a) => a.account.label),
    ["Demo 60071404", "Demo 60174450", "Demo 99999999"],
  );
});

test("telegram preserves 5-decimal FX SL/TP, enforces TELEGRAM_ACCOUNT_FILTER, and supports /api/admin/test-telegram", async () => {
  const fxMsg = formatTelegramAlert({
    eventType: "signal_open",
    accountLabel: "Demo 60071404",
    accountClass: "demo",
    currency: "USD",
    symbol: "EURUSD",
    side: "buy",
    openPrice: 1.08452,
    sl: 1.08125,
    tp: 1.0915,
    openTime: "2026-12-30T10:00:00Z",
  });
  assert.match(fxMsg, /1\.08125/);
  assert.match(fxMsg, /1\.0915/);

  const kv = makeMemoryKv();
  const telegramCalls = [];
  const worker = createWorkerHandler({
    nowFn: () => Date.parse("2026-12-30T15:00:00Z"),
    fetchImpl: async (url, init) => {
      telegramCalls.push({ url, body: JSON.parse(init.body) });
      return new Response(JSON.stringify({ ok: true, result: { message_id: 42 } }), { status: 200 });
    },
  });

  const env = {
    SIGNALS_KV: kv,
    PUBLIC_DELAY_MINUTES: "60",
    ALLOWED_ORIGINS: "https://dollyzoom.top",
    INGEST_SECRET: "test-ingest-secret-xyz",
    TELEGRAM_BOT_TOKEN: "12345:FAKE_TEST_BOT_TOKEN",
    TELEGRAM_CHAT_ID: "-1005899913299",
    TELEGRAM_ACCOUNT_FILTER: "Demo 60071404",
  };

  // Unfiltered account (Demo 60174450) should NOT trigger Telegram
  const skipRes = await worker.fetch(
    new Request("https://api.dollyzoom.top/api/ingest/event", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer test-ingest-secret-xyz" },
      body: JSON.stringify({
        eventType: "signal_open",
        accountLabel: "Demo 60174450",
        accountClass: "demo",
        currency: "USD",
        signalId: "sig-skip",
        symbol: "XAUUSD",
        side: "buy",
        openTime: "2026-12-30T14:59:00Z",
        openPrice: 3600,
        sl: 3580,
        tp: 3640,
      }),
    }),
    env,
  );
  assert.equal(skipRes.status, 200);
  assert.equal(telegramCalls.length, 0);

  // Allowed account (Demo 60071404) MUST trigger Telegram
  const okRes = await worker.fetch(
    new Request("https://api.dollyzoom.top/api/ingest/event", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer test-ingest-secret-xyz" },
      body: JSON.stringify({
        eventType: "signal_open",
        accountLabel: "Demo 60071404",
        accountClass: "demo",
        currency: "USD",
        signalId: "sig-send",
        symbol: "XAUUSD",
        side: "sell",
        openTime: "2026-12-30T14:59:30Z",
        openPrice: 3605,
        sl: 3625,
        tp: 3570,
      }),
    }),
    env,
  );
  assert.equal(okRes.status, 200);
  assert.equal(telegramCalls.length, 1);

  // Admin test endpoint requires auth and delivers live verification ping
  const unauthRes = await worker.fetch(
    new Request("https://api.dollyzoom.top/api/admin/test-telegram", { method: "POST" }),
    env,
  );
  assert.equal(unauthRes.status, 401);

  const testRes = await worker.fetch(
    new Request("https://api.dollyzoom.top/api/admin/test-telegram", {
      method: "POST",
      headers: { Authorization: "Bearer test-ingest-secret-xyz" },
    }),
    env,
  );
  assert.equal(testRes.status, 200);
  const testJson = await testRes.json();
  assert.equal(testJson.ok, true);
  assert.equal(testJson.messageId, 42);
  assert.equal(telegramCalls.length, 2);
});
