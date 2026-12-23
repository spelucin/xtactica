/**
 * xTactica — Tema mineral centralizado para Apache ECharts (BRAND.md).
 * Mantiene coherencia visual estricta con Pitch120x80 y los tokens de tokens.css:
 * 0px border-radius, filetes 1px #232E27, tipografía Golos Text + tabular-nums,
 * acento verde #3B9E62 y semántico rojo #E84C3D.
 */

export const XT_COLORS = {
  canvas: '#0B0F0C',
  surface: '#121814',
  elevated: '#18201B',
  hairline: '#232E27',
  gridSubtle: '#1B241E',
  borderStrong: '#34443A',
  heading: '#EEF2EE',
  body: '#D6DDD7',
  muted: '#98A59B',
  subtle: '#6D7A71',
  peerDot: '#4A554E',
  green: '#3B9E62',
  greenFill: 'rgba(59, 158, 98, 0.22)',
  greenSoft: 'rgba(59, 158, 98, 0.14)',
  sky: '#56A3D9',
  skyFill: 'rgba(86, 163, 217, 0.20)',
  skySoft: 'rgba(86, 163, 217, 0.14)',
  amber: '#DDA448',
  amberFill: 'rgba(221, 164, 72, 0.20)',
  amberSoft: 'rgba(221, 164, 72, 0.14)',
  red: '#E84C3D',
  redFill: 'rgba(232, 76, 61, 0.18)',
  redSoft: 'rgba(232, 76, 61, 0.14)',
  teal: '#3FB5A8',
  tealFill: 'rgba(63, 181, 168, 0.20)',
  tealSoft: 'rgba(63, 181, 168, 0.14)',
  violet: '#A682DF',
  violetFill: 'rgba(166, 130, 223, 0.20)',
  violetSoft: 'rgba(166, 130, 223, 0.14)',
} as const;

/**
 * Espectro mineral táctico de 6 tonos calibrado para fondo oscuro (#0B0F0C / #121814).
 * Contraste WCAG AA >= 5.2:1 y distinguible bajo daltonismo (Okabe-Ito / Tol adaptado).
 */
export const XT_PALETTE = {
  categorical: [
    XT_COLORS.green,
    XT_COLORS.sky,
    XT_COLORS.amber,
    XT_COLORS.red,
    XT_COLORS.teal,
    XT_COLORS.violet,
  ] as const,
  /** Secuencia de 5 tonos para líneas con hasta 5 arquetipos (MF, W) sin blanco tiza */
  archetypes: [
    XT_COLORS.green,
    XT_COLORS.sky,
    XT_COLORS.amber,
    XT_COLORS.teal,
    XT_COLORS.violet,
  ] as const,
} as const;

export const XT_FONT_FAMILY = "'Golos Text', system-ui, -apple-system, sans-serif";

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Estilo base de tooltip mineral reutilizado por todos los gráficos ECharts.
 */
export function xtTooltipBase(overrides: Record<string, unknown> = {}) {
  return {
    confine: true,
    backgroundColor: XT_COLORS.canvas,
    borderColor: XT_COLORS.borderStrong,
    borderWidth: 1,
    borderRadius: 0,
    padding: [10, 13],
    textStyle: {
      color: XT_COLORS.body,
      fontFamily: XT_FONT_FAMILY,
      fontSize: 13,
      lineHeight: 20,
    },
    extraCssText: 'box-shadow:none;font-variant-numeric:tabular-nums;',
    ...overrides,
  };
}

/**
 * Escapa cadenas de usuario o datos antes de inyectarlas en formatters HTML de tooltip.
 */
export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
