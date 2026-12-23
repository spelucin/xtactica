import {
  Anchor,
  ArrowBigUp,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ArrowUpLeft,
  ArrowUpRight,
  ChevronsUp,
  Compass,
  CornerUpLeft,
  Crosshair,
  Hand,
  Lock,
  MoveUpRight,
  Orbit,
  Radar,
  Route,
  Send,
  Shield,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Waypoints,
  Zap,
  type LucideIcon,
} from 'lucide-preact';
import type { PosGroup } from '../interactive/roleTypes';

interface GlyphBaseProps {
  size?: number;
  className?: string;
  title?: string;
}

export const LINE_GLYPH_META: Record<PosGroup, { label: string; motif: string }> = {
  GK: { label: 'Arquero (GK)', motif: 'Guantes / parada: protección de portería y salida inicial' },
  CB: { label: 'Defensa central (CB)', motif: 'Escudo central: protección del área y primer pase' },
  FB: { label: 'Lateral / Carrilero (FB)', motif: 'Ruta lateral: amplitud por banda o cierre interior' },
  MF: { label: 'Mediocampista (MF)', motif: 'Brújula central: orientación, pase y equilibrio entre líneas' },
  W: { label: 'Extremo (W)', motif: 'Rayo exterior: desborde 1v1, profundidad o recorte al área' },
  ST: { label: 'Delantero centro (ST)', motif: 'Mira ofensiva: referencia en última línea y remate' },
};

export const ROLE_GLYPH_META: Record<string, string> = {
  'gk-sweeper': 'Arquero Líbero: radar de barrido y cobertura adelantada fuera del área',
  'gk-shot-stopper': 'Atajador de Línea: intervención reactiva y paradas bajo palos',
  'cb-ball-playing': 'Central Organizador: pase vertical limpio que rompe la primera presión',
  'cb-wide-carrying': 'Central Exterior Conducidor: conducción progresiva ganando metros',
  'cb-stopper': 'Central Marcador: escudo de choque, despeje y bloqueo en área propia',
  'fb-overlapping': 'Carrilero Profundo: doble avance vertical pegado a la banda exterior',
  'fb-inverted': 'Lateral Invertido: giro interior desde la banda hacia el mediocampo',
  'fb-stay-at-home': 'Lateral Posicional: candado defensivo y vigilancia en campo propio',
  'mf-regista': 'Pivote Organizador: órbita de circulación y pases progresivos desde la base',
  'mf-destroyer': 'Pivote Destructor: ancla defensiva de recuperaciones y corte central',
  'mf-box-to-box': 'Interior Box-to-Box: recorrido vertical bidireccional de área a área',
  'mf-mezzala': 'Interior de Half-Space: progresión diagonal en pasillo intermedio',
  'mf-classic-10': 'Enganche Zona 14: generación creativa de último pase en la frontal',
  'w-touchline': 'Extremo Cal (Izq.): verticalidad pegada a la banda izquierda',
  'w-inside-forward': 'Delantero Interior (Izq.): diagonal a pierna cambiada hacia el arco',
  'w-rw-touchline': 'Extremo Cal (Der.): recorrido exterior pegado a la banda derecha',
  'w-rw-inverted': 'Extremo Invertido (Der.): recorte diagonal desde la derecha hacia dentro',
  'w-rw-playmaker': 'Creador Half-Space (Der.): nodo asociativo interior que libera la banda',
  'st-target-man': 'Delantero Referencia: descarga aérea y fijación de centrales de espaldas',
  'st-poacher': 'Cazagoles: diana de finalización pura dentro del área',
  'st-false-9': 'Falso 9: descenso desde la última línea hacia el tercio medio para asociar',
};

const LINE_ICON_MAP: Record<PosGroup, LucideIcon> = {
  GK: Hand,
  CB: Shield,
  FB: Route,
  MF: Compass,
  W: Zap,
  ST: Crosshair,
};

const ROLE_ICON_MAP: Record<string, LucideIcon> = {
  'gk-sweeper': Radar,
  'gk-shot-stopper': Hand,
  'cb-ball-playing': Send,
  'cb-wide-carrying': TrendingUp,
  'cb-stopper': ShieldCheck,
  'fb-overlapping': ChevronsUp,
  'fb-inverted': CornerUpLeft,
  'fb-stay-at-home': Lock,
  'mf-regista': Orbit,
  'mf-destroyer': Anchor,
  'mf-box-to-box': ArrowUpDown,
  'mf-mezzala': MoveUpRight,
  'mf-classic-10': Sparkles,
  'w-touchline': ArrowUp,
  'w-inside-forward': ArrowUpRight,
  'w-rw-touchline': ArrowUp,
  'w-rw-inverted': ArrowUpLeft,
  'w-rw-playmaker': Waypoints,
  'st-target-man': ArrowBigUp,
  'st-poacher': Target,
  'st-false-9': ArrowDown,
};

/**
 * Glifo paramétrico de formación táctica (22×14):
 * Convierte cualquier código ("4-3-3", "3-4-2-1", "4-4-2", "5-4-1", "3-2-5")
 * en una matriz horizontal de puntos (defensa izquierda → ataque derecha).
 */
export function FormationGlyph({
  code,
  width = 24,
  height = 15,
  className = '',
  title,
}: {
  code: string;
  width?: number;
  height?: number;
  className?: string;
  title?: string;
}) {
  const digits = (code || '')
    .replace(/[^0-9]/g, '')
    .split('')
    .map((d) => Number(d))
    .filter((n) => n > 0 && n <= 6);

  const lines = digits.length >= 2 ? digits : [4, 3, 3];
  const cols = lines.length;
  const padX = 3.2;
  const usableW = 22 - padX * 2;
  const padY = 2.4;
  const usableH = 14 - padY * 2;
  const tooltipText = title ?? `Dibujo ${code} (defensa izquierda → ataque derecha)`;

  return (
    <svg
      viewBox="0 0 22 14"
      width={width}
      height={height}
      class={`xt-formation-glyph${className ? ` ${className}` : ''}`}
      role="img"
      aria-label={tooltipText}
    >
      <title>{tooltipText}</title>
      <rect
        x="0.6"
        y="0.6"
        width="20.8"
        height="12.8"
        fill="none"
        stroke="currentColor"
        stroke-opacity="0.34"
        stroke-width="0.9"
        vector-effect="non-scaling-stroke"
      />
      <line
        x1="11"
        y1="0.8"
        x2="11"
        y2="13.2"
        stroke="currentColor"
        stroke-opacity="0.2"
        stroke-width="0.7"
        vector-effect="non-scaling-stroke"
      />
      {lines.map((count, colIdx) => {
        const cx = cols === 1 ? 11 : padX + (colIdx / (cols - 1)) * usableW;
        return Array.from({ length: count }, (_, rowIdx) => {
          const cy = count === 1 ? 7 : padY + (rowIdx / (count - 1)) * usableH;
          return (
            <circle
              key={`${colIdx}-${rowIdx}`}
              cx={cx.toFixed(2)}
              cy={cy.toFixed(2)}
              r={count >= 5 ? 0.95 : 1.1}
              fill="currentColor"
            />
          );
        });
      })}
    </svg>
  );
}

/**
 * 6 iconos nítidos de Lucide para las líneas tácticas (GK, CB, FB, MF, W, ST).
 */
export function LineGlyph({
  pos,
  size = 15,
  className = '',
  title,
}: GlyphBaseProps & { pos: PosGroup }) {
  const Icon = LINE_ICON_MAP[pos];
  const meta = LINE_GLYPH_META[pos];
  const tooltipText = title ?? `${meta.label} — ${meta.motif}`;
  const isDecorative = title === '';

  return (
    <span
      class={`xt-icon${className ? ` ${className}` : ''}`}
      title={isDecorative ? undefined : tooltipText}
      role={isDecorative ? undefined : 'img'}
      aria-label={isDecorative ? undefined : tooltipText}
      aria-hidden={isDecorative ? 'true' : undefined}
    >
      <Icon size={size} strokeWidth={1.75} aria-hidden="true" />
    </span>
  );
}

/**
 * 21 iconos de Lucide (uno por arquetipo del Capítulo 03):
 * lectura inmediata y trazo ópticamente consistente en toda la interfaz.
 */
export function RoleGlyph({
  roleId,
  size = 15,
  className = '',
  title,
}: GlyphBaseProps & { roleId: string }) {
  const Icon = ROLE_ICON_MAP[roleId] ?? Compass;
  const tooltipText = title ?? ROLE_GLYPH_META[roleId];
  const isDecorative = !tooltipText || title === '';

  return (
    <span
      class={`xt-icon${className ? ` ${className}` : ''}`}
      title={isDecorative ? undefined : tooltipText}
      role={isDecorative ? undefined : 'img'}
      aria-label={isDecorative ? undefined : tooltipText}
      aria-hidden={isDecorative ? 'true' : undefined}
    >
      <Icon size={size} strokeWidth={1.75} aria-hidden="true" />
    </span>
  );
}
