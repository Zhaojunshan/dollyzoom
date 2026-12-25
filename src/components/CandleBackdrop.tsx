/** Decorative technical ledger illustration. Drawn for editorial layout, not market data. */
const CANDLES: [number, number, number, number, number][] = [
  [380, 162, 114, 96, 182],
  [422, 122, 154, 106, 174],
  [464, 158, 102, 86, 176],
  [506, 110, 140, 92, 162],
  [548, 146, 94, 74, 166],
  [590, 118, 152, 100, 180],
  [632, 160, 112, 94, 188],
  [674, 126, 86, 68, 152],
];

export function CandleBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <svg className="h-full w-full" viewBox="0 0 740 280" preserveAspectRatio="xMaxYMid slice">
        <defs>
          <linearGradient id="candle-paper-fade" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#f7f8fa" stopOpacity="1" />
            <stop offset="0.44" stopColor="#f7f8fa" stopOpacity="0.97" />
            <stop offset="0.72" stopColor="#f7f8fa" stopOpacity="0.52" />
            <stop offset="1" stopColor="#f7f8fa" stopOpacity="0.18" />
          </linearGradient>
        </defs>

        {Array.from({ length: 7 }, (_, index) => (
          <line
            key={`h-${index}`}
            x1="280"
            x2="740"
            y1={36 + index * 36}
            y2={36 + index * 36}
            stroke="#dce3ec"
            strokeWidth="0.9"
            strokeDasharray={index % 2 === 1 ? "2 4" : undefined}
          />
        ))}

        {Array.from({ length: 6 }, (_, index) => (
          <line
            key={`v-${index}`}
            x1={388 + index * 64}
            x2={388 + index * 64}
            y1="24"
            y2="256"
            stroke="#e5eaf1"
            strokeWidth="0.8"
          />
        ))}

        <polyline
          points="389,142 431,134 473,128 515,124 557,118 599,130 641,134 683,106"
          fill="none"
          stroke="#16488a"
          strokeOpacity="0.22"
          strokeWidth="1.25"
          strokeDasharray="3 3"
        />

        {CANDLES.map(([x, open, close, high, low]) => {
          const up = close < open;
          const top = Math.min(open, close);
          const height = Math.max(10, Math.abs(close - open));
          return (
            <g key={x}>
              <line
                x1={x + 8}
                x2={x + 8}
                y1={high}
                y2={low}
                stroke={up ? "#0f6b4a" : "#b4232c"}
                strokeOpacity="0.28"
                strokeWidth="1.2"
              />
              <rect
                x={x}
                y={top}
                width="16"
                height={height}
                rx="1.5"
                fill={up ? "#0f6b4a" : "#b4232c"}
                fillOpacity={up ? "0.14" : "0.12"}
                stroke={up ? "#0f6b4a" : "#b4232c"}
                strokeOpacity="0.34"
                strokeWidth="1.1"
              />
            </g>
          );
        })}

        <rect width="740" height="280" fill="url(#candle-paper-fade)" />
      </svg>
    </div>
  );
}
