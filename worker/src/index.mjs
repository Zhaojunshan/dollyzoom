import {
  applyEventToAccount,
  buildPublicAccountSet,
  constantTimeEqual,
  diffSnapshotAlerts,
  formatTelegramAlert,
  sanitizeAccountSnapshot,
  sanitizeSignalEvent,
} from "./core.mjs";

const KV_STATE_KEY = "mt5:state:v1";
const KV_SENT_KEY = "mt5:telegram-sent:v1";

function parseAllowedOrigins(env) {
  const raw = env.ALLOWED_ORIGINS || "https://dollyzoom.top,http://localhost:3000";
  return new Set(
    raw
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean),
  );
}

function parseAccountDisplaySince(env) {
  const raw = (env.ACCOUNT_DISPLAY_SINCE || "").trim();
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function parseAccountDisplayOrder(env) {
  const raw = (env.ACCOUNT_DISPLAY_ORDER || "").trim();
  if (!raw) return [];
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function orderAccountLabels(labels, preferredOrder) {
  if (!preferredOrder.length) return labels;
  const preferredSet = new Set(preferredOrder);
  const availableSet = new Set(labels);
  const head = preferredOrder.filter((label) => availableSet.has(label));
  const tail = labels.filter((label) => !preferredSet.has(label));
  return [...head, ...tail];
}

function corsHeaders(request, env) {
  const origin = request.headers.get("Origin");
  const allowed = parseAllowedOrigins(env);
  const headers = {
    "Vary": "Origin",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
  };
  if (origin && allowed.has(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

function jsonResponse(data, status, request, env, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...corsHeaders(request, env),
      ...extraHeaders,
    },
  });
}

function readBearer(request) {
  const auth = request.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return "";
  return auth.slice(7).trim();
}

async function loadState(env) {
  const raw = await env.SIGNALS_KV.get(KV_STATE_KEY, "json");
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.order) || !raw.accounts) {
    return { order: [], accounts: {} };
  }
  return raw;
}

async function saveState(env, state) {
  await env.SIGNALS_KV.put(KV_STATE_KEY, JSON.stringify(state));
}

async function loadSentIds(env) {
  const raw = await env.SIGNALS_KV.get(KV_SENT_KEY, "json");
  return Array.isArray(raw) ? raw : [];
}

async function saveSentIds(env, sentIds) {
  await env.SIGNALS_KV.put(KV_SENT_KEY, JSON.stringify(sentIds.slice(-500)));
}

function parseTelegramAccountFilter(env) {
  const raw = (env.TELEGRAM_ACCOUNT_FILTER || "").trim();
  if (!raw) return null;
  const list = raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  return list.length ? new Set(list) : null;
}

async function dispatchTelegramAlerts(env, alerts, fetchImpl = fetch) {
  const botToken = (env.TELEGRAM_BOT_TOKEN || "").trim();
  const chatId = (env.TELEGRAM_CHAT_ID || "").trim();
  const filterSet = parseTelegramAccountFilter(env);
  const filteredAlerts = filterSet
    ? alerts.filter((a) => filterSet.has(a.accountLabel))
    : alerts;
  if (!botToken || !chatId || !filteredAlerts.length) {
    return { sent: 0, skipped: alerts.length };
  }
  let sent = 0;
  for (const alert of filteredAlerts) {
    const text = formatTelegramAlert(alert);
    const res = await fetchImpl(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
    });
    if (res.ok) sent += 1;
  }
  return { sent, skipped: alerts.length - sent };
}

export function createWorkerHandler(deps = {}) {
  const fetchImpl = deps.fetchImpl || fetch;
  const nowFn = deps.nowFn || (() => Date.now());

  return {
    async fetch(request, env, ctx) {
      const url = new URL(request.url);
      const delayMinutes = Math.max(0, Number(env.PUBLIC_DELAY_MINUTES ?? 60) || 60);

      if (request.method === "OPTIONS") {
        return new Response(null, { status: 204, headers: corsHeaders(request, env) });
      }

      if (request.method === "GET" && url.pathname === "/health") {
        const state = await loadState(env);
        const filterSet = parseTelegramAccountFilter(env);
        return jsonResponse(
          {
            ok: true,
            delayMinutes,
            accountsStored: state.order.length,
            telegramConfigured: Boolean((env.TELEGRAM_BOT_TOKEN || "").trim() && (env.TELEGRAM_CHAT_ID || "").trim()),
            telegramAccountFilter: filterSet ? [...filterSet] : null,
          },
          200,
          request,
          env,
          { "Cache-Control": "no-store" },
        );
      }

      if (request.method === "GET" && url.pathname === "/public-feed.json") {
        const state = await loadState(env);
        if (state.order.length === 0) {
          return jsonResponse({ ok: false, error: "no-accounts-yet" }, 404, request, env, {
            "Cache-Control": "no-store",
          });
        }
        const sortedLabels = orderAccountLabels(state.order, parseAccountDisplayOrder(env));
        const orderedAccounts = sortedLabels.map((label) => state.accounts[label]).filter(Boolean);
        const displaySinceMap = parseAccountDisplaySince(env);
        const payload = buildPublicAccountSet(orderedAccounts, nowFn(), delayMinutes, displaySinceMap);
        return jsonResponse(payload, 200, request, env, {
          "Cache-Control": "public, max-age=30",
        });
      }

      if (request.method === "GET" && url.pathname === "/api/member/live-feed.json") {
        const expected = (env.MEMBER_FEED_SECRET || env.INGEST_SECRET || "").trim();
        const provided = readBearer(request);
        if (!expected || !constantTimeEqual(provided, expected)) {
          return jsonResponse({ ok: false, error: "unauthorized" }, 401, request, env, {
            "Cache-Control": "no-store",
          });
        }
        const state = await loadState(env);
        const orderedAccounts = state.order.map((label) => state.accounts[label]).filter(Boolean);
        return jsonResponse(
          {
            schemaVersion: "1",
            kind: "member-live-set",
            delayMinutes: 0,
            accounts: orderedAccounts,
          },
          200,
          request,
          env,
          { "Cache-Control": "no-store" },
        );
      }

      if (request.method === "POST" && url.pathname === "/api/admin/test-telegram") {
        const expected = (env.INGEST_SECRET || "").trim();
        const provided = readBearer(request);
        if (!expected || !constantTimeEqual(provided, expected)) {
          return jsonResponse({ ok: false, error: "unauthorized" }, 401, request, env, {
            "Cache-Control": "no-store",
          });
        }
        const botToken = (env.TELEGRAM_BOT_TOKEN || "").trim();
        const chatId = (env.TELEGRAM_CHAT_ID || "").trim();
        if (!botToken || !chatId) {
          return jsonResponse({ ok: false, error: "telegram-not-configured" }, 400, request, env, {
            "Cache-Control": "no-store",
          });
        }
        const nowIso = new Date(nowFn()).toISOString().replace(/\.\d{3}Z$/, "Z");
        const text = [
          "🔔 <b>TRADE JOURNAL · LIVE SIGNAL CHANNEL CONNECTED</b>",
          "Zero-delay MT5 signal delivery from <code>api.dollyzoom.top</code> is now active.",
          `Verified at (UTC): <code>${nowIso}</code>`,
          "<i>Public site dollyzoom.top remains 60-minute delayed. Not financial advice.</i>",
        ].join("\n");
        const res = await fetchImpl(`https://api.telegram.org/bot${botToken}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: chatId,
            text,
            parse_mode: "HTML",
            disable_web_page_preview: true,
          }),
        });
        let tgBody = null;
        try {
          tgBody = await res.json();
        } catch {
          tgBody = null;
        }
        return jsonResponse(
          {
            ok: res.ok && Boolean(tgBody?.ok),
            telegramStatus: res.status,
            messageId: tgBody?.result?.message_id ?? null,
            description: tgBody?.description ?? null,
          },
          res.ok ? 200 : 502,
          request,
          env,
          { "Cache-Control": "no-store" },
        );
      }

      if (request.method === "POST" && url.pathname === "/api/ingest/snapshot") {
        const expected = (env.INGEST_SECRET || "").trim();
        const provided = readBearer(request);
        if (!expected || !constantTimeEqual(provided, expected)) {
          return jsonResponse({ ok: false, error: "unauthorized" }, 401, request, env);
        }
        let body;
        try {
          body = await request.json();
        } catch {
          return jsonResponse({ ok: false, error: "invalid-json" }, 400, request, env);
        }

        const incomingList = Array.isArray(body?.accounts) ? body.accounts : [body];
        if (!incomingList.length || incomingList.length > 20) {
          return jsonResponse({ ok: false, error: "invalid-account-count" }, 400, request, env);
        }

        const sanitized = [];
        for (const item of incomingList) {
          const check = sanitizeAccountSnapshot(item);
          if (!check.ok) {
            return jsonResponse({ ok: false, error: check.error }, check.error === "sensitive" ? 422 : 400, request, env);
          }
          sanitized.push(check.account);
        }

        const state = await loadState(env);
        let sentIds = await loadSentIds(env);
        const pendingAlerts = [];

        for (const account of sanitized) {
          const label = account.account.label;
          const prev = state.accounts[label] ?? null;
          // Preserve previously accumulated periodic equity snapshots when a snapshot backfill arrives.
          if (prev && Array.isArray(prev.equitySnapshots) && prev.equitySnapshots.length > 0) {
            const byTime = new Map();
            for (const pt of prev.equitySnapshots) {
              if (pt && typeof pt.time === "string") byTime.set(pt.time, pt);
            }
            for (const pt of account.equitySnapshots ?? []) {
              if (pt && typeof pt.time === "string") byTime.set(pt.time, pt);
            }
            account.equitySnapshots = [...byTime.values()]
              .sort((a, b) => Date.parse(a.time) - Date.parse(b.time))
              .slice(-4000);
          }
          const diff = diffSnapshotAlerts(prev, account, sentIds);
          sentIds = diff.nextSentIds;
          pendingAlerts.push(...diff.alerts);
          state.accounts[label] = account;
          if (!state.order.includes(label)) state.order.push(label);
        }

        await saveState(env, state);
        await saveSentIds(env, sentIds);

        let telegramResult = { sent: 0, skipped: pendingAlerts.length };
        if (pendingAlerts.length > 0) {
          const sendTask = dispatchTelegramAlerts(env, pendingAlerts, fetchImpl);
          if (ctx && typeof ctx.waitUntil === "function") {
            ctx.waitUntil(sendTask);
            telegramResult = { queued: pendingAlerts.length };
          } else {
            telegramResult = await sendTask;
          }
        }

        return jsonResponse(
          {
            ok: true,
            accountsUpdated: sanitized.map((a) => a.account.label),
            alertsTriggered: pendingAlerts.length,
            telegram: telegramResult,
          },
          200,
          request,
          env,
        );
      }

      if (request.method === "POST" && url.pathname === "/api/ingest/event") {
        const expected = (env.INGEST_SECRET || "").trim();
        const provided = readBearer(request);
        if (!expected || !constantTimeEqual(provided, expected)) {
          return jsonResponse({ ok: false, error: "unauthorized" }, 401, request, env);
        }
        let body;
        try {
          body = await request.json();
        } catch {
          return jsonResponse({ ok: false, error: "invalid-json" }, 400, request, env);
        }

        const parsed = sanitizeSignalEvent(body);
        if (!parsed.ok) {
          return jsonResponse({ ok: false, error: parsed.error }, parsed.error === "sensitive" ? 422 : 400, request, env);
        }

        const event = parsed.event;
        const state = await loadState(env);
        const sentIds = await loadSentIds(env);
        const prev = state.accounts[event.accountLabel] ?? null;
        const { account, alertEvent, alertKey } = applyEventToAccount(prev, event);

        state.accounts[event.accountLabel] = account;
        if (!state.order.includes(event.accountLabel)) state.order.push(event.accountLabel);
        await saveState(env, state);

        const shouldAlert = Boolean(alertEvent && alertKey && !sentIds.includes(alertKey));
        let telegramResult = { sent: 0, skipped: 0 };
        if (shouldAlert) {
          sentIds.push(alertKey);
          await saveSentIds(env, sentIds);
          const sendTask = dispatchTelegramAlerts(env, [alertEvent], fetchImpl);
          if (ctx && typeof ctx.waitUntil === "function") {
            ctx.waitUntil(sendTask);
            telegramResult = { queued: 1 };
          } else {
            telegramResult = await sendTask;
          }
        }

        return jsonResponse(
          {
            ok: true,
            eventType: event.eventType,
            accountLabel: event.accountLabel,
            alertDispatched: shouldAlert,
            telegram: telegramResult,
          },
          200,
          request,
          env,
        );
      }

      return jsonResponse({ ok: false, error: "not-found" }, 404, request, env);
    },
  };
}

export default createWorkerHandler();
