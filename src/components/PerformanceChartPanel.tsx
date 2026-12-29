"use client";

import { useId, useMemo, useState } from "react";

import { formatMoney, formatPercent, formatSignedMoney, formatTime } from "@/lib/format.mjs";

type Point = { time: string; value: number };
type ChartPoint = { time: string; value: number; dayKey?: string; isStart?: boolean };

type PerformanceChartPanelProps = {
  balancePoints: Point[];
  equityPoints: Point[];
  pnlPoints: Point[];
  startingBalance: number | null;
  maxBalanceDrop: number | null;
  maxPnlDrawdown: number | null;
  dietzRate: number | null;
  currency: string | null;
  timeZone: string | null;
  equitySnapshotsNote: string | null;
  status: string;
};

type MetricMode = "balance" | "pnl";
type ScaleMode = "daily" | "sequence" | "time";

function computeNiceTicks(rawMin: number, rawMax: number, targetCount = 5) {
  let lo = rawMin;
  let hi = rawMax;
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return { min: 0, max: 1, ticks: [0, 1] };
  if (lo === hi) {
    const pad = Math.abs(lo) * 0.02 || 100;
    lo -= pad;
    hi += pad;
  }
  const range = hi - lo;
  const roughStep = range / Math.max(2, targetCount - 1);
  const mag = Math.pow(10, Math.floor(Math.log10(roughStep)));
  const norm = roughStep / mag;
  let niceNorm = 1;
  if (norm <= 1.2) niceNorm = 1;
  else if (norm <= 2.2) niceNorm = 2;
  else if (norm <= 2.8) niceNorm = 2.5;
  else if (norm <= 5.5) niceNorm = 5;
  else niceNorm = 10;
  const step = niceNorm * mag;
  const niceMin = Math.floor((lo - range * 0.06) / step) * step;
  const niceMax = Math.ceil((hi + range * 0.08) / step) * step;
  const ticks: number[] = [];
  for (let v = niceMin; v <= niceMax + step * 0.001; v += step) {
    ticks.push(Math.round(v * 100) / 100);
    if (ticks.length > 10) break;
  }
  return { min: niceMin, max: niceMax, ticks };
}

function formatAxisMoney(value: number) {
  if (Math.abs(value % 1) < 0.001) {
    return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);
  }
  return formatMoney(value, null);
}

function dateKeyInZone(iso: string, timeZone: string | null) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10);
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: timeZone || "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  } catch {
    return iso.slice(0, 10);
  }
}

function formatShortDate(iso: string, timeZone: string | null) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: timeZone || "UTC",
      month: "short",
      day: "2-digit",
    }).format(date);
  } catch {
    return iso.slice(5, 10);
  }
}

function aggregateDailyEndOfDay(points: Point[], baseline: number | null, timeZone: string | null): ChartPoint[] {
  if (points.length < 2) return [];
  const byDay = new Map<string, Point>();
  for (const pt of points) {
    const key = dateKeyInZone(pt.time, timeZone);
    byDay.set(key, pt);
  }
  const days = [...byDay.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  if (days.length < 2) return [];

  const result: ChartPoint[] = [];
  if (baseline != null && Number.isFinite(baseline)) {
    result.push({
      time: points[0].time,
      value: baseline,
      dayKey: "Start",
      isStart: true,
    });
  }
  for (const [dayKey, pt] of days) {
    result.push({ time: pt.time, value: pt.value, dayKey });
  }
  return result;
}

export function PerformanceChartPanel({
  balancePoints,
  equityPoints,
  pnlPoints,
  startingBalance,
  maxBalanceDrop,
  maxPnlDrawdown,
  dietzRate,
  currency,
  timeZone,
  equitySnapshotsNote,
  status,
}: PerformanceChartPanelProps) {
  const reactId = useId().replace(/:/g, "");
  const hasBalance = balancePoints.length >= 2;
  const hasPnl = pnlPoints.length >= 2;
  const [metric, setMetric] = useState<MetricMode>(hasBalance ? "balance" : "pnl");
  const [scale, setScale] = useState<ScaleMode>("daily");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const effectiveMetric: MetricMode = metric === "balance" && !hasBalance && hasPnl ? "pnl" : metric;
  const rawPoints = effectiveMetric === "balance" ? balancePoints : pnlPoints;
  const refBaseline = effectiveMetric === "balance" ? startingBalance : 0;

  const dailyPoints = useMemo(
    () => aggregateDailyEndOfDay(rawPoints, refBaseline, timeZone),
    [rawPoints, refBaseline, timeZone],
  );
  const canUseDaily = dailyPoints.length >= 4;
  const effectiveScale: ScaleMode = scale === "daily" && !canUseDaily ? "sequence" : scale;
  const activePoints: ChartPoint[] = effectiveScale === "daily" ? dailyPoints : rawPoints;
  const showEquity = effectiveMetric === "balance" && effectiveScale !== "daily" && equityPoints.length > 0;

  const titleId = `perf-chart-${reactId}`;

  // True full-series peak & latest values (headline KPIs stay consistent across scale modes)
  const headlineStats = useMemo(() => {
    if (rawPoints.length < 2) return null;
    const latestRaw = rawPoints[rawPoints.length - 1];
    let truePeak = rawPoints[0].value;
    for (let i = 1; i < rawPoints.length; i++) {
      if (rawPoints[i].value > truePeak) truePeak = rawPoints[i].value;
    }
    const baseVal = refBaseline ?? rawPoints[0].value;
    const netDelta = latestRaw.value - baseVal;
    const netPct = effectiveMetric === "balance" ? (dietzRate ?? (baseVal > 0 ? netDelta / baseVal : null)) : null;
    return { latestVal: latestRaw.value, truePeak, baseVal, netDelta, netPct };
  }, [rawPoints, refBaseline, effectiveMetric, dietzRate]);

  const geometry = useMemo(() => {
    if (activePoints.length < 2) return null;

    const width = 960;
    const height = 340;
    const pad = { left: 72, right: 86, top: 32, bottom: 38 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const times = activePoints.map((p) => Date.parse(p.time));
    const minT = Math.min(...times);
    const maxT = Math.max(...times) === minT ? minT + 1 : Math.max(...times);

    const allVals = activePoints.map((p) => p.value);
    if (showEquity) {
      for (const ep of equityPoints) allVals.push(ep.value);
    }
    if (refBaseline != null && Number.isFinite(refBaseline)) {
      allVals.push(refBaseline);
    }

    const { min: minV, max: maxV, ticks } = computeNiceTicks(Math.min(...allVals), Math.max(...allVals), 5);
    const spanV = maxV - minV || 1;
    const yOf = (value: number) => pad.top + ((maxV - value) / spanV) * plotH;

    const count = activePoints.length;
    const xAt = (idx: number) => {
      if (effectiveScale === "time") {
        return pad.left + ((times[idx] - minT) / (maxT - minT)) * plotW;
      }
      return pad.left + (idx / Math.max(1, count - 1)) * plotW;
    };

    const coords = activePoints.map((p, idx) => ({
      idx,
      time: p.time,
      dayKey: p.dayKey,
      isStart: Boolean(p.isStart),
      ms: times[idx],
      value: p.value,
      x: xAt(idx),
      y: yOf(p.value),
    }));

    // Peak point on the currently plotted curve
    let peakIdx = 0;
    for (let i = 1; i < coords.length; i++) {
      if (coords[i].value > coords[peakIdx].value) peakIdx = i;
    }

    // Map equity snapshot markers onto the current X scale (trade / time modes)
    const equityCoords = showEquity
      ? equityPoints.map((ep) => {
          const ms = Date.parse(ep.time);
          let x: number;
          if (effectiveScale === "time") {
            const clamped = Math.min(maxT, Math.max(minT, ms));
            x = pad.left + ((clamped - minT) / (maxT - minT)) * plotW;
          } else {
            let best = 0;
            let bestDist = Infinity;
            for (let i = 0; i < times.length; i++) {
              const d = Math.abs(times[i] - ms);
              if (d < bestDist) {
                bestDist = d;
                best = i;
              }
            }
            x = coords[best].x;
          }
          return { time: ep.time, value: ep.value, x, y: yOf(ep.value) };
        })
      : [];

    // 5 evenly distributed X-axis date ticks (always well-spaced in pixels)
    const xTicks =
      effectiveScale === "time"
        ? [0, 0.25, 0.5, 0.75, 1].map((frac, i) => {
            const ms = minT + frac * (maxT - minT);
            return {
              key: `time-${i}`,
              x: pad.left + frac * plotW,
              label: formatShortDate(new Date(ms).toISOString(), timeZone),
            };
          })
        : Array.from(
            new Set([
              0,
              Math.floor((count - 1) * 0.25),
              Math.floor((count - 1) * 0.5),
              Math.floor((count - 1) * 0.75),
              count - 1,
            ]),
          ).map((idx) => ({
            key: `seq-${idx}`,
            x: coords[idx].x,
            label: coords[idx].isStart ? "Start" : formatShortDate(coords[idx].time, timeZone),
          }));

    return { width, height, pad, plotW, plotH, minV, maxV, yOf, ticks, coords, peakIdx, equityCoords, xTicks };
  }, [activePoints, equityPoints, showEquity, refBaseline, effectiveScale, timeZone]);

  if (!geometry || !headlineStats) {
    return (
      <section className="panel border-dashed px-5 py-6">
        <h3 className="text-base font-semibold text-foreground">Account growth &amp; performance curve</h3>
        <p className="mt-2 text-sm leading-6 text-muted">
          {status === "unconnected"
            ? "Unconnected, so no curve is drawn."
            : "At least two realized data points are needed before a performance curve can be plotted."}
        </p>
      </section>
    );
  }

  const { width, height, pad, plotW, plotH, minV, maxV, yOf, ticks, coords, peakIdx, equityCoords, xTicks } = geometry;
  const first = coords[0];
  const latest = coords[coords.length - 1];
  const peak = coords[peakIdx];
  const { latestVal, truePeak, baseVal, netDelta, netPct } = headlineStats;

  const isPositiveOverall = netDelta >= 0;
  const strokeColor =
    effectiveMetric === "balance" ? "#134785" : isPositiveOverall ? "#0f6b4a" : "#b4232c";
  const bottomY = pad.top + plotH;
  const refY = refBaseline != null && refBaseline >= minV && refBaseline <= maxV ? yOf(refBaseline) : null;

  const linePath = coords.map((c, i) => `${i === 0 ? "M" : "L"}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
  const areaPath = `${linePath} L${latest.x.toFixed(1)},${bottomY.toFixed(1)} L${first.x.toFixed(1)},${bottomY.toFixed(1)} Z`;

  const activePoint = hoverIdx != null && coords[hoverIdx] ? coords[hoverIdx] : null;
  const activeDelta = activePoint ? activePoint.value - baseVal : null;
  const activePct = activePoint && effectiveMetric === "balance" && baseVal > 0 ? (activePoint.value - baseVal) / baseVal : null;

  function handlePointerMove(event: React.MouseEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const svgX = ((event.clientX - rect.left) / rect.width) * width;
    if (svgX < pad.left - 8 || svgX > width - pad.right + 8) {
      setHoverIdx(null);
      return;
    }
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i < coords.length; i++) {
      const dist = Math.abs(coords[i].x - svgX);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    }
    setHoverIdx(best);
  }

  // Tooltip box placement inside SVG (flips to left of cursor when near right edge)
  const tooltipW = 220;
  const tooltipH = 68;
  const tooltipX = activePoint
    ? activePoint.x + 14 + tooltipW > width - pad.right
      ? activePoint.x - tooltipW - 14
      : activePoint.x + 14
    : 0;
  const tooltipY = activePoint ? Math.max(pad.top + 4, Math.min(bottomY - tooltipH - 6, activePoint.y - tooltipH / 2)) : 0;

  return (
    <section className="panel min-w-0 max-w-full overflow-hidden" aria-labelledby={titleId}>
      {/* Top Institutional KPI & Controls Bar */}
      <div className="border-b border-card-border bg-card px-4 py-4 sm:px-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h3 id={titleId} className="text-base font-semibold tracking-[-0.01em] text-foreground">
                Account growth &amp; performance curve
              </h3>
              <span className="badge badge-neutral">
                {effectiveMetric === "balance" ? "Realized balance" : "Cumulative P&L"}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap items-baseline gap-x-5 gap-y-2">
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="num whitespace-nowrap text-2xl font-semibold tracking-tight text-foreground">
                  {effectiveMetric === "balance"
                    ? formatMoney(latestVal, currency)
                    : formatSignedMoney(latestVal, currency)}
                </span>
                <span
                  className={`badge whitespace-nowrap ${
                    netDelta > 0 ? "badge-positive" : netDelta < 0 ? "badge-negative" : "badge-neutral"
                  }`}
                >
                  {formatSignedMoney(netDelta, null)}
                  {netPct != null ? ` (${formatPercent(netPct)})` : ""}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                <span>
                  Peak{" "}
                  <strong className="num font-semibold text-foreground">
                    {effectiveMetric === "balance"
                      ? formatMoney(truePeak, currency)
                      : formatSignedMoney(truePeak, currency)}
                  </strong>
                </span>
                <span>
                  {effectiveMetric === "balance" ? "Max balance dip" : "Max P&L drawdown"}{" "}
                  <strong className="num font-semibold text-negative">
                    {formatSignedMoney(
                      effectiveMetric === "balance" ? maxBalanceDrop : maxPnlDrawdown,
                      currency,
                    )}
                  </strong>
                </span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2 lg:flex-nowrap">
            {hasBalance && hasPnl ? (
              <div
                className="inline-flex shrink-0 rounded-[6px] border border-card-border bg-card-subtle p-0.5 text-xs"
                role="group"
                aria-label="Chart metric"
              >
                <button
                  type="button"
                  onClick={() => {
                    setMetric("balance");
                    setHoverIdx(null);
                  }}
                  className={`whitespace-nowrap rounded-[5px] px-2.5 py-1.5 font-medium transition-colors ${
                    effectiveMetric === "balance"
                      ? "bg-card text-accent shadow-[0_1px_2px_rgba(15,23,42,0.08)]"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  Balance
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMetric("pnl");
                    setHoverIdx(null);
                  }}
                  className={`whitespace-nowrap rounded-[5px] px-2.5 py-1.5 font-medium transition-colors ${
                    effectiveMetric === "pnl"
                      ? "bg-card text-accent shadow-[0_1px_2px_rgba(15,23,42,0.08)]"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  Cumulative P&amp;L
                </button>
              </div>
            ) : null}

            <div
              className="inline-flex shrink-0 rounded-[6px] border border-card-border bg-card-subtle p-0.5 text-xs"
              role="group"
              aria-label="Horizontal scale"
            >
              {canUseDaily ? (
                <button
                  type="button"
                  onClick={() => {
                    setScale("daily");
                    setHoverIdx(null);
                  }}
                  className={`whitespace-nowrap rounded-[5px] px-2.5 py-1.5 font-medium transition-colors ${
                    effectiveScale === "daily"
                      ? "bg-card text-foreground shadow-[0_1px_2px_rgba(15,23,42,0.08)]"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  Daily
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  setScale("sequence");
                  setHoverIdx(null);
                }}
                className={`whitespace-nowrap rounded-[5px] px-2.5 py-1.5 font-medium transition-colors ${
                  effectiveScale === "sequence"
                    ? "bg-card text-foreground shadow-[0_1px_2px_rgba(15,23,42,0.08)]"
                    : "text-muted hover:text-foreground"
                }`}
              >
                By trade
              </button>
              <button
                type="button"
                onClick={() => {
                  setScale("time");
                  setHoverIdx(null);
                }}
                className={`whitespace-nowrap rounded-[5px] px-2.5 py-1.5 font-medium transition-colors ${
                  effectiveScale === "time"
                    ? "bg-card text-foreground shadow-[0_1px_2px_rgba(15,23,42,0.08)]"
                    : "text-muted hover:text-foreground"
                }`}
              >
                By time
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main High-Resolution SVG Plot */}
      <div className="px-3 pb-4 pt-3 sm:px-5">
        <svg
          role="img"
          aria-labelledby={titleId}
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full select-none rounded-[7px] border border-card-border bg-[#fbfcfe]"
          onMouseMove={handlePointerMove}
          onMouseLeave={() => setHoverIdx(null)}
        >
          <defs>
            <linearGradient id={`grad-${reactId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity="0.20" />
              <stop offset="68%" stopColor={strokeColor} stopOpacity="0.05" />
              <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Subtle plot backdrop */}
          <rect x={pad.left} y={pad.top} width={plotW} height={plotH} fill="#ffffff" rx="2" />

          {/* Clean horizontal round-number grid lines */}
          {ticks.map((tick) => {
            const y = yOf(tick);
            if (y < pad.top - 2 || y > bottomY + 2) return null;
            return (
              <g key={tick}>
                <line
                  x1={pad.left}
                  x2={width - pad.right}
                  y1={y}
                  y2={y}
                  stroke="#e7ecf3"
                  strokeWidth="1"
                />
                <text
                  x={pad.left - 10}
                  y={y + 4}
                  textAnchor="end"
                  fill="#647083"
                  fontSize="11.5"
                  fontFamily="var(--font-mono)"
                >
                  {formatAxisMoney(tick)}
                </text>
              </g>
            );
          })}

          {/* Subtle vertical guide lines at X ticks */}
          {xTicks.map((xt) => (
            <line
              key={`vx-${xt.key}`}
              x1={xt.x}
              x2={xt.x}
              y1={pad.top}
              y2={bottomY}
              stroke="#f1f4f8"
              strokeWidth="1"
            />
          ))}

          {/* Starting capital / Breakeven dashed baseline */}
          {refY != null ? (
            <line
              x1={pad.left}
              x2={width - pad.right}
              y1={refY}
              y2={refY}
              stroke="#94a3b8"
              strokeWidth="1.2"
              strokeDasharray="4 4"
            />
          ) : null}

          {/* Gradient fill + crisp primary curve */}
          <path d={areaPath} fill={`url(#grad-${reactId})`} />
          <path
            d={linePath}
            fill="none"
            stroke={strokeColor}
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {/* Subtle daily checkpoint markers when plotted as daily closes */}
          {effectiveScale === "daily" && coords.length <= 45
            ? coords.slice(0, -1).map((c) => (
                <circle
                  key={`d-${c.idx}`}
                  cx={c.x}
                  cy={c.y}
                  r={c.idx === peakIdx ? 4.5 : 3}
                  fill="#ffffff"
                  stroke={c.idx === peakIdx ? "#c8a25a" : strokeColor}
                  strokeWidth={c.idx === peakIdx ? 2 : 1.7}
                />
              ))
            : null}

          {/* Recorded live equity snapshot markers (gold dots) */}
          {equityCoords.map((pt, i) => (
            <circle
              key={`eq-${pt.time}-${i}`}
              cx={pt.x}
              cy={pt.y}
              r="3.8"
              fill="#c8a25a"
              stroke="#ffffff"
              strokeWidth="1.5"
            />
          ))}

          {/* Baseline tag rendered AFTER the curve on whichever side has more breathing room */}
          {refY != null ? (() => {
            const labelText =
              effectiveMetric === "balance" ? `START ${formatAxisMoney(refBaseline!)}` : "BREAKEVEN";
            const tagW = effectiveMetric === "balance" ? 102 : 70;
            const placeRight = Math.abs(latest.y - refY) > Math.abs(first.y - refY);
            const tagX = placeRight ? width - pad.right - tagW - 8 : pad.left + 8;
            const tagY = refY - 19 < pad.top + 2 ? refY + 5 : refY - 19;
            return (
              <g pointerEvents="none">
                <rect
                  x={tagX}
                  y={tagY}
                  width={tagW}
                  height="16"
                  rx="3"
                  fill="#f8fafc"
                  fillOpacity="0.94"
                  stroke="#cfd8e3"
                  strokeWidth="0.9"
                />
                <text
                  x={tagX + tagW / 2}
                  y={tagY + 11}
                  textAnchor="middle"
                  fill="#4b5565"
                  fontSize="9.5"
                  fontWeight="600"
                  fontFamily="var(--font-mono)"
                >
                  {labelText}
                </text>
              </g>
            );
          })() : null}

          {/* High-Water Mark (Peak) callout */}
          {peakIdx > 0 && peakIdx < coords.length - 1 ? (() => {
            const peakPrefix = effectiveScale === "daily" ? "EOD Peak" : "Peak";
            const peakText = `${peakPrefix} ${formatAxisMoney(peak.value)}`;
            const pillW = Math.max(92, peakText.length * 6.5 + 16);
            const pillH = 18;
            const rawX = peak.x - pillW / 2;
            const pillX = Math.max(pad.left + 4, Math.min(width - pad.right - pillW - 4, rawX));
            const pillY = Math.max(6, peak.y - pillH - 9);
            return (
              <g pointerEvents="none">
                <circle cx={peak.x} cy={peak.y} r="4.5" fill="#ffffff" stroke="#c8a25a" strokeWidth="2.1" />
                <rect
                  x={pillX}
                  y={pillY}
                  width={pillW}
                  height={pillH}
                  rx="4"
                  fill="#fffdf5"
                  fillOpacity="0.96"
                  stroke="#dfca97"
                  strokeWidth="0.95"
                />
                <text
                  x={pillX + pillW / 2}
                  y={pillY + 12.2}
                  textAnchor="middle"
                  fill="#663d06"
                  fontSize="10"
                  fontWeight="600"
                  fontFamily="var(--font-mono)"
                >
                  {peakText}
                </text>
              </g>
            );
          })() : null}

          {/* Latest value pulse ring + TradingView-style right-axis pill */}
          <g pointerEvents="none">
            <circle cx={latest.x} cy={latest.y} r="7.5" fill={strokeColor} fillOpacity="0.16" />
            <circle cx={latest.x} cy={latest.y} r="4" fill={strokeColor} stroke="#ffffff" strokeWidth="1.7" />
            <rect
              x={width - pad.right + 6}
              y={Math.max(pad.top, Math.min(bottomY - 21, latest.y - 10.5))}
              width={pad.right - 12}
              height="21"
              rx="4"
              fill={strokeColor}
            />
            <text
              x={width - pad.right + 6 + (pad.right - 12) / 2}
              y={Math.max(pad.top, Math.min(bottomY - 21, latest.y - 10.5)) + 14}
              textAnchor="middle"
              fill="#ffffff"
              fontSize="10.5"
              fontWeight="600"
              fontFamily="var(--font-mono)"
            >
              {formatAxisMoney(latest.value)}
            </text>
          </g>

          {/* Interactive crosshair + dark institutional floating tooltip */}
          {activePoint ? (
            <g pointerEvents="none">
              <line
                x1={activePoint.x}
                x2={activePoint.x}
                y1={pad.top}
                y2={bottomY}
                stroke="#64748b"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={activePoint.y}
                y2={activePoint.y}
                stroke="#cbd5e1"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <circle cx={activePoint.x} cy={activePoint.y} r="8" fill={strokeColor} fillOpacity="0.2" />
              <circle cx={activePoint.x} cy={activePoint.y} r="4.2" fill={strokeColor} stroke="#ffffff" strokeWidth="1.8" />

              <rect
                x={tooltipX}
                y={tooltipY}
                width={tooltipW}
                height={tooltipH}
                rx="6"
                fill="#081326"
                fillOpacity="0.96"
                stroke="#c8a25a"
                strokeOpacity="0.5"
                strokeWidth="1"
              />
              <text x={tooltipX + 12} y={tooltipY + 19} fill="#e6cf9b" fontSize="10.5" fontFamily="var(--font-mono)">
                {effectiveScale === "daily"
                  ? activePoint.isStart
                    ? "Starting balance"
                    : `${activePoint.dayKey} · EOD (${timeZone || "UTC"})`
                  : formatTime(activePoint.time, timeZone)}
              </text>
              <text
                x={tooltipX + 12}
                y={tooltipY + 40}
                fill="#ffffff"
                fontSize="13.5"
                fontWeight="600"
                fontFamily="var(--font-mono)"
              >
                {effectiveMetric === "balance"
                  ? formatMoney(activePoint.value, currency)
                  : formatSignedMoney(activePoint.value, currency)}
              </text>
              <text
                x={tooltipX + 12}
                y={tooltipY + 57}
                fill={activeDelta != null && activeDelta >= 0 ? "#6ee7b7" : "#fca5a5"}
                fontSize="10.5"
                fontFamily="var(--font-mono)"
              >
                vs start: {formatSignedMoney(activeDelta, currency)}
                {activePct != null ? ` (${formatPercent(activePct)})` : ""}
              </text>
            </g>
          ) : null}

          {/* X-axis tick labels */}
          {xTicks.map((xt, i) => (
            <text
              key={`xl-${xt.key}`}
              x={xt.x}
              y={height - 12}
              textAnchor={i === 0 ? "start" : i === xTicks.length - 1 ? "end" : "middle"}
              fill="#647083"
              fontSize="11"
              fontFamily="var(--font-mono)"
            >
              {xt.label}
            </text>
          ))}
        </svg>

        {/* Legend & Concise Methodology Strip */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs text-muted">
          <div className="flex flex-wrap items-center gap-4 font-medium text-foreground">
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-0.5 w-4 rounded-full" style={{ background: strokeColor }} />
              {effectiveMetric === "balance" ? "Realized balance" : "Cumulative net P&L"}
            </span>
            {showEquity ? (
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-gold" />
                Equity snapshots ({equityPoints.length})
              </span>
            ) : null}
            <span className="font-normal text-muted-soft">
              {effectiveScale === "daily"
                ? "End-of-day closes across active trading days. Switch to By trade for every fill."
                : effectiveScale === "sequence"
                  ? "Spaced evenly by closed trade execution (removes weekend gaps)."
                  : "Spaced linearly by calendar timestamp."}
            </span>
          </div>
          {equitySnapshotsNote ? (
            <span className="text-[11.5px] text-muted-soft">{equitySnapshotsNote}</span>
          ) : null}
        </div>

        {/* Accessible Collapsible Raw Data Table */}
        <details className="mt-3 border-t border-card-border pt-3 text-sm">
          <summary className="cursor-pointer select-none font-mono text-xs font-medium text-muted transition-colors hover:text-accent">
            Chart data table ({activePoints.length} readings{showEquity ? ` + ${equityPoints.length} equity points` : ""})
          </summary>
          <div className="mt-3 max-h-64 overflow-auto rounded-[6px] border border-card-border">
            <table className="w-full text-left text-xs">
              <caption className="sr-only">Curve data readings</caption>
              <thead className="sticky top-0 bg-card-subtle font-mono text-[10.5px] uppercase tracking-[0.08em] text-muted-soft">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">#</th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    {effectiveScale === "daily" ? "Trading day" : "Time"}
                  </th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">
                    {effectiveMetric === "balance" ? "Balance" : "Cumulative P&L"}{currency ? ` (${currency})` : ""}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-card-border bg-card">
                {[...activePoints].reverse().map((point, revIdx) => (
                  <tr key={`${point.time}-${revIdx}`} className="transition-colors hover:bg-card-subtle/60">
                    <td className="num px-3 py-1.5 text-muted-soft">{activePoints.length - 1 - revIdx}</td>
                    <td className="num px-3 py-1.5 text-muted">
                      {effectiveScale === "daily" ? (
                        <span>{point.isStart ? "Start" : point.dayKey}</span>
                      ) : (
                        <time dateTime={point.time}>{formatTime(point.time, timeZone)}</time>
                      )}
                    </td>
                    <td className="num px-3 py-1.5 text-right font-medium text-foreground">
                      {effectiveMetric === "balance"
                        ? formatMoney(point.value, currency)
                        : formatSignedMoney(point.value, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </div>
    </section>
  );
}
