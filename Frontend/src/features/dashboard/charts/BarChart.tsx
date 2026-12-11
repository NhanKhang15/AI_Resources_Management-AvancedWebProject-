import { useState } from "react";
import { niceTicks, useWidth } from "./useWidth";

export interface BarDatum {
  label: string; // axis label, e.g. "Mon 8"
  tip: string; // tooltip label, e.g. "Mon, Dec 8"
  value: number;
  highlight?: boolean; // e.g. the overdue bucket
}

interface BarChartProps {
  data: BarDatum[];
  height?: number;
  unit: string;
  ariaLabel: string;
}

const PAD = { top: 12, right: 8, bottom: 26, left: 28 };

/** Single-series column chart: thin columns, 4px rounded tops on the baseline, 2px gaps, per-bar tooltip. */
export function BarChart({ data, height = 200, unit, ariaLabel }: BarChartProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(0, ...data.map((d) => d.value));
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1];
  const iw = width - PAD.left - PAD.right;
  const ih = height - PAD.top - PAD.bottom;
  const slot = iw / Math.max(1, data.length);
  const bw = Math.max(4, Math.min(22, slot * 0.56));
  const y = (v: number) => PAD.top + ih - (v / top) * ih;
  const labelEvery = Math.max(1, Math.ceil(data.length / 7));

  function barPath(cx: number, v: number) {
    const x0 = cx - bw / 2;
    const yTop = y(v);
    const base = PAD.top + ih;
    const r = Math.min(4, bw / 2, base - yTop);
    if (v <= 0) return "";
    return `M${x0},${base} V${yTop + r} Q${x0},${yTop} ${x0 + r},${yTop} H${x0 + bw - r} Q${x0 + bw},${yTop} ${x0 + bw},${yTop + r} V${base} Z`;
  }

  const h = hover != null ? data[hover] : null;
  const hx = hover != null ? PAD.left + slot * hover + slot / 2 : 0;

  return (
    <div ref={ref} className="chart" style={{ height }}>
      <svg width={width} height={height} role="img" aria-label={ariaLabel}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} className="chart-grid" />
            <text x={PAD.left - 8} y={y(t)} className="chart-tick" textAnchor="end" dominantBaseline="middle">
              {t}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const cx = PAD.left + slot * i + slot / 2;
          return (
            <g key={d.tip}>
              {hover === i && <rect x={cx - slot / 2 + 1} y={PAD.top} width={slot - 2} height={ih} className="chart-hoverband" />}
              <path
                d={barPath(cx, d.value)}
                className={`chart-bar${d.highlight ? " is-alert" : ""}`}
                style={{ animationDelay: `${i * 25}ms` }}
              />
              {(i % labelEvery === 0 || i === data.length - 1) && (
                <text x={cx} y={height - 8} className="chart-tick" textAnchor="middle">
                  {d.label}
                </text>
              )}
              <rect
                x={cx - slot / 2}
                y={PAD.top}
                width={slot}
                height={ih}
                fill="transparent"
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
              />
            </g>
          );
        })}
      </svg>
      {h && (
        <div className="chart-tip" style={{ left: Math.min(Math.max(hx, 70), width - 70), top: Math.max(y(h.value) - 12, 8) }}>
          <b>
            {h.value} {unit}
          </b>
          <span>{h.tip}</span>
        </div>
      )}
    </div>
  );
}
