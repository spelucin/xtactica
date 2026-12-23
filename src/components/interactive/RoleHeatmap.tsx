import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { ChartTooltip } from './ChartTooltip';
import { Pitch120x80 } from './Pitch120x80';
import { EntityMark } from './EntityMark';
import { classifyLane } from './formationHelpers';
import { FIVE_LANES_ZONES } from './pitchMath';
import { kdeCellColor, THERMAL_GRADIENT_CSS, type KdeTone, type RoleEntry } from './roleTypes';

function classifyThird(x: number): string {
  if (x < 40) return 'Tercio defensivo';
  if (x < 80) return 'Tercio medio';
  return 'Tercio final';
}

export interface RoleHeatmapProps {
  role: RoleEntry;
  phase: 'on_ball' | 'off_ball';
  tone?: KdeTone;
  showGuides?: boolean;
  compact?: boolean;
  showZoneShares?: boolean;
  headerActions?: ComponentChildren;
  footerActions?: ComponentChildren;
}

export function RoleHeatmap({
  role,
  phase,
  tone,
  showGuides = true,
  compact = false,
  showZoneShares = false,
  headerActions,
  footerActions,
}: RoleHeatmapProps) {
  const [hoveredCell, setHoveredCell] = useState<{
    x: number;
    y: number;
    val: number;
  } | null>(null);

  const spatial = phase === 'on_ball' ? role.spatial_summary.on_ball : role.spatial_summary.off_ball;
  const markerAccent =
    tone === 'sky' ? '#56A3D9' : tone === 'red' ? '#E84C3D' : '#3B9E62';
  const grid = spatial.kde_grid;
  const rows = grid.length || 20;
  const cols = grid[0]?.length || 30;
  const cellW = 120 / cols;
  const cellH = 80 / rows;

  const phaseLabel = phase === 'on_ball' ? 'Con balón' : 'Sin balón';
  const medLabelY = spatial.median_y - 4.2 < 5 ? spatial.median_y + 5.2 : spatial.median_y - 3.6;

  return (
    <div class="xt-heatmap-card">
      <Pitch120x80
        orientation="horizontal"
        scope="full"
        lineOpacity={0.92}
        showCoords={false}
        title={
          <>
            {tone === 'green' && <span class="xt-swatch xt-swatch--green" aria-hidden="true" />}
            {tone === 'sky' && <span class="xt-swatch xt-swatch--sky" aria-hidden="true" />}
            <EntityMark id={role.entity} />
            <span>
              {role.player_name} · {role.role_short}
            </span>
          </>
        }
        headerRight={
          headerActions ?? (
            <span class="xt-pitch-bar__coords tabular" aria-live="polite">
              {hoveredCell ? (
                <span>
                  ({hoveredCell.x.toFixed(0)}, {hoveredCell.y.toFixed(0)}) ·{' '}
                  {Math.round(hoveredCell.val * 100)}%
                </span>
              ) : (
                <span title={`Total de acciones registradas en juego abierto (${phaseLabel})`}>
                  {phaseLabel} · {spatial.event_count} acc.
                </span>
              )}
            </span>
          )
        }
        ariaLabel={`Mapa de calor KDE 120 por 80 de ${role.player_name} (${role.role_name_es}), ${phaseLabel}`}
        footerLeft={
          footerActions ?? (
            <span class="xt-thermal-scale tabular">
              <span>Frío</span>
              <span
                class="xt-thermal-scale__bar"
                style={{ background: THERMAL_GRADIENT_CSS }}
                aria-hidden="true"
              />
              <span>Caliente (pico)</span>
              <span class="text-subtle" aria-hidden="true">·</span>
              <span>
                Med. ({spatial.median_x.toFixed(1)}, {spatial.median_y.toFixed(1)})
              </span>
            </span>
          )
        }
        attribution={
          compact
            ? `${Math.round(role.minutes_played)}' · ${role.competition}`
            : `${role.competition} · ${Math.round(role.minutes_played)}'`
        }
        tooltip={
          <ChartTooltip
            visible={hoveredCell !== null}
            xPct={hoveredCell ? ((hoveredCell.x + 2) / 124) * 100 : 50}
            yPct={hoveredCell ? ((hoveredCell.y + 2) / 84) * 100 : 50}
            title={role.player_name}
            badge={hoveredCell ? `(${hoveredCell.x.toFixed(0)}, ${hoveredCell.y.toFixed(0)})` : undefined}
            rows={
              hoveredCell
                ? [
                    { label: 'Densidad relativa', value: `${Math.round(hoveredCell.val * 100)}%` },
                    { label: 'Fase', value: `${phaseLabel} (${spatial.event_count} acciones)` },
                    { label: 'Zona', value: `${classifyThird(hoveredCell.x)} · ${classifyLane(hoveredCell.y)}` },
                  ]
                : []
            }
          />
        }
        overlay={
          <g pointer-events="none">
            {showGuides && (
              <text
                x={90}
                y={29.4}
                text-anchor="middle"
                fill="rgba(232, 76, 61, 0.85)"
                font-family="Golos Text, sans-serif"
                font-size="2.05"
                font-weight="700"
                paint-order="stroke"
                stroke="#0D120F"
                stroke-width="2.6"
                stroke-linejoin="round"
                vector-effect="non-scaling-stroke"
              >
                Z14
              </text>
            )}
            <text
              x={Math.min(109, Math.max(11, spatial.median_x))}
              y={medLabelY}
              text-anchor="middle"
              fill="#EEF2EE"
              font-family="Golos Text, sans-serif"
              font-size="2.2"
              font-weight="700"
              paint-order="stroke"
              stroke="#0D120F"
              stroke-width="2.8"
              stroke-linejoin="round"
              vector-effect="non-scaling-stroke"
            >
              ({spatial.median_x.toFixed(1)}, {spatial.median_y.toFixed(1)})
            </text>
          </g>
        }
      >
        <g onPointerLeave={() => setHoveredCell(null)}>
          {grid.map((rowVals, rIdx) =>
            rowVals.map((val, cIdx) => {
              const cx = cIdx * cellW;
              const cy = rIdx * cellH;
              const fill = kdeCellColor(val);
              return (
                <rect
                  key={`${rIdx}-${cIdx}`}
                  class="xt-kde-cell"
                  x={cx}
                  y={cy}
                  width={cellW + 0.08}
                  height={cellH + 0.08}
                  fill={fill}
                  onPointerEnter={() =>
                    setHoveredCell({ x: cx + cellW / 2, y: cy + cellH / 2, val })
                  }
                />
              );
            })
          )}
        </g>

        {showGuides && (
          <g pointer-events="none">
            {FIVE_LANES_ZONES.map((lane) => (
              <rect
                key={lane.id}
                x={lane.x}
                y={lane.y}
                width={lane.w}
                height={lane.h}
                fill="none"
                stroke="#34443A"
                stroke-width="0.65"
                stroke-dasharray="3 4"
                opacity="0.7"
                vector-effect="non-scaling-stroke"
              />
            ))}
            <rect
              x={80}
              y={26.7}
              width={20}
              height={26.6}
              fill="none"
              stroke="#E84C3D"
              stroke-width="0.95"
              stroke-dasharray="4 3"
              opacity="0.82"
              vector-effect="non-scaling-stroke"
            />
          </g>
        )}

        {spatial.event_count > 0 && (
          <g
            class="xt-kde-marker"
            style={{ transform: `translate(${spatial.median_x}px, ${spatial.median_y}px)` }}
            pointer-events="none"
          >
            <ellipse
              cx={0}
              cy={0}
              rx={Math.max(2, spatial.std_x * 0.5)}
              ry={Math.max(2, spatial.std_y * 0.5)}
              fill="none"
              stroke="#0D120F"
              stroke-width="2.1"
              stroke-dasharray="3.5 3"
              opacity="0.72"
              vector-effect="non-scaling-stroke"
            />
            <ellipse
              cx={0}
              cy={0}
              rx={Math.max(2, spatial.std_x * 0.5)}
              ry={Math.max(2, spatial.std_y * 0.5)}
              fill="none"
              stroke="#EEF2EE"
              stroke-width="0.95"
              stroke-dasharray="3.5 3"
              opacity="0.92"
              vector-effect="non-scaling-stroke"
            />
            <line
              x1={-2.2}
              y1={0}
              x2={2.2}
              y2={0}
              stroke="#0D120F"
              stroke-width="2.4"
              vector-effect="non-scaling-stroke"
            />
            <line
              x1={0}
              y1={-2.2}
              x2={0}
              y2={2.2}
              stroke="#0D120F"
              stroke-width="2.4"
              vector-effect="non-scaling-stroke"
            />
            <line
              x1={-2.1}
              y1={0}
              x2={2.1}
              y2={0}
              stroke="#EEF2EE"
              stroke-width="1.1"
              vector-effect="non-scaling-stroke"
            />
            <line
              x1={0}
              y1={-2.1}
              x2={0}
              y2={2.1}
              stroke="#EEF2EE"
              stroke-width="1.1"
              vector-effect="non-scaling-stroke"
            />
            <circle
              cx={0}
              cy={0}
              r={1.25}
              fill={markerAccent}
              stroke="#EEF2EE"
              stroke-width="1.05"
              vector-effect="non-scaling-stroke"
            />
          </g>
        )}
      </Pitch120x80>

      {showZoneShares && (
        <div class="xt-zone-shares tabular">
          <span>Def. {spatial.zone_shares.defensive_third.toFixed(0)}%</span>
          <span>Medio {spatial.zone_shares.middle_third.toFixed(0)}%</span>
          <span>Final {spatial.zone_shares.final_third.toFixed(0)}%</span>
          <span>Bandas {spatial.zone_shares.wide_lanes.toFixed(0)}%</span>
          <span>HS {spatial.zone_shares.half_spaces.toFixed(0)}%</span>
          <span>Área {spatial.zone_shares.penalty_box.toFixed(0)}%</span>
        </div>
      )}
    </div>
  );
}
