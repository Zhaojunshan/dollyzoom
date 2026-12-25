"use client";

import { useId, useMemo, useState } from "react";

import { formatMoney, formatTime } from "@/lib/format.mjs";

type Point = { time: string; value: number };
type Series = { id: string; label: string; color: string; points: Point[] };

export function SeriesChart({
  title,
  description,
  series,
  currency,
  timeZone,
  empty,
}: {
  title: string;
  description: string;
  series: Series[];
  currency: string | null;
  timeZone: string | null;
  empty: string;
}) {
  const reactId = useId().replace(/:/g, "");
  const [hoverTime, setHoverTime] = useState<number | null>(null);

  const usable = useMemo(() => series.filter((item) => item.points.length > 0), [series]);
  const points = useMemo(() => usable.flatMap((item) => item.points), [usable]);
  const titleId = `chart-${reactId}`;

  const geometry = useMemo(() => {
    if (points.length < 2) return null;
    const width = 720;
    const height = 264;
    const pad = { left: 72, right: 20, top: 18, bottom: 34 };
    const times = points.map((point) => Date.parse(point.time));
    const values = points.map((point) => point.value);
    const minT = Math.min(...times);
    let maxT = Math.max(...times);
    let minV = Math.min(...values);
    let maxV = Math.max(...values);
    if (minT === maxT) maxT += 1;
    if (minV === maxV) {
      minV -= 1;
      maxV += 1;
    }
    const yPad = (maxV - minV) * 0.1;
    minV -= yPad;
    maxV += yPad;
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;
    const xOfMs = (ms: number) => pad.left + ((ms - minT) / (maxT - minT)) * plotW;
    const xOf = (time: string) => xOfMs(Date.parse(time));
    const yOf = (value: number) => pad.top + ((maxV - value) / (maxV - minV)) * plotH;
    const ticks = [0, 1, 2, 3].map((index) => minV + ((maxV - minV) * index) / 3);
    const uniqueTimes = Array.from(new Set(times)).sort((a, b) => a - b);
    return { width, height, pad, plotW, plotH, minT, maxT, minV, maxV, xOf, xOfMs, yOf, ticks, uniqueTimes };
  }, [points]);

  if (!geometry) {
    return (
      <figure className="panel border-dashed px-5 py-6">
        <figcaption className="text-base font-semibold text-foreground">{title}</figcaption>
        <p className="mt-2 text-sm leading-6 text-muted">{empty}</p>
      </figure>
    );
  }

  const { width, height, pad, plotW, plotH, minT, maxT, minV, maxV, xOf, xOfMs, yOf, ticks, uniqueTimes } = geometry;

  let activeMs: number | null = null;
  if (hoverTime != null && uniqueTimes.length > 0) {
    let best = uniqueTimes[0];
    let bestDist = Math.abs(best - hoverTime);
    for (const t of uniqueTimes) {
      const dist = Math.abs(t - hoverTime);
      if (dist < bestDist) {
        best = t;
        bestDist = dist;
      }
    }
    activeMs = best;
  }

  const activeMatches =
    activeMs == null
      ? []
      : usable
          .map((item) => {
            let bestPoint: Point | null = null;
            let bestDist = Infinity;
            for (const p of item.points) {
              const dist = Math.abs(Date.parse(p.time) - activeMs);
              if (dist < bestDist) {
                bestDist = dist;
                bestPoint = p;
              }
            }
            if (!bestPoint) return null;
            if (item.id === "equity" && bestDist > (maxT - minT) * 0.04) return null;
            return { id: item.id, label: item.label, color: item.color, point: bestPoint };
          })
          .filter((entry): entry is { id: string; label: string; color: string; point: Point } => entry !== null);

  function handlePointerMove(event: React.MouseEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const relX = ((event.clientX - rect.left) / rect.width) * width;
    if (relX < pad.left || relX > width - pad.right) {
      setHoverTime(null);
      return;
    }
    const ratio = (relX - pad.left) / plotW;
    setHoverTime(minT + ratio * (maxT - minT));
  }

  const showZeroLine = minV < 0 && maxV > 0;
  const baseline = yOf(Math.min(maxV, Math.max(minV, 0)));

  return (
    <figure className="panel overflow-hidden">
      <figcaption className="border-b border-card-border px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 id={titleId} className="text-[15.5px] font-semibold tracking-[-0.01em] text-foreground">
            {title}
          </h3>
          <div className="min-h-[1.25rem] font-mono text-[11.5px] text-muted">
            {activeMs != null && activeMatches.length > 0 ? (
              <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-muted-soft">{formatTime(new Date(activeMs).toISOString(), timeZone)}</span>
                {activeMatches.map((match) => (
                  <span key={match.id} className="inline-flex items-center gap-1.5 font-medium text-foreground">
                    <span className="inline-block h-2 w-2 rounded-full" style={{ background: match.color }} />
                    {formatMoney(match.point.value, currency)}
                  </span>
                ))}
              </span>
            ) : (
              <span className="text-muted-soft">Hover chart to inspect readings</span>
            )}
          </div>
        </div>
        <p className="mt-1.5 max-w-[74ch] text-[13px] leading-6 text-muted">{description}</p>
      </figcaption>

      <div className="px-3 pb-4 pt-3 sm:px-5">
        <svg
          role="img"
          aria-labelledby={titleId}
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full select-none rounded-[6px] border border-card-border bg-plot"
          onMouseMove={handlePointerMove}
          onMouseLeave={() => setHoverTime(null)}
        >
          <defs>
            {usable.map((item) => (
              <linearGradient key={item.id} id={`area-${reactId}-${item.id}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={item.color} stopOpacity="0.16" />
                <stop offset="100%" stopColor={item.color} stopOpacity="0.01" />
              </linearGradient>
            ))}
          </defs>

          <rect x={pad.left} y={pad.top} width={plotW} height={plotH} fill="#fafbfd" />

          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={yOf(tick)}
                y2={yOf(tick)}
                stroke="#e3e8ef"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <text
                x={pad.left - 10}
                y={yOf(tick) + 3.5}
                textAnchor="end"
                fill="#5b6779"
                fontSize="10.5"
                fontFamily="var(--font-mono)"
              >
                {formatMoney(tick, null)}
              </text>
            </g>
          ))}

          {showZeroLine ? (
            <line
              x1={pad.left}
              x2={width - pad.right}
              y1={yOf(0)}
              y2={yOf(0)}
              stroke="#c4cedb"
              strokeWidth="1.2"
            />
          ) : null}

          {usable.map((item) => {
            const line = item.points.map((point) => `${xOf(point.time)},${yOf(point.value)}`).join(" ");
            const firstX = xOf(item.points[0].time);
            const lastX = xOf(item.points[item.points.length - 1].time);
            const area = `${firstX},${baseline} ${line} ${lastX},${baseline}`;
            return (
              <g key={item.id}>
                {item.id === "equity" ? null : (
                  <polygon points={area} fill={`url(#area-${reactId}-${item.id})`} />
                )}
                {item.id === "equity" ? null : (
                  <polyline
                    points={line}
                    fill="none"
                    stroke={item.color}
                    strokeWidth="2.1"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                )}
                {item.id === "equity"
                  ? item.points.map((point) => (
                      <circle
                        key={`${point.time}-${point.value}`}
                        cx={xOf(point.time)}
                        cy={yOf(point.value)}
                        r="3.8"
                        fill={item.color}
                        stroke="#ffffff"
                        strokeWidth="1.4"
                      />
                    ))
                  : null}
              </g>
            );
          })}

          {activeMs != null ? (
            <g pointerEvents="none">
              <line
                x1={xOfMs(activeMs)}
                x2={xOfMs(activeMs)}
                y1={pad.top}
                y2={height - pad.bottom}
                stroke="#94a3b8"
                strokeWidth="1"
                strokeDasharray="2 2"
              />
              {activeMatches.map((match) => (
                <g key={match.id}>
                  <circle
                    cx={xOf(match.point.time)}
                    cy={yOf(match.point.value)}
                    r="6.5"
                    fill={match.color}
                    fillOpacity="0.16"
                  />
                  <circle
                    cx={xOf(match.point.time)}
                    cy={yOf(match.point.value)}
                    r="3.5"
                    fill={match.color}
                    stroke="#ffffff"
                    strokeWidth="1.5"
                  />
                </g>
              ))}
            </g>
          ) : null}

          <text x={pad.left} y={height - 10} fill="#5b6779" fontSize="10.5" fontFamily="var(--font-mono)">
            {formatTime(new Date(minT).toISOString(), timeZone)}
          </text>
          <text x={width - pad.right} y={height - 10} textAnchor="end" fill="#5b6779" fontSize="10.5" fontFamily="var(--font-mono)">
            {formatTime(new Date(maxT).toISOString(), timeZone)}
          </text>
        </svg>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <ul className="flex flex-wrap gap-4 text-xs font-medium text-foreground">
            {usable.map((item) => {
              const latest = item.points[item.points.length - 1];
              return (
                <li key={item.id} className="flex items-center gap-2">
                  <span
                    className={`inline-block ${item.id === "equity" ? "h-2.5 w-2.5 rounded-full" : "h-0.5 w-3.5 rounded-full"}`}
                    style={{ background: item.color }}
                  />
                  <span>{item.label}</span>
                  {latest ? (
                    <span className="num text-muted">{formatMoney(latest.value, currency)}</span>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>

        <details className="mt-3.5 border-t border-card-border pt-3 text-sm">
          <summary className="cursor-pointer select-none font-mono text-xs font-medium text-muted transition-colors hover:text-accent">
            Chart data table ({points.length} readings)
          </summary>
          <div className="mt-3 max-h-72 overflow-auto rounded-[6px] border border-card-border">
            <table className="w-full text-left text-xs">
              <caption className="sr-only">Data for {title}</caption>
              <thead className="sticky top-0 bg-card-subtle font-mono text-[10.5px] uppercase tracking-[0.08em] text-muted-soft">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Series
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Time
                  </th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">
                    Value{currency ? ` (${currency})` : ""}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-card-border bg-card">
                {usable.flatMap((item) =>
                  item.points.map((point) => (
                    <tr key={`${item.id}-${point.time}-${point.value}`} className="transition-colors hover:bg-card-subtle/60">
                      <td className="px-3 py-1.5 font-medium text-foreground">{item.label}</td>
                      <td className="num px-3 py-1.5 text-muted">
                        <time dateTime={point.time}>{formatTime(point.time, timeZone)}</time>
                      </td>
                      <td className="num px-3 py-1.5 text-right text-foreground">{formatMoney(point.value, currency)}</td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
          </div>
        </details>
      </div>
    </figure>
  );
}
