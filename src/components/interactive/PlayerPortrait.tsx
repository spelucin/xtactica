import { withBase } from '../../lib/paths';
/**
 * Retrato editorial de los 21 futbolistas (Capítulo 03) con miniaturas WebP @2x
 * pre-generadas mediante Lanczos (`scripts/build_player_thumbnails.py`) para evitar
 * aliasing/quebrado en thumbnails y acelerar la carga.
 */

export const PORTRAIT_IDS = new Set<string>([
  'gk-sweeper',
  'gk-shot-stopper',
  'cb-ball-playing',
  'cb-wide-carrying',
  'cb-stopper',
  'fb-overlapping',
  'fb-inverted',
  'fb-stay-at-home',
  'mf-regista',
  'mf-destroyer',
  'mf-box-to-box',
  'mf-mezzala',
  'mf-classic-10',
  'w-touchline',
  'w-inside-forward',
  'w-rw-touchline',
  'w-rw-inverted',
  'w-rw-playmaker',
  'st-target-man',
  'st-poacher',
  'st-false-9',
]);

const SIZE_SPECS: Record<
  'xs' | 'sm' | 'md' | 'lg',
  { folder: 'thumb-xs' | 'thumb-sm' | 'card'; width: number; height: number }
> = {
  xs: { folder: 'thumb-xs', width: 30, height: 30 },
  sm: { folder: 'thumb-sm', width: 40, height: 46 },
  md: { folder: 'card', width: 64, height: 78 },
  lg: { folder: 'card', width: 96, height: 118 },
};

function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'XT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export interface PlayerPortraitProps {
  roleId: string;
  name: string;
  posGroup?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  tone?: 'neutral' | 'green' | 'sky' | 'red';
}

export function PlayerPortrait({
  roleId,
  name,
  posGroup,
  size = 'lg',
  tone = 'neutral',
}: PlayerPortraitProps) {
  const cls = `xt-portrait xt-portrait--${size}${tone !== 'neutral' ? ` xt-portrait--${tone}` : ''}`;

  if (!PORTRAIT_IDS.has(roleId)) {
    return (
      <span class={`${cls} xt-portrait--monogram`} role="img" aria-label={`Monograma de ${name}`}>
        <span class="xt-portrait__initials">{initialsFromName(name)}</span>
        {posGroup && (size === 'lg' || size === 'md') && (
          <span class="xt-portrait__pos tabular">{posGroup}</span>
        )}
      </span>
    );
  }

  const spec = SIZE_SPECS[size];
  const webpSrc = withBase(`/assets/players/${spec.folder}/${roleId}.webp`);
  const fallbackSrc = withBase(`/assets/players/${roleId}.jpg`);

  return (
    <span class={cls}>
      <picture class="xt-portrait__pic">
        <source srcSet={webpSrc} type="image/webp" />
        <img
          src={fallbackSrc}
          alt={`Retrato de ${name}`}
          width={spec.width}
          height={spec.height}
          loading={size === 'lg' ? 'eager' : 'lazy'}
          decoding="async"
          class="xt-portrait__img"
        />
      </picture>
    </span>
  );
}
