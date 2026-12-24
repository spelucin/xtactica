import { useEffect, useMemo, useState } from 'preact/hooks';
import { FormationGlyph } from '../icons/TacticalIcons';
import { ChartTooltip } from './ChartTooltip';
import { Pitch120x80 } from './Pitch120x80';
import { SegmentedControl } from './SegmentedControl';
import { EntityMark } from './EntityMark';
import { useJsonData } from './useJsonData';
import { FIVE_LANES_ZONES, pitchToSvgPoint } from './pitchMath';
import { teamNameToEntity } from '../../data/entities';
import { withBase } from '../../lib/paths';

import {
  classifyLane,
  formatAttribution,
  positionLabelEs,
  shortPlayer,
  teamLabelEs,
  type Cap2Node,
  type Cap2Source,
  type Cap2TeamNetwork,
} from './formationHelpers';

interface PhaseDataset {
  source: Cap2Source;
  default_team: string;
  teams: Record<string, Cap2TeamNetwork>;
}

type PhaseView = 'possession' | 'defense' | 'vectors';

export interface PhaseShapeToggleProps {
  dataUrl?: string;
}

export function PhaseShapeToggle({
  dataUrl = withBase('/data/cap2-formaciones/2-2-bundesliga-mutacion.json'),
}: PhaseShapeToggleProps) {
  const { data, error } = useJsonData<PhaseDataset>(dataUrl, 'Error cargando fases.');

  const [team, setTeam] = useState<string>('Borussia Dortmund');
  const [view, setView] = useState<PhaseView>('vectors');
  const [showHull, setShowHull] = useState<boolean>(true);
  const [showLanes, setShowLanes] = useState<boolean>(true);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [hoveredId, setHoveredId] = useState<number | null>(null);

  useEffect(() => {
    if (data) {
      setTeam(data.default_team || Object.keys(data.teams)[0] || '');
    }
  }, [data]);

  const teamKeys = useMemo(() => (data ? Object.keys(data.teams) : []), [data]);
  const currentTeam = data && data.teams[team] ? data.teams[team] : null;

  const topMovers = useMemo(() => {
    if (!currentTeam) return [];
    return [...currentTeam.nodes]
      .filter((n) => n.position !== 'Goalkeeper' && n.delta_x_phase !== null)
      .sort((a, b) => Math.abs(b.delta_x_phase ?? 0) - Math.abs(a.delta_x_phase ?? 0))
      .slice(0, 4);
  }, [currentTeam]);

  useEffect(() => {
    if (!currentTeam) return;
    if (topMovers.length > 0) {
      setSelectedId(topMovers[0].player_id);
    } else {
      setSelectedId(currentTeam.nodes[0]?.player_id ?? null);
    }
  }, [team, currentTeam]);

  if (error) return <div class="xt-table-empty">{error}</div>;
  if (!data || !currentTeam) {
    return <div class="xt-table-empty">Cargando mutación con/sin balón (1. Bundesliga 2023/24)…</div>;
  }

  const isPrimary = team === data.default_team;
  const accent = isPrimary ? '#3B9E62' : '#E84C3D';
  const accentFill = isPrimary ? 'rgba(59, 158, 98, 0.11)' : 'rgba(232, 76, 61, 0.11)';
  const entityId = teamNameToEntity(team);

  const nodeMap = new Map<number, Cap2Node>();
  for (const n of currentTeam.nodes) nodeMap.set(n.player_id, n);
  const selectedNode = selectedId !== null ? (nodeMap.get(selectedId) ?? null) : null;
  const maxEdge = Math.max(3, ...currentTeam.edges.map((e) => e.count));

  const posHullPts = currentTeam.convex_hull_possession.polygon
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ');
  const defHullPts = currentTeam.convex_hull_defense.polygon
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ');

  const phaseGap = currentTeam.avg_possession_height_x - currentTeam.avg_defensive_height_x;

  const getDisplayCoords = (n: Cap2Node) => {
    if (view === 'defense' && n.def_avg_x !== null && n.def_avg_y !== null) {
      return { x: n.def_avg_x, y: n.def_avg_y };
    }
    return { x: n.avg_x, y: n.avg_y };
  };

  return (
    <div class="xt-viz">
      <div class="xt-toolbar">
        <div class="xt-toolbar__row xt-toolbar__row--lined">
          <div class="xt-toolbar__slot">
            <SegmentedControl<PhaseView>
              variant="tabs"
              mode="single"
              label="Seleccionar fase de juego"
              options={[
                { value: 'vectors', label: 'Vectores de mutación (ambas fases)' },
                { value: 'possession', label: 'Con balón (Pases)' },
                { value: 'defense', label: 'Sin balón (Defensa)' },
              ]}
              value={view}
              onChange={setView}
            />
          </div>

          <div class="xt-toolbar__slot xt-toolbar__slot--end">
            <SegmentedControl<string>
              variant="segmented"
              mode="single"
              label="Seleccionar equipo del partido"
              options={teamKeys.map((k) => ({
                value: k,
                label: `${teamLabelEs(k)} (${data.teams[k].formation_sheet})`,
                tone: k === data.default_team ? 'green' : 'red',
                entity: teamNameToEntity(k),
              }))}
              value={team}
              onChange={setTeam}
            />
          </div>
        </div>
      </div>

      <div class="xt-kpi-grid">
        <div class="xt-kpi-cell">
          <span class="xt-kpi-cell__k">Altura con balón (pases)</span>
          <span class="xt-kpi-cell__v tabular">x = {currentTeam.avg_possession_height_x.toFixed(1)}</span>
        </div>
        <div class="xt-kpi-cell">
          <span class="xt-kpi-cell__k">Altura sin balón (defensa)</span>
          <span class="xt-kpi-cell__v tabular">x = {currentTeam.avg_defensive_height_x.toFixed(1)}</span>
        </div>
        <div class="xt-kpi-cell">
          <span class="xt-kpi-cell__k">Brecha colectiva entre fases</span>
          <span class="xt-kpi-cell__v tabular">
            {phaseGap >= 0 ? `−${phaseGap.toFixed(1)}` : `+${Math.abs(phaseGap).toFixed(1)}`} yd al defender
          </span>
        </div>
        <div class="xt-kpi-cell">
          <span class="xt-kpi-cell__k">Convex Hull (Pos. → Def.)</span>
          <span class="xt-kpi-cell__v tabular">
            {Math.round(currentTeam.convex_hull_possession.area_yd2)} →{' '}
            {Math.round(currentTeam.convex_hull_defense.area_yd2)} yd²
          </span>
        </div>
      </div>

      <div class="xt-zone-panel">
        <div class="xt-zone-panel__stage">
          <Pitch120x80
            orientation="horizontal"
            scope="full"
            lineOpacity={0.75}
            title={
              <>
                {entityId && <EntityMark id={entityId} />}
                <FormationGlyph code={currentTeam.formation_sheet} />
                <span>
                  {teamLabelEs(team)} ({currentTeam.formation_sheet}) · {currentTeam.window_minutes}&apos; ({currentTeam.score_in_window})
                </span>
              </>
            }
            headerRight={
              <div class="xt-pitch-layers">
                <button
                  type="button"
                  class={`xt-layer-link${showHull ? ' is-active' : ''}`}
                  aria-pressed={showHull}
                  onClick={() => setShowHull((v) => !v)}
                >
                  Convex Hull
                </button>
                <span class="xt-layer-sep" aria-hidden="true">·</span>
                <button
                  type="button"
                  class={`xt-layer-link${showLanes ? ' is-active' : ''}`}
                  aria-pressed={showLanes}
                  onClick={() => setShowLanes((v) => !v)}
                >
                  5 carriles
                </button>
              </div>
            }
            ariaLabel={`${teamLabelEs(team)}: comparación entre fase con balón y sin balón en 120 por 80`}
            attribution={formatAttribution(data.source)}
            tooltip={(() => {
              const hn = hoveredId !== null ? nodeMap.get(hoveredId) : null;
              if (!hn) return null;
              const pos = getDisplayCoords(hn);
              return (
                <ChartTooltip
                  visible
                  xPct={((pos.x + 2) / 124) * 100}
                  yPct={((pos.y + 2) / 84) * 100}
                  title={shortPlayer(hn.name)}
                  badge={positionLabelEs(hn.position)}
                  rows={[
                    { label: 'Con balón', value: `(${hn.avg_x.toFixed(1)}, ${hn.avg_y.toFixed(1)}) · ${hn.passes_completed} pases` },
                    {
                      label: 'Sin balón',
                      value:
                        hn.def_avg_x !== null && hn.def_avg_y !== null
                          ? `(${hn.def_avg_x.toFixed(1)}, ${hn.def_avg_y.toFixed(1)}) · ${hn.def_actions} acc.`
                          : 'Sin registros',
                    },
                    ...(hn.delta_x_phase !== null
                      ? [{ label: 'Mutación Δx', value: `${hn.delta_x_phase >= 0 ? '+' : ''}${hn.delta_x_phase.toFixed(1)} yd` }]
                      : []),
                  ]}
                  note={hn.low_sample_def ? 'Muestra defensiva baja (< 5 acciones).' : undefined}
                />
              );
            })()}
            overlay={
              <g pointer-events="none">
                {currentTeam.nodes.map((node) => {
                  if (view === 'defense' && node.def_avg_x === null) return null;
                  const pos = getDisplayCoords(node);
                  const { sx, sy } = pitchToSvgPoint(pos.x, pos.y, 'horizontal');
                  const isSel = selectedId === node.player_id;
                  const labelY = sy + 4.3 > 78.5 ? sy - 3.2 : sy + 4.3;
                  return (
                    <text
                      key={`lbl-${node.player_id}`}
                      x={sx}
                      y={labelY}
                      text-anchor="middle"
                      fill={isSel ? '#EEF2EE' : node.low_sample_def && view !== 'possession' ? '#6D7A71' : '#C5CFC7'}
                      font-family="Golos Text, sans-serif"
                      font-size={isSel ? '2.4' : '2.1'}
                      font-weight={isSel ? '700' : '500'}
                      paint-order="stroke"
                      stroke="#0D120F"
                      stroke-width="2.8"
                      stroke-linejoin="round"
                      vector-effect="non-scaling-stroke"
                    >
                      {shortPlayer(node.name)}
                    </text>
                  );
                })}
              </g>
            }
          >
            {showLanes && (
              <g pointer-events="none">
                {FIVE_LANES_ZONES.map((lane) => (
                  <rect
                    key={lane.id}
                    x={lane.x}
                    y={lane.y}
                    width={lane.w}
                    height={lane.h}
                    fill={lane.tone === 'teal' ? 'rgba(63, 181, 168, 0.045)' : 'none'}
                    stroke="#232E27"
                    stroke-width="0.7"
                    stroke-dasharray="4 4"
                    vector-effect="non-scaling-stroke"
                  />
                ))}
              </g>
            )}

            {showHull && (view === 'possession' || view === 'vectors') && posHullPts && (
              <polygon
                points={posHullPts}
                fill={accentFill}
                stroke={accent}
                stroke-width="0.95"
                vector-effect="non-scaling-stroke"
                pointer-events="none"
              />
            )}

            {showHull && (view === 'defense' || view === 'vectors') && defHullPts && (
              <polygon
                points={defHullPts}
                fill={view === 'defense' ? 'rgba(232, 76, 61, 0.1)' : 'rgba(232, 76, 61, 0.05)'}
                stroke="#E84C3D"
                stroke-width="0.95"
                stroke-dasharray="4 3"
                vector-effect="non-scaling-stroke"
                pointer-events="none"
              />
            )}

            {/* Aristas de pase en modo posesión */}
            {view === 'possession' && (
              <g>
                {currentTeam.edges.map((edge) => {
                  const a = nodeMap.get(edge.from);
                  const b = nodeMap.get(edge.to);
                  if (!a || !b) return null;
                  const ratio = edge.count / maxEdge;
                  const isConn =
                    selectedId === null || edge.from === selectedId || edge.to === selectedId;
                  return (
                    <line
                      key={`${edge.from}-${edge.to}`}
                      x1={a.avg_x}
                      y1={a.avg_y}
                      x2={b.avg_x}
                      y2={b.avg_y}
                      stroke={isConn ? accent : '#545454'}
                      stroke-width={(0.85 + ratio * 2.4).toFixed(2)}
                      stroke-opacity={isConn ? 0.34 + ratio * 0.54 : 0.14}
                      vector-effect="non-scaling-stroke"
                    />
                  );
                })}
              </g>
            )}

            {/* Vectores de desplazamiento entre posición en posesión (verde) y posición defensiva (rojo) */}
            {(view === 'vectors' || view === 'defense') && (
              <g pointer-events="none">
                {currentTeam.nodes.map((node) => {
                  if (node.def_avg_x === null || node.def_avg_y === null) return null;
                  const isSel = selectedId === node.player_id;
                  return (
                    <g key={`vec-${node.player_id}`} opacity={node.low_sample_def ? 0.35 : 1}>
                      <line
                        x1={node.avg_x}
                        y1={node.avg_y}
                        x2={node.def_avg_x}
                        y2={node.def_avg_y}
                        stroke={isSel ? '#EEF2EE' : '#98A59B'}
                        stroke-width={isSel ? '1.3' : '0.85'}
                        stroke-dasharray={view === 'defense' ? '3 3' : undefined}
                        opacity={isSel ? 0.95 : 0.55}
                        vector-effect="non-scaling-stroke"
                      />
                      {view === 'vectors' && (
                        <polygon
                          points={`${node.def_avg_x},${node.def_avg_y - 1.35} ${node.def_avg_x + 1.35},${node.def_avg_y} ${node.def_avg_x},${node.def_avg_y + 1.35} ${node.def_avg_x - 1.35},${node.def_avg_y}`}
                          fill="#121814"
                          stroke="#E84C3D"
                          stroke-width={isSel ? '1.25' : '0.95'}
                          vector-effect="non-scaling-stroke"
                        />
                      )}
                      {view === 'defense' && (
                        <circle
                          cx={node.avg_x}
                          cy={node.avg_y}
                          r={0.65}
                          fill="none"
                          stroke={accent}
                          stroke-width="0.85"
                          opacity="0.6"
                          vector-effect="non-scaling-stroke"
                        />
                      )}
                    </g>
                  );
                })}
              </g>
            )}

            {/* Nodos interactivos */}
            <g>
              {currentTeam.nodes.map((node) => {
                if (view === 'defense' && node.def_avg_x === null) return null;
                const pos = getDisplayCoords(node);
                const isSel = selectedId === node.player_id;
                const countVal = view === 'defense' ? node.def_actions : node.passes_completed;
                const r = view === 'vectors' ? 2.15 : 1.65 + Math.sqrt(Math.max(countVal, 1)) * 0.34;
                const nodeStroke = view === 'defense' ? '#E84C3D' : accent;
                const isLow = view !== 'possession' && node.low_sample_def;

                return (
                  <g
                    key={node.player_id}
                    style={{ cursor: 'pointer' }}
                    tabIndex={0}
                    role="button"
                    aria-label={`${node.name}, ${positionLabelEs(node.position)}`}
                    onMouseEnter={() => {
                      setSelectedId(node.player_id);
                      setHoveredId(node.player_id);
                    }}
                    onMouseLeave={() => setHoveredId(null)}
                    onFocus={() => {
                      setSelectedId(node.player_id);
                      setHoveredId(node.player_id);
                    }}
                    onBlur={() => setHoveredId(null)}
                    onClick={() => setSelectedId(node.player_id)}
                  >
                    {isSel && (
                      <circle
                        cx={pos.x}
                        cy={pos.y}
                        r={r + 1.1}
                        fill="none"
                        stroke="rgba(238, 242, 238, 0.85)"
                        stroke-width="0.9"
                        vector-effect="non-scaling-stroke"
                      />
                    )}
                    <circle
                      cx={pos.x}
                      cy={pos.y}
                      r={r}
                      fill="#121814"
                      fill-opacity={isLow ? 0.5 : 0.96}
                      stroke={nodeStroke}
                      stroke-width={isSel ? '1.25' : '0.95'}
                      stroke-dasharray={isLow ? '2 2' : undefined}
                      vector-effect="non-scaling-stroke"
                    />
                    <text
                      x={pos.x}
                      y={pos.y}
                      text-anchor="middle"
                      dominant-baseline="central"
                      fill={isLow ? '#98A59B' : '#EEF2EE'}
                      font-family="Golos Text, sans-serif"
                      font-size="1.8"
                      font-weight="700"
                      pointer-events="none"
                    >
                      {view === 'vectors'
                        ? node.jersey ?? ''
                        : countVal}
                    </text>
                  </g>
                );
              })}
            </g>
          </Pitch120x80>
        </div>

        <aside class="xt-zone-panel__aside" aria-live="polite">
          {selectedNode && (
            <div class="xt-zone-info">
              <div class="xt-zone-info__k">Mutación individual por fase</div>
              <div class="xt-zone-info__title">{shortPlayer(selectedNode.name)}</div>
              <div class={`xt-zone-info__coords${!isPrimary ? ' xt-zone-info__coords--red' : ''}`}>
                {positionLabelEs(selectedNode.position)} · {classifyLane(selectedNode.avg_y)}
              </div>

              <div class="xt-node-facts tabular">
                <div class="xt-tooltip__row">
                  <span class="xt-tooltip__label">Con balón (pases)</span>
                  <span class="xt-tooltip__val">
                    ({selectedNode.avg_x.toFixed(1)}, {selectedNode.avg_y.toFixed(1)}) · n={selectedNode.passes_completed}
                  </span>
                </div>
                <div class="xt-tooltip__row">
                  <span class="xt-tooltip__label">Sin balón (defensa)</span>
                  <span class="xt-tooltip__val">
                    {selectedNode.def_avg_x !== null && selectedNode.def_avg_y !== null
                      ? `(${selectedNode.def_avg_x.toFixed(1)}, ${selectedNode.def_avg_y.toFixed(1)}) · n=${selectedNode.def_actions}`
                      : `Sin acciones (n=${selectedNode.def_actions})`}
                  </span>
                </div>
                <div class="xt-tooltip__row">
                  <span class="xt-tooltip__label">Δx (x_pase − x_def)</span>
                  <span class="xt-tooltip__val">
                    {selectedNode.delta_x_phase !== null
                      ? `${selectedNode.delta_x_phase >= 0 ? '+' : ''}${selectedNode.delta_x_phase.toFixed(1)} yd`
                      : '—'}
                  </span>
                </div>
                <div class="xt-tooltip__row">
                  <span class="xt-tooltip__label">Δy (y_pase − y_def)</span>
                  <span class="xt-tooltip__val">
                    {selectedNode.delta_y_phase !== null
                      ? `${selectedNode.delta_y_phase >= 0 ? '+' : ''}${selectedNode.delta_y_phase.toFixed(1)} yd`
                      : '—'}
                  </span>
                </div>
              </div>

              {selectedNode.low_sample_def && (
                <p class="xt-alert-note">
                  Muestra defensiva baja (n_def = {selectedNode.def_actions} &lt; 5): el centroide sin balón
                  presenta varianza alta y se atenúa visualmente.
                </p>
              )}
            </div>
          )}

          <div class="xt-partner-list tabular">
            <div class="xt-zone-info__k">Mayores desplazamientos entre fases</div>
            {topMovers.map((m) => (
              <button
                key={m.player_id}
                type="button"
                class={`xt-list-pick${selectedId === m.player_id ? ' is-active' : ''}`}
                onClick={() => setSelectedId(m.player_id)}
              >
                <span>{shortPlayer(m.name)}</span>
                <span>
                  {m.avg_x.toFixed(0)} → {m.def_avg_x?.toFixed(0)} ({(m.delta_x_phase ?? 0) >= 0 ? '+' : ''}
                  {m.delta_x_phase?.toFixed(1)} yd)
                </span>
              </button>
            ))}
          </div>

          <div class="xt-zone-legend">
            <span class="xt-zone-legend__row">
              <span class="xt-swatch xt-swatch--green" />
              Círculo / polígono sólido: con balón (pases)
            </span>
            <span class="xt-zone-legend__row">
              <span class="xt-swatch xt-swatch--red" />
              Rombo / polígono punteado: sin balón (defensa)
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
}
