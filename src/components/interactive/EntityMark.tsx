import { ENTITIES, type EntityId } from '../../data/entities';

export interface EntityMarkProps {
  id: EntityId;
  label?: string;
  size?: 'sm' | 'md';
  showLabel?: boolean;
  strong?: boolean;
}

/**
 * Insignia vectorial local (bandera nacional 3:2 o escudo de club 1:1)
 * para controles interactivos, leyendas y encabezados de visualizaciones.
 */
export function EntityMark({
  id,
  label,
  size = 'sm',
  showLabel = false,
  strong = false,
}: EntityMarkProps) {
  const meta = ENTITIES[id];
  const isFlag = meta.kind === 'flag';
  const imgClass = [
    'xt-entity__img',
    isFlag ? 'xt-entity__flag' : 'xt-entity__crest',
    size === 'md' ? 'xt-entity__img--md' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const text = label ?? meta.name;

  if (!showLabel) {
    return (
      <img
        src={meta.src}
        alt=""
        aria-hidden="true"
        width={meta.width}
        height={meta.height}
        loading="lazy"
        decoding="async"
        class={imgClass}
      />
    );
  }

  return (
    <span class="xt-entity">
      <img
        src={meta.src}
        alt=""
        aria-hidden="true"
        width={meta.width}
        height={meta.height}
        loading="lazy"
        decoding="async"
        class={imgClass}
      />
      {strong ? <strong>{text}</strong> : <span>{text}</span>}
    </span>
  );
}
