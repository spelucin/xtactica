import type { ComponentChildren } from 'preact';
import { useState, useRef } from 'preact/hooks';
import {
  PITCH,
  clientToPitchCoords,
  getPitchViewBox,
  type PitchOrientation,
  type PitchPoint,
  type PitchScope,
} from './pitchMath';

export interface Pitch120x80Props {
  orientation?: PitchOrientation;
  scope?: PitchScope;
  showCoords?: boolean;
  title?: ComponentChildren;
  ariaLabel?: string;
  headerRight?: ComponentChildren;
  footerLeft?: ComponentChildren;
  attribution?: string;
  lineOpacity?: number;
  onPitchMove?: (point: PitchPoint | null) => void;
  children?: ComponentChildren;
  overlay?: ComponentChildren;
  tooltip?: ComponentChildren;
}

export function Pitch120x80({
  orientation = 'horizontal',
  scope = 'full',
  showCoords = true,
  title,
  ariaLabel,
  headerRight,
  footerLeft,
  attribution = '',
  lineOpacity = 1,
  onPitchMove,
  children,
  overlay,
  tooltip,
}: Pitch120x80Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [cursor, setCursor] = useState<PitchPoint | null>(null);

  const viewBox = getPitchViewBox(orientation, scope);

  const handlePointerMove = (e: PointerEvent) => {
    const svg = svgRef.current;
    if (!svg) return;
    const pt = clientToPitchCoords(svg, e.clientX, e.clientY, orientation);
    setCursor(pt);
    onPitchMove?.(pt);
  };

  const handlePointerLeave = () => {
    setCursor(null);
    onPitchMove?.(null);
  };

  const svgClass = [
    'xt-pitch-svg',
    orientation === 'vertical'
      ? scope === 'final-third'
        ? 'xt-pitch-svg--vertical-third'
        : scope === 'attacking-half'
          ? 'xt-pitch-svg--vertical-half'
          : 'xt-pitch-svg--vertical'
      : scope === 'final-third'
        ? 'xt-pitch-svg--horizontal-third'
        : '',
  ]
    .filter(Boolean)
    .join(' ');

  const transform =
    orientation === 'vertical' ? `translate(0, ${PITCH.LENGTH}) rotate(-90)` : undefined;

  const computedAriaLabel =
    ariaLabel ?? (typeof title === 'string' ? title : 'Diagrama de cancha estándar StatsBomb 120 por 80');

  return (
    <div class="xt-pitch-wrap">
      {(title || showCoords || headerRight) && (
        <div class="xt-pitch-bar">
          <span class="xt-pitch-bar__title">
            {title ?? (orientation === 'horizontal' ? 'Cancha 120×80' : 'Cancha vertical 80×120')}
          </span>
          {headerRight ??
            (showCoords && (
              <span class="xt-pitch-bar__coords" aria-live="polite">
                <span>Cursor (x, y)</span>
                <span class="xt-pitch-bar__coord-val">
                  {cursor ? `${cursor.x.toFixed(1)}, ${cursor.y.toFixed(1)}` : '—, —'}
                </span>
              </span>
            ))}
        </div>
      )}

      <div class="xt-pitch-stage">
        <svg
          ref={svgRef}
          viewBox={viewBox}
          class={svgClass}
          role="img"
          aria-label={computedAriaLabel}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
        >
          <g transform={transform}>
            {/* Superficie de cancha */}
            <rect
              x={0}
              y={0}
              width={PITCH.LENGTH}
              height={PITCH.WIDTH}
              fill="#0D120F"
            />

            {/* Capas de datos / zonas inyectadas en coordenadas canónicas 120×80 */}
            {children}

            {/* Líneas oficiales StatsBomb 120×80 (trazo fino constante 1px) */}
            <g
              stroke="#4A584F"
              stroke-width="0.9"
              fill="none"
              opacity={lineOpacity}
              pointer-events="none"
            >
              {/* Perímetro */}
              <rect
                x={0}
                y={0}
                width={PITCH.LENGTH}
                height={PITCH.WIDTH}
                stroke="#7E8D83"
                stroke-width="1"
                vector-effect="non-scaling-stroke"
              />

              {/* Línea de mediocampo y círculo central */}
              <line
                x1={PITCH.HALF_X}
                y1={0}
                x2={PITCH.HALF_X}
                y2={PITCH.WIDTH}
                vector-effect="non-scaling-stroke"
              />
              <circle
                cx={PITCH.HALF_X}
                cy={PITCH.HALF_Y}
                r={PITCH.CENTER_CIRCLE_R}
                vector-effect="non-scaling-stroke"
              />
              <circle cx={PITCH.HALF_X} cy={PITCH.HALF_Y} r={0.5} fill="#7E8D83" stroke="none" />

              {/* Área grande izquierda y derecha (18×44) */}
              <rect
                x={0}
                y={PITCH.PENALTY_AREA_Y}
                width={PITCH.PENALTY_AREA_W}
                height={PITCH.PENALTY_AREA_H}
                vector-effect="non-scaling-stroke"
              />
              <rect
                x={PITCH.LENGTH - PITCH.PENALTY_AREA_W}
                y={PITCH.PENALTY_AREA_Y}
                width={PITCH.PENALTY_AREA_W}
                height={PITCH.PENALTY_AREA_H}
                vector-effect="non-scaling-stroke"
              />

              {/* Área chica izquierda y derecha (6×20) */}
              <rect
                x={0}
                y={PITCH.SIX_YARD_Y}
                width={PITCH.SIX_YARD_W}
                height={PITCH.SIX_YARD_H}
                vector-effect="non-scaling-stroke"
              />
              <rect
                x={PITCH.LENGTH - PITCH.SIX_YARD_W}
                y={PITCH.SIX_YARD_Y}
                width={PITCH.SIX_YARD_W}
                height={PITCH.SIX_YARD_H}
                vector-effect="non-scaling-stroke"
              />

              {/* Puntos de penal (12, 40) y (108, 40) */}
              <circle cx={PITCH.PENALTY_SPOT_LEFT_X} cy={PITCH.HALF_Y} r={0.45} fill="#7E8D83" stroke="none" />
              <circle cx={PITCH.PENALTY_SPOT_RIGHT_X} cy={PITCH.HALF_Y} r={0.45} fill="#7E8D83" stroke="none" />

              {/* Semicírculos de área (radio 10 desde punto penal) */}
              <path d="M 18 32 A 10 10 0 0 1 18 48" vector-effect="non-scaling-stroke" />
              <path d="M 102 32 A 10 10 0 0 0 102 48" vector-effect="non-scaling-stroke" />

              {/* Porterías */}
              <rect
                x={-PITCH.GOAL_DEPTH}
                y={PITCH.GOAL_Y}
                width={PITCH.GOAL_DEPTH}
                height={PITCH.GOAL_W}
                stroke="#D6DDD7"
                stroke-width="1"
                vector-effect="non-scaling-stroke"
              />
              <rect
                x={PITCH.LENGTH}
                y={PITCH.GOAL_Y}
                width={PITCH.GOAL_DEPTH}
                height={PITCH.GOAL_W}
                stroke="#D6DDD7"
                stroke-width="1"
                vector-effect="non-scaling-stroke"
              />
            </g>

            {/* Indicador de cursor sobre el plano 120×80 */}
            {cursor && showCoords && (
              <g pointer-events="none">
                <line
                  x1={cursor.x}
                  y1={0}
                  x2={cursor.x}
                  y2={PITCH.WIDTH}
                  stroke="#3B9E62"
                  stroke-width="0.85"
                  stroke-dasharray="4 4"
                  opacity="0.5"
                  vector-effect="non-scaling-stroke"
                />
                <line
                  x1={0}
                  y1={cursor.y}
                  x2={PITCH.LENGTH}
                  y2={cursor.y}
                  stroke="#3B9E62"
                  stroke-width="0.85"
                  stroke-dasharray="4 4"
                  opacity="0.5"
                  vector-effect="non-scaling-stroke"
                />
                <circle cx={cursor.x} cy={cursor.y} r={0.75} fill="#3B9E62" />
              </g>
            )}
          </g>

          {/* Etiquetas derechas (sin rotar) inyectadas en coordenadas de viewport */}
          {overlay}
        </svg>

        {/* Tooltip flotante anclado al área exacta de la cancha */}
        {tooltip}
      </div>

      <div class="xt-pitch-foot">
        <span class="xt-pitch-dir">
          {footerLeft ??
            (orientation === 'horizontal'
              ? 'Sentido de ataque: izquierda → derecha (x: 0 → 120)'
              : 'Sentido de ataque: abajo → arriba (x: 0 → 120)')}
        </span>
        {attribution && <span class="xt-pitch-foot__source tabular">{attribution}</span>}
      </div>
    </div>
  );
}
