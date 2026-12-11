import { useId, useState } from "react";
import { monotonePath, niceTicks, useWidth } from "./useWidth";

export interface AreaPoint {
  label: string; // tooltip/axis label, e.g. "Dec 3"
  value: number;
}

interface AreaChartProps {
  data: AreaPoint[];
  height?: number;
  unit: string; // e.g. "tasks"
  ariaLabel: string;
}

const PAD = { top: 12, right: 12, bottom: 26, left: 30 };

/** Single-series area chart: 2px line, soft fill, crosshair + tooltip on hover. */
export function AreaChart({ data, height = 220, unit, ariaLabel }: AreaChartProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const gid = useId().replace(/:/g, "");

  const max = Math.max(0, ...data.map((d) => d.value));
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1];
  const iw = width - PAD.left - PAD.right;
  const ih = height - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (data.length <= 1 ? iw / 2 : (i / (data.length - 1)) * iw);
  const y = (v: number) => PAD.top + ih - (v / top) * ih;
  const pts = data.map((d, i) => ({ x: x(i), y: y(d.value) }));
  const line = monotonePath(pts);
  const area = pts.length ? `${line} L${pts[pts.length - 1].x},${PAD.top + ih} L${pts[0].x},${PAD.top + ih} Z` : "";
  const labelEvery = Math.max(1, Math.ceil(data.length / 6));

  function onMove(e: React.MouseEvent<SVGRectElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - box.left;
    const i = Math.round((px / box.width) * (data.length - 1));
    setHover(Math.max(0, Math.min(data.length - 1, i)));
  }

  const h = hover != null ? data[hover] : null;

  return (
    <div ref={ref} className="chart" style={{ height }}>
      <svg width={width} height={height} role="img" aria-label={ariaLabel}>
        <defs>
          <linearGradient id={`fill-${gid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--progress)" stopOpacity="0.32" />
            <stop offset="100%" stopColor="var(--progress)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} className="chart-grid" />
            <text x={PAD.left - 8} y={y(t)} className="chart-tick" textAnchor="end" dominantBaseline="middle">
              {t}
            </text>
          </g>
        ))}
        {data.map((d, i) =>
          i % labelEvery === 0 || i === data.length - 1 ? (
            <text key={d.label + i} x={x(i)} y={height - 8} className="chart-tick" textAnchor="middle">
              {d.label}
            </text>
          ) : null,
        )}
        <path d={area} fill={`url(#fill-${gid})`} className="chart-area" />
        <path d={line} fill="none" stroke="var(--progress)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" className="chart-line" pathLength={1} />
        {h && hover != null && (
          <g pointerEvents="none">
            <line x1={pts[hover].x} x2={pts[hover].x} y1={PAD.top} y2={PAD.top + ih} className="chart-cross" />
            <circle cx={pts[hover].x} cy={pts[hover].y} r={5} fill="var(--progress)" stroke="var(--panel)" strokeWidth={2} />
          </g>
        )}
        <rect
          x={PAD.left}
          y={PAD.top}
          width={iw}
          height={ih}
          fill="transparent"
          onMouseMove={onMove}
          onMouseLeave={() => setHover(null)}
        />
      </svg>
      {h && hover != null && (
        <div
          className="chart-tip"
          style={{ left: Math.min(Math.max(pts[hover].x, 70), width - 70), top: Math.max(pts[hover].y - 12, 8) }}
        >
          <b>
            {h.value} {unit}
          </b>
          <span>{h.label}</span>
        </div>
      )}
    </div>
  );
}
