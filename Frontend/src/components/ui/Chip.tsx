/**
 * Chip
 * Nhãn trạng thái/tag.
 * CSS gốc tham chiếu: .chip, .st-todo, .st-in_progress, .st-done
 */
export interface ChipProps {
  label: string;
  variant?: "default" | "todo" | "in_progress" | "done" | "late" | "soon";
  color?: string;
}

const VARIANT_STYLE: Record<NonNullable<ChipProps["variant"]>, { background: string; color: string }> = {
  default: { background: "var(--line-2)", color: "var(--text-2)" },
  todo: { background: "var(--green-100)", color: "var(--green-800)" },
  in_progress: { background: "var(--tint-amber)", color: "var(--on-tint-amber)" },
  done: { background: "var(--tint-green)", color: "var(--on-tint-green)" },
  late: { background: "var(--tint-red)", color: "var(--on-tint-red)" },
  soon: { background: "var(--tint-amber)", color: "var(--on-tint-amber)" },
};

export function Chip({ label, variant = "default", color }: ChipProps) {
  const style = color ? { background: `${color}1a`, color } : VARIANT_STYLE[variant];
  return (
    <span className="chip" style={style}>
      {label}
    </span>
  );
}
