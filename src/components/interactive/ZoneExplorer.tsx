import { useMemo, useState } from 'preact/hooks';
import { ChartTooltip } from './ChartTooltip';
import { Pitch120x80 } from './Pitch120x80';
import { SegmentedControl } from './SegmentedControl';
import { EntityMark } from './EntityMark';
import { useJsonData } from './useJsonData';
import { withBase } from '../../lib/paths';

import {
  BOX_MICROZONES,
  FIVE_LANES_ZONES,
  FOUR_ZONES_UEFA,
  GRID_18_TACTICAL_ZONES,
  GRID_18_ZONES,
  GRID_20_ZONES,
  THIRDS_ZONES,
  getPitchViewBox,
  pitchToSvgPoint,
  type PitchOrientation,
  type PitchScope,
  type ZoneDef,
} from './pitchMath';

interface ShotEvent {
  id: string;
  team: 'Argentina' | 'France';
  player: string;
  minute: number;
  second: number;
  x: number;
  y: number;
  xg: number;
  outcome: string;
  shot_type: string;
}

export type ZoneViewId =
  | 'thirds'
  | 'fourZones'
  | 'lanes'
  | 'grid20'
  | 'grid18-eq'
  | 'grid18-tac'
  | 'microzones';

type TeamFilter = 'all' | 'Argentina' | 'France';

const VIEW_LABELS: Record<ZoneViewId, string> = {
  thirds: '3 tercios',
  fourZones: '4 zonas UEFA',
  lanes: '5 carriles',
  grid20: '20 zonas (5×4)',
  'grid18-eq': '18 zonas · Equidistante',
  'grid18-tac': '18 zonas · Táctica',
  microzones: '5 microzonas',
};

function getZonesForView(view: ZoneViewId): ZoneDef[] {
  switch (view) {
    case 'thirds':
      return THIRDS_ZONES;
    case 'fourZones':
      return FOUR_ZONES_UEFA;
    case 'lanes':
      return FIVE_LANES_ZONES;
    case 'grid20':
      return GRID_20_ZONES;
    case 'grid18-eq':
      return GRID_18_ZONES;
    case 'grid18-tac':
      return GRID_18_TACTICAL_ZONES;
    case 'microzones':
      return BOX_MICROZONES;
  }
}

export interface ZoneExplorerProps {
  initialOrientation?: PitchOrientation;
  initialScope?: PitchScope;
  initialView?: ZoneViewId;
  availableViews?: ZoneViewId[];
  initialZoneId?: string;
  showMatchShots?: boolean;
  shotsDataUrl?: string;
}

export function ZoneExplorer({
  initialOrientation = 'horizontal',
  initialScope,
  initialView = 'lanes',
  availableViews = ['thirds', 'fourZones', 'lanes', 'grid20', 'grid18-eq', 'grid18-tac', 'microzones'],
  initialZoneId,
  showMatchShots = false,
  shotsDataUrl = withBase('/data/arg-fra-2022/shots.json'),
}: ZoneExplorerProps) {
  const [orientation, setOrientation] = useState<PitchOrientation>(initialOrientation);
  const [view, setView] = useState<ZoneViewId>(initialView);
  const [teamFilter, setTeamFilter] = useState<TeamFilter>('all');
  const [hoveredZone, setHoveredZone] = useState<ZoneDef | null>(null);

  const { data: shotsDataset } = useJsonData<{ shots?: ShotEvent[] }>(
    showMatchShots ? shotsDataUrl : null
  );
  const shots = useMemo(
    () => (shotsDataset?.shots ?? []).filter((s) => s.shot_type !== 'Penalty'),
    [shotsDataset]
  );

  const scope: PitchScope = initialScope ?? (view === 'microzones' ? 'final-third' : 'full');
  const visibleZones = useMemo<ZoneDef[]>(() => getZonesForView(view), [view]);

  const defaultZone = useMemo(() => {
    if (initialZoneId) {
      const exact = visibleZones.find((z) => z.id === initialZoneId);
      if (exact) return exact;
    }
    return (
      visibleZones.find((z) => z.id === 'micro-golden') ??
      visibleZones.find((z) => z.shortLabel === 'Z14') ??
      visibleZones.find((z) => z.tone === 'green') ??
      visibleZones[0] ??
      null
    );
  }, [visibleZones, initialZoneId]);

  const [activeZone, setActiveZone] = useState<ZoneDef | null>(defaultZone);

  const displayedZone = useMemo(() => {
    if (activeZone && visibleZones.some((z) => z.id === activeZone.id)) {
      return activeZone;
    }
    return defaultZone;
  }, [activeZone, visibleZones, defaultZone]);

  const filteredShots = useMemo(() => {
    if (!showMatchShots) return [];
    return teamFilter === 'all' ? shots : shots.filter((s) => s.team === teamFilter);
  }, [showMatchShots, shots, teamFilter]);

  const zoneShotStats = useMemo(() => {
    if (!showMatchShots || !displayedZone) return null;
    const inside = filteredShots.filter(
      (s) =>
        s.x >= displayedZone.x &&
        s.x <= displayedZone.x + displayedZone.w &&
        s.y >= displayedZone.y &&
        s.y <= displayedZone.y + displayedZone.h
    );
    const totalXg = inside.reduce((acc, s) => acc + s.xg, 0);
    const goals = inside.filter((s) => s.outcome === 'Goal').length;
    return {
      count: inside.length,
      xg: totalXg,
      xgPerShot: inside.length > 0 ? totalXg / inside.length : 0,
      goals,
    };
  }, [showMatchShots, displayedZone, filteredShots]);

  const getFill = (z: ZoneDef, hovered: boolean) => {
    if (z.tone === 'red') return hovered ? 'rgba(232, 76, 61, 0.30)' : 'rgba(232, 76, 61, 0.15)';
    if (z.tone === 'amber') return hovered ? 'rgba(221, 164, 72, 0.28)' : 'rgba(221, 164, 72, 0.13)';
    if (z.tone === 'teal') return hovered ? 'rgba(63, 181, 168, 0.26)' : 'rgba(63, 181, 168, 0.11)';
    if (z.tone === 'sky') return hovered ? 'rgba(86, 163, 217, 0.22)' : 'rgba(86, 163, 217, 0.08)';
    if (z.tone === 'green') return hovered ? 'rgba(59, 158, 98, 0.26)' : 'rgba(59, 158, 98, 0.12)';
    return hovered ? 'rgba(238, 242, 238, 0.11)' : 'rgba(238, 242, 238, 0.025)';
  };

  const getStroke = (z: ZoneDef, hovered: boolean) => {
    if (z.tone === 'red') return '#E84C3D';
    if (z.tone === 'amber') return '#DDA448';
    if (z.tone === 'teal') return '#3FB5A8';
    if (z.tone === 'sky') return hovered ? '#56A3D9' : 'rgba(86, 163, 217, 0.58)';
    if (z.tone === 'green') return '#3B9E62';
    return hovered ? '#98A59B' : '#2C3A31';
  };

  return (
    <div class="xt-viz">
      <div class="xt-toolbar">
        <div class="xt-toolbar__row xt-toolbar__row--lined">
          {availableViews.length > 1 && (
            <div class="xt-toolbar__slot">
              <SegmentedControl<ZoneViewId>
                variant="tabs"
                mode="single"
                label="Elegir partición espacial sobre cancha 120×80"
                options={availableViews.map((id) => ({ value: id, label: VIEW_LABELS[id] }))}
                value={view}
                onChange={(next) => {
                  setView(next);
                  setActiveZone(null);
                }}
              />
            </div>
          )}

          <div class="xt-toolbar__slot xt-toolbar__slot--end">
            <SegmentedControl<PitchOrientation>
              variant="segmented"
              mode="single"
              label="Orientación de la cancha"
              options={[
                { value: 'horizontal', label: 'Horizontal' },
                { value: 'vertical', label: 'Vertical' },
              ]}
              value={orientation}
              onChange={setOrientation}
            />
          </div>
        </div>

        {showMatchShots && (
          <div class="xt-toolbar__sub">
            <SegmentedControl<TeamFilter>
              variant="segmented"
              mode="single"
              label="Filtrar remates de Argentina vs. Francia"
              options={[
                { value: 'all', label: 'Ambos equipos' },
                { value: 'Argentina', label: 'Argentina', tone: 'green', entity: 'argentina' },
                { value: 'France', label: 'Francia', tone: 'red', entity: 'france' },
              ]}
              value={teamFilter}
              onChange={setTeamFilter}
            />
            <span class="xt-toolbar__meta">{filteredShots.length} remates sin penal mostrados</span>
          </div>
        )}
      </div>

      <div class="xt-zone-panel">
        <div class="xt-zone-panel__stage">
          <Pitch120x80
            orientation={orientation}
            scope={scope}
            title={
              showMatchShots ? (
                <>
                  <span>{VIEW_LABELS[view]} ·</span>
                  <EntityMark id="argentina" />
                  <span>vs.</span>
                  <EntityMark id="france" />
                  <span>(2022)</span>
                </>
              ) : (
                VIEW_LABELS[view]
              )
            }
            ariaLabel={
              showMatchShots
                ? `${VIEW_LABELS[view]} con remates sin penal de Argentina vs. Francia 2022`
                : `${VIEW_LABELS[view]} sobre cancha 120 por 80`
            }
            attribution={showMatchShots ? 'match_id 3869685 · remates sin penal' : ''}
            tooltip={(() => {
              if (!hoveredZone) return null;
              const minVisibleX =
                scope === 'final-third' ? 78 : scope === 'attacking-half' ? 60 : 0;
              const cx =
                hoveredZone.x < minVisibleX
                  ? (minVisibleX + hoveredZone.x + hoveredZone.w) / 2
                  : hoveredZone.x + hoveredZone.w / 2;
              const cy = hoveredZone.y + hoveredZone.h / 2;
              const { sx, sy } = pitchToSvgPoint(cx, cy, orientation);
              const [vx, vy, vw, vh] = getPitchViewBox(orientation, scope).split(' ').map(Number);
              const xPct = ((sx - vx) / vw) * 100;
              const yPct = ((sy - vy) / vh) * 100;
              const zoneShots = showMatchShots
                ? filteredShots.filter(
                    (s) =>
                      s.x >= hoveredZone.x &&
                      s.x <= hoveredZone.x + hoveredZone.w &&
                      s.y >= hoveredZone.y &&
                      s.y <= hoveredZone.y + hoveredZone.h
                  )
                : [];
              return (
                <ChartTooltip
                  visible
                  xPct={xPct}
                  yPct={yPct}
                  title={hoveredZone.label}
                  badge={`x ${hoveredZone.x}–${hoveredZone.x + hoveredZone.w}`}
                  rows={[
                    {
                      label: 'Rango (x, y)',
                      value: `[${hoveredZone.x}, ${hoveredZone.x + hoveredZone.w}] × [${hoveredZone.y.toFixed(0)}, ${(hoveredZone.y + hoveredZone.h).toFixed(0)}]`,
                    },
                    ...(showMatchShots
                      ? [
                          {
                            label: 'Remates en zona',
                            value: `${zoneShots.length} (${zoneShots.reduce((a, s) => a + s.xg, 0).toFixed(2)} NPxG)`,
                          },
                        ]
                      : []),
                  ]}
                  note={hoveredZone.description}
                />
              );
            })()}
            overlay={
              <g pointer-events="none">
                {visibleZones.map((zone) => {
                  const minVisibleX =
                    scope === 'final-third' ? 78 : scope === 'attacking-half' ? 60 : 0;
                  if (zone.x + zone.w <= minVisibleX) return null;

                  const cx =
                    zone.x < minVisibleX
                      ? (minVisibleX + zone.x + zone.w) / 2
                      : zone.x + zone.w / 2;
                  const cy = zone.y + zone.h / 2;
                  const { sx, sy } = pitchToSvgPoint(cx, cy, orientation);

                  const isSelected = displayedZone?.id === zone.id;
                  const fill =
                    isSelected || zone.tone === 'red' || zone.tone === 'green'
                      ? '#EEF2EE'
                      : '#98A59B';

                  // Microzones: clean orientation-aware layout with zero overlap
                  if (zone.layer === 'microzones') {
                    const isNarrowStrip =
                      orientation === 'horizontal' &&
                      (zone.id === 'micro-six-yard' || zone.id === 'micro-edge-box');
                    const isGoldenHoriz =
                      orientation === 'horizontal' && zone.id === 'micro-golden';

                    const fontSize =
                      orientation === 'vertical'
                        ? zone.w >= 12
                          ? '1.6'
                          : '1.45'
                        : isNarrowStrip
                          ? '1.45'
                          : '1.3';

                    if (isGoldenHoriz) {
                      return (
                        <text
                          key={`lbl-${zone.id}`}
                          x={sx}
                          y={sy}
                          text-anchor="middle"
                          dominant-baseline="central"
                          fill={fill}
                          opacity={isSelected ? 1 : 0.88}
                          font-family="Golos Text, sans-serif"
                          font-size="1.45"
                          font-weight="700"
                          paint-order="stroke"
                          stroke="#0D120F"
                          stroke-width="3"
                          stroke-linejoin="round"
                          vector-effect="non-scaling-stroke"
                        >
                          <tspan x={sx} dy="-0.55em">
                            Zona
                          </tspan>
                          <tspan x={sx} dy="1.15em">
                            Dorada
                          </tspan>
                        </text>
                      );
                    }

                    return (
                      <text
                        key={`lbl-${zone.id}`}
                        x={sx}
                        y={sy}
                        transform={isNarrowStrip ? `rotate(-90 ${sx} ${sy})` : undefined}
                        text-anchor="middle"
                        dominant-baseline="central"
                        fill={fill}
                        opacity={isSelected ? 1 : 0.85}
                        font-family="Golos Text, sans-serif"
                        font-size={fontSize}
                        font-weight={zone.tone === 'red' || isSelected ? '700' : '600'}
                        paint-order="stroke"
                        stroke="#0D120F"
                        stroke-width="3"
                        stroke-linejoin="round"
                        vector-effect="non-scaling-stroke"
                      >
                        {zone.shortLabel}
                      </text>
                    );
                  }

                  // 5 vertical lanes in vertical orientation: 2 upright lines fit cleanly inside 12-yd half-spaces
                  if (zone.layer === 'lanes' && orientation === 'vertical') {
                    const parts = zone.shortLabel.split(' ');
                    return (
                      <text
                        key={`lbl-${zone.id}`}
                        x={sx}
                        y={sy}
                        text-anchor="middle"
                        dominant-baseline="central"
                        fill={fill}
                        font-family="Golos Text, sans-serif"
                        font-size="1.75"
                        font-weight={isSelected ? '700' : '500'}
                        paint-order="stroke"
                        stroke="#0D120F"
                        stroke-width="2.5"
                        stroke-linejoin="round"
                        vector-effect="non-scaling-stroke"
                      >
                        {parts.length >= 2 ? (
                          <>
                            <tspan x={sx} dy="-0.55em">
                              {parts[0]}
                            </tspan>
                            <tspan x={sx} dy="1.15em">
                              {parts.slice(1).join(' ')}
                            </tspan>
                          </>
                        ) : (
                          zone.shortLabel
                        )}
                      </text>
                    );
                  }

                  const fontSize =
                    zone.layer === 'grid18'
                      ? scope === 'final-third'
                        ? '2.1'
                        : '2.55'
                      : zone.layer === 'grid20'
                        ? '2.25'
                        : '2.4';

                  return (
                    <text
                      key={`lbl-${zone.id}`}
                      x={sx}
                      y={sy}
                      text-anchor="middle"
                      dominant-baseline="central"
                      fill={fill}
                      font-family="Golos Text, sans-serif"
                      font-size={fontSize}
                      font-weight={zone.tone === 'red' || isSelected ? '700' : '500'}
                      paint-order="stroke"
                      stroke="#0D120F"
                      stroke-width="2.5"
                      stroke-linejoin="round"
                      vector-effect="non-scaling-stroke"
                    >
                      {zone.shortLabel}
                    </text>
                  );
                })}
              </g>
            }
          >
            {visibleZones.map((zone) => {
              const hovered = displayedZone?.id === zone.id;
              return (
                <rect
                  key={zone.id}
                  x={zone.x}
                  y={zone.y}
                  width={zone.w}
                  height={zone.h}
                  fill={getFill(zone, hovered)}
                  stroke={getStroke(zone, hovered)}
                  stroke-width={hovered ? '1' : '0.65'}
                  stroke-dasharray={zone.layer === 'lanes' ? '4 3' : undefined}
                  vector-effect="non-scaling-stroke"
                  style={{ cursor: 'pointer' }}
                  tabIndex={0}
                  role="button"
                  aria-label={`${zone.label}: x ${zone.x} a ${zone.x + zone.w}, y ${zone.y} a ${zone.y + zone.h}`}
                  onMouseEnter={() => {
                    setActiveZone(zone);
                    setHoveredZone(zone);
                  }}
                  onMouseLeave={() => setHoveredZone(null)}
                  onFocus={() => {
                    setActiveZone(zone);
                    setHoveredZone(zone);
                  }}
                  onBlur={() => setHoveredZone(null)}
                  onClick={() => setActiveZone(zone)}
                />
              );
            })}

            {showMatchShots &&
              filteredShots.map((shot) => {
                const isGoal = shot.outcome === 'Goal';
                const color = shot.team === 'Argentina' ? '#3B9E62' : '#E84C3D';
                const r = Math.max(0.85, Math.min(2.25, 0.75 + Math.sqrt(shot.xg) * 2.05));
                return (
                  <circle
                    key={shot.id}
                    cx={shot.x}
                    cy={shot.y}
                    r={r}
                    fill={color}
                    fill-opacity={isGoal ? 0.94 : 0.62}
                    stroke={isGoal ? '#EEF2EE' : color}
                    stroke-width={isGoal ? '1.15' : '0.8'}
                    vector-effect="non-scaling-stroke"
                    pointer-events="none"
                  />
                );
              })}
          </Pitch120x80>
        </div>

        <aside class="xt-zone-panel__aside" aria-live="polite">
          <div class="xt-zone-info">
            <div class="xt-zone-info__k">Zona inspeccionada</div>
            {displayedZone ? (
              <>
                <div class="xt-zone-info__title">{displayedZone.label}</div>
                <div
                  class={`xt-zone-info__coords ${displayedZone.tone === 'red' ? 'xt-zone-info__coords--red' : ''}`}
                >
                  x: {displayedZone.x}–{Math.round((displayedZone.x + displayedZone.w) * 10) / 10} · y:{' '}
                  {displayedZone.y}–{Math.round((displayedZone.y + displayedZone.h) * 10) / 10}
                </div>
                <p class="xt-zone-info__desc">{displayedZone.description}</p>

                {zoneShotStats && (
                  <div class="xt-node-facts tabular">
                    <div class="xt-tooltip__row">
                      <span class="xt-tooltip__label">Remates sin penal</span>
                      <span class="xt-tooltip__val">{zoneShotStats.count}</span>
                    </div>
                    <div class="xt-tooltip__row">
                      <span class="xt-tooltip__label">xG acumulado</span>
                      <span class="xt-tooltip__val">{zoneShotStats.xg.toFixed(2)}</span>
                    </div>
                    <div class="xt-tooltip__row">
                      <span class="xt-tooltip__label">xG medio / tiro</span>
                      <span class="xt-tooltip__val">
                        {zoneShotStats.count > 0 ? zoneShotStats.xgPerShot.toFixed(3) : '—'}
                      </span>
                    </div>
                    <div class="xt-tooltip__row">
                      <span class="xt-tooltip__label">Goles</span>
                      <span class="xt-tooltip__val">{zoneShotStats.goals}</span>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <p class="xt-zone-info__desc">
                Selecciona cualquier zona de la cancha para inspeccionar sus límites exactos en
                StatsBomb 120×80.
              </p>
            )}
          </div>

          <div class="xt-zone-legend">
            {showMatchShots ? (
              <>
                <div class="xt-zone-legend__row">
                  <EntityMark id="argentina" />
                  <span class="xt-swatch xt-swatch--green" />
                  <span>Argentina / cutbacks y progresión</span>
                </div>
                <div class="xt-zone-legend__row">
                  <EntityMark id="france" />
                  <span class="xt-swatch xt-swatch--red" />
                  <span>Francia / Zona Dorada y Área chica</span>
                </div>
                <div class="xt-zone-legend__row">
                  <span class="xt-ring-swatch" />
                  <span>Borde tiza = gol (radio proporcional a xG)</span>
                </div>
              </>
            ) : (
              <>
                <div class="xt-zone-legend__row">
                  <span class="xt-swatch xt-swatch--green" />
                  <span>Progresión, half-spaces, Z13/Z15 y cutbacks</span>
                </div>
                <div class="xt-zone-legend__row">
                  <span class="xt-swatch xt-swatch--red" />
                  <span>Zona 14, Zona Dorada y Área chica</span>
                </div>
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
