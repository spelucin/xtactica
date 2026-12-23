import type { EntityId } from '../../data/entities';
import { EntityMark } from './EntityMark';

export interface SegmentOption<T extends string = string> {
  value: T;
  label: string;
  tone?: 'green' | 'red';
  entity?: EntityId;
}

interface BaseProps {
  label: string;
  variant?: 'tabs' | 'segmented';
  scroll?: boolean;
}

interface SingleProps<T extends string> extends BaseProps {
  mode?: 'single';
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

interface MultipleProps<T extends string> extends BaseProps {
  mode: 'multiple';
  options: SegmentOption<T>[];
  values: T[];
  onChange: (values: T[]) => void;
}

export type SegmentedControlProps<T extends string = string> = SingleProps<T> | MultipleProps<T>;

export function SegmentedControl<T extends string>(props: SegmentedControlProps<T>) {
  const variant = props.variant ?? 'segmented';

  const isSelected = (val: T) => {
    if (props.mode === 'multiple') {
      return props.values.includes(val);
    }
    return props.value === val;
  };

  const handleToggle = (val: T) => {
    if (props.mode === 'multiple') {
      const exists = props.values.includes(val);
      const next = exists
        ? props.values.filter((item) => item !== val)
        : [...props.values, val];
      props.onChange(next);
    } else {
      props.onChange(val);
    }
  };

  const containerClass =
    variant === 'tabs'
      ? `xt-tabs${props.scroll ? ' xt-tabs--scroll' : ''}`
      : 'xt-seg';

  const btnBase = variant === 'tabs' ? 'xt-tabs__btn' : 'xt-seg__btn';

  return (
    <div class={containerClass} role="group" aria-label={props.label}>
      {props.options.map((opt) => {
        const active = isSelected(opt.value);
        return (
          <button
            key={opt.value}
            type="button"
            class={`${btnBase}${active ? ' is-active' : ''}`}
            data-tone={opt.tone ?? 'green'}
            aria-pressed={active}
            onClick={() => handleToggle(opt.value)}
          >
            {opt.entity ? (
              <EntityMark id={opt.entity} />
            ) : (
              opt.tone && variant === 'segmented' && <span class="xt-seg__dot" aria-hidden="true" />
            )}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
