export interface TooltipRow {
  label: string;
  value: string;
}

export interface ChartTooltipProps {
  visible: boolean;
  /** Container-relative percentage coordinates (0..100). */
  xPct: number;
  yPct: number;
  title: string;
  badge?: string;
  rows?: TooltipRow[];
  note?: string;
}

/**
 * Shared floating mineral-surface tooltip with automatic quadrant flip/clamping
 * so readouts never clip outside the pitch or chart frame.
 */
export function ChartTooltip({
  visible,
  xPct,
  yPct,
  title,
  badge,
  rows = [],
  note,
}: ChartTooltipProps) {
  if (!visible) return null;

  const clampedX = Math.max(4, Math.min(96, xPct));
  const clampedY = Math.max(6, Math.min(94, yPct));
  const flipLeft = clampedX > 62;
  const flipTop = clampedY > 68;

  const transformX = flipLeft ? 'calc(-100% - 12px)' : '12px';
  const transformY = flipTop ? 'calc(-100% - 12px)' : '12px';

  return (
    <div
      class="xt-tooltip"
      role="status"
      aria-live="polite"
      style={{
        left: `${clampedX}%`,
        top: `${clampedY}%`,
        transform: `translate(${transformX}, ${transformY})`,
      }}
    >
      <div class="xt-tooltip__head">
        <span>{title}</span>
        {badge && <span class="text-muted">{badge}</span>}
      </div>

      {rows.length > 0 && (
        <div class="xt-tooltip__rows">
          {rows.map((row) => (
            <div class="xt-tooltip__row" key={row.label}>
              <span class="xt-tooltip__label">{row.label}</span>
              <span class="xt-tooltip__val">{row.value}</span>
            </div>
          ))}
        </div>
      )}

      {note && <div class="xt-tooltip__note">{note}</div>}
    </div>
  );
}
