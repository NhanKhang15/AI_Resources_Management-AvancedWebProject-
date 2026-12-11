interface GaugeProps {
  value: number; // 0..100
  caption: string; // under the number
  ariaLabel: string;
  size?: number;
}

/** 270° radial gauge: track + progress arc, figure in the centre. A single headline value, so no tooltip. */
export function Gauge({ value, caption, ariaLabel, size = 168 }: GaugeProps) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  const stroke = 12;
  const r = (size - stroke) / 2;
  const c = size / 2;
  const sweep = 270;
  const start = 135; // degrees, measured clockwise from +x
  const polar = (deg: number) => {
    const rad = (deg * Math.PI) / 180;
    return [c + r * Math.cos(rad), c + r * Math.sin(rad)];
  };
  const [sx, sy] = polar(start);
  const [ex, ey] = polar(start + sweep);
  const track = `M${sx},${sy} A${r},${r} 0 1 1 ${ex},${ey}`;
  const arcLen = (sweep / 360) * 2 * Math.PI * r;

  return (
    <div className="gauge" style={{ width: size, height: size * 0.86 }} role="img" aria-label={`${ariaLabel}: ${v}%`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <path d={track} fill="none" stroke="var(--line-2)" strokeWidth={stroke} strokeLinecap="round" />
        <path
          d={track}
          fill="none"
          stroke="var(--progress)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${arcLen} ${arcLen}`}
          style={{ ["--gauge-from" as string]: `${arcLen}`, strokeDashoffset: arcLen * (1 - v / 100) }}
          className="gauge-arc"
        />
      </svg>
      <div className="gauge-figure">
        <b>
          {v}
          <small>%</small>
        </b>
        <span>{caption}</span>
      </div>
    </div>
  );
}
