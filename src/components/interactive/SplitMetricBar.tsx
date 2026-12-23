import type { EntityId } from '../../data/entities';
import { EntityMark } from './EntityMark';

export interface SplitMetricBarProps {
  metric: string;
  leftLabel: string;
  leftValue: number;
  leftEntity?: EntityId;
  rightLabel: string;
  rightValue: number;
  rightEntity?: EntityId;
  format?: (val: number) => string;
}

export function SplitMetricBar({
  metric,
  leftLabel,
  leftValue,
  leftEntity,
  rightLabel,
  rightValue,
  rightEntity,
  format = (v) => v.toFixed(2),
}: SplitMetricBarProps) {
  const total = Math.max(leftValue + rightValue, 0.0001);
  const leftPct = (leftValue / total) * 100;
  const rightPct = (rightValue / total) * 100;

  return (
    <div class="xt-splitbar">
      <div class="xt-splitbar__head">
        <span class="xt-splitbar__left">
          {leftEntity && <EntityMark id={leftEntity} />}
          <span>
            {leftLabel} · {format(leftValue)}
          </span>
        </span>
        <span class="xt-splitbar__mid">{metric}</span>
        <span class="xt-splitbar__right">
          <span>
            {format(rightValue)} · {rightLabel}
          </span>
          {rightEntity && <EntityMark id={rightEntity} />}
        </span>
      </div>
      <div
        class="xt-splitbar__track"
        role="img"
        aria-label={`${metric}: ${leftLabel} ${format(leftValue)} vs ${rightLabel} ${format(rightValue)}`}
      >
        <div class="xt-splitbar__fill--left" style={{ width: `${leftPct}%` }} />
        <div class="xt-splitbar__fill--right" style={{ width: `${rightPct}%` }} />
      </div>
    </div>
  );
}
