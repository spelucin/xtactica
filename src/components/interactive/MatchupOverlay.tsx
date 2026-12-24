import { useEffect, useMemo, useState } from 'preact/hooks';
import { ChartTooltip } from './ChartTooltip';
import { Pitch120x80 } from './Pitch120x80';
import { SegmentedControl } from './SegmentedControl';
import { EntityMark } from './EntityMark';
import { useJsonData } from './useJsonData';
import { FIVE_LANES_ZONES, pitchToSvgPoint } from './pitchMath';
import { teamNameToEntity } from '../../data/entities';
import { withBase } from '../../lib/paths';

import {
  formatAttribution,
  positionLabelEs,
  shortPlayer,
  teamLabelEs,
  totalFinalThird,
  type Cap2Node,
  type Cap2Source,
  type Cap2TeamNetwork,
} from './formationHelpers';

interface PlayerShiftItem {
  player_id: number;
  name: string;
  pos_pre: string;
  pos_post: string;
  pre_x: number;
  pre_y: number;
  post_x: number;
  post_y: number;
  dx: number;
  dy: number;
  dist: number;
}

interface ShiftWindow {
  label: string;
  score: string;
  focus: Cap2TeamNetwork;
  opponent: Cap2TeamNetwork;
}

interface MatchupDataset {
  source: Cap2Source;
  windows: {
    pre: ShiftWindow;
    post: ShiftWindow;
  };
  player_shifts: PlayerShiftItem[];
}

type WindowKey = 'pre' | 'post';

export interface MatchupOverlayProps {
  dataUrl?: string;
}

const LANE_KEYS: Array<{ key: keyof Cap2TeamNetwork['final_third_by_lane']; label: string }> = [
  { key: 'left_wide', label: 'Banda izq.' },
  { key: 'left_hs', label: 'HS izq.' },
  { key: 'center', label: 'Centro' },
  { key: 'right_hs', label: 'HS der.' },
  { key: 'right_wide', label: 'Banda der.' },
];

export function MatchupOverlay({
  dataUrl = withBase('/data/cap2-formaciones/2-3-copa-america-shift.json'),
}: MatchupOverlayProps) {
  const { data, error } = useJsonData<MatchupDataset>(dataUrl, 'Error cargando emparejamiento.');

  const [winKey, setWinKey] = useState<WindowKey>('pre');
  const [showOpponent, setShowOpponent] = useState<boolean>(true);
  const [showShiftVectors, setShowShiftVectors] = useState<boolean>(true);
  const [showLanes, setShowLanes] = useState<boolean>(true);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [selectedSide, setSelectedSide] = useState<'focus' | 'opponent'>('focus');
  const [hoveredNode, setHoveredNode] = useState<{
    side: 'focus' | 'opponent';
    node: Cap2Node;
    x: number;
    y: number;
  } | null>(null);

  useEffect(() => {
    if (data && data.player_shifts.length > 0) {
      setSelectedId(data.player_shifts[0].player_id);
    }
  }, [data]);

  const currentWin = data ? data.windows[winKey] : null;

  const focusNodeMap = useMemo(() => {
    const m = new Map<number, Cap2Node>();
    for (const n of currentWin?.focus.nodes ?? []) m.set(n.player_id, n);
    return m;
  }, [currentWin]);

  const oppNodeMap = useMemo(() => {
    const m = new Map<number, Cap2Node>();
    for (const n of currentWin?.opponent.nodes ?? []) m.set(n.player_id, n);
    return m;
  }, [currentWin]);

  const shiftMap = useMemo(() => {
    const m = new Map<number, PlayerShiftItem>();
    for (const s of data?.player_shifts ?? []) m.set(s.player_id, s);
    return m;
  }, [data]);

  if (error) return <div class="xt-table-empty">{error}</div>;
  if (!data || !currentWin) {
    return <div class="xt-table-empty">Cargando emparejamiento y Tactical Shift (Copa América 2024)…</div>;
  }

  const focusName = teamLabelEs(data.source.away_team ?? 'Canada');
  const oppName = teamLabelEs(data.source.home_team ?? 'Peru');
  const focusEntity = teamNameToEntity(data.source.away_team ?? 'Canada');
  const oppEntity = teamNameToEntity(data.source.home_team ?? 'Peru');

  const focus = currentWin.focus;
  const opp = currentWin.opponent;
  const focusFT = totalFinalThird(focus.final_third_by_lane);
  const oppFT = totalFinalThird(opp.final_third_by_lane);
  const maxLaneVal = Math.max(
    1,
    ...LANE_KEYS.map((l) => Math.max(focus.final_third_by_lane[l.key], opp.final_third_by_lane[l.key]))
  );

  const selectedNode =
    selectedId !== null
      ? selectedSide === 'focus'
        ? (focusNodeMap.get(selectedId) ?? null)
        : (oppNodeMap.get(selectedId) ?? null)
      : null;

  const selectedShift = selectedSide === 'focus' && selectedId !== null ? shiftMap.get(selectedId) ?? null : null;

  const focusHull = focus.convex_hull_possession.polygon
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ');

  // Opponent coordinates mirrored into the same 120×80 frame: (120 - x, 80 - y)
  const oppHullMirrored = opp.convex_hull_possession.polygon
    .map((p) => `${(120 - p.x).toFixed(1)},${(80 - p.y).toFixed(1)}`)
    .join(' ');

  return (
    <div class="xt-viz">
      <div class="xt-toolbar">
        <div class="xt-toolbar__row xt-toolbar__row--lined">
          <div class="xt-toolbar__slot">
            <SegmentedControl<WindowKey>
              variant="tabs"
              mode="single"
              label="Alternar ventana Pre-Shift y Post-Shift"
              options={[
                {
                  value: 'pre',
                  label: `Pre-Shift · 0–45' (0-0) · ${data.windows.pre.focus.formation_sheet}`,
                  entity: focusEntity,
                },
                {
                  value: 'post',
                  label: `Post-Shift · 45–90' (0-1) · ${data.windows.post.focus.formation_sheet}`,
                  entity: focusEntity,
                },
              ]}
              value={winKey}
              onChange={(val) => {
                setWinKey(val);
                setSelectedSide('focus');
              }}
            />
          </div>

          <div class="xt-toolbar__slot xt-toolbar__slot--end">
            <button
              type="button"
              class={`xt-btn xt-btn--toggle${showOpponent ? ' is-active' : ''}`}
              aria-pressed={showOpponent}
              onClick={() => setShowOpponent((v) => !v)}
            >
              {oppEntity && <EntityMark id={oppEntity} />}
              <span>{oppName} invertido</span>
            </button>
          </div>
        </div>
      </div>

      <div class="xt-kpi-grid">
        <div class="xt-kpi-cell">
          <span class="xt-kpi-cell__k">Ventana · Marcador (Game State)</span>
          <span class="xt-kpi-cell__v tabular">
            {focus.window_minutes}&apos; · {currentWin.score}
          </span>
        </div>
        <div class="xt-kpi-cell">
          <span class="xt-kpi-cell__k">Asimetría laterales (x_LD − x_LI)</span>
          <span class="xt-kpi-cell__v tabular">
            {focus.fullback_asymmetry_x !== null
              ? `${focus.fullback_asymmetry_x >= 0 ? '+' : ''}${focus.fullback_asymmetry_x.toFixed(1)} yd`
              : '—'}
          </span>
        </div>
        <div class="xt-kpi-cell">
          <span class="xt-kpi-cell__k">Desplazamiento centroide (y − 40)</span>
          <span class="xt-kpi-cell__v tabular">
            {focus.centroid_offset_y >= 0 ? '+' : ''}
            {focus.centroid_offset_y.toFixed(1)} yd
          </span>
        </div>
        <div class="xt-kpi-cell">
          <span class="xt-kpi-cell__k">Tercio final ({focusName} vs. {oppName})</span>
          <span class="xt-kpi-cell__v tabular">
            {focusFT} vs. {oppFT} pases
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
                {focusEntity && <EntityMark id={focusEntity} />}
                <span>
                  {focusName} ({focus.formation_sheet})
                </span>
                {showOpponent && (
                  <>
                    <span class="text-muted">vs.</span>
                    {oppEntity && <EntityMark id={oppEntity} />}
                    <span>
                      {oppName} ({opp.formation_sheet})
                    </span>
                  </>
                )}
              </>
            }
            headerRight={
              <div class="xt-pitch-layers">
                <button
                  type="button"
                  class={`xt-layer-link${showShiftVectors ? ' is-active' : ''}`}
                  aria-pressed={showShiftVectors}
                  onClick={() => setShowShiftVectors((v) => !v)}
                >
                  Vectores Shift 45&apos;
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
            ariaLabel={`Superposición de ${focusName} (${focus.formation_sheet}) frente a ${oppName} (${opp.formation_sheet}) en ventana ${focus.window_minutes}`}
            attribution={formatAttribution(data.source)}
            tooltip={(() => {
              if (!hoveredNode) return null;
              const { side, node, x, y } = hoveredNode;
              const shift =
                side === 'focus'
                  ? data.player_shifts.find((s) => s.player_id === node.player_id)
                  : null;
              return (
                <ChartTooltip
                  visible
                  xPct={((x + 2) / 124) * 100}
                  yPct={((y + 2) / 84) * 100}
                  title={shortPlayer(node.name)}
                  badge={side === 'focus' ? focusName : oppName}
                  rows={[
                    { label: 'Posición', value: positionLabelEs(node.position) },
                    { label: 'Media propia (x, y)', value: `(${node.avg_x.toFixed(1)}, ${node.avg_y.toFixed(1)})` },
                    { label: 'Pases / Prog.', value: `${node.passes_completed} / ${node.progressive_passes}` },
                    ...(shift
                      ? [{ label: 'Shift Δx / Δy', value: `${shift.dx >= 0 ? '+' : ''}${shift.dx.toFixed(1)}, ${shift.dy >= 0 ? '+' : ''}${shift.dy.toFixed(1)} yd` }]
                      : []),
                  ]}
                />
              );
            })()}
            footerLeft={
              showOpponent
                ? `${focusName} ataca → (verde) · ${oppName} invertido ataca ← (rojo)`
                : `${focusName} ataca izquierda → derecha (x: 0 → 120)`
            }
            overlay={
              <g pointer-events="none">
                {focus.nodes.map((node) => {
                  const { sx, sy } = pitchToSvgPoint(node.avg_x, node.avg_y, 'horizontal');
                  const isSel = selectedSide === 'focus' && selectedId === node.player_id;
                  const labelY = sy + 3.9 > 78.5 ? sy - 2.9 : sy + 3.9;
                  return (
                    <text
                      key={`fl-${node.player_id}`}
                      x={sx}
                      y={labelY}
                      text-anchor="middle"
                      fill={isSel ? '#EEF2EE' : '#D6DDD7'}
                      font-family="Golos Text, sans-serif"
                      font-size={isSel ? '2.35' : '2.05'}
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
                {showOpponent &&
                  opp.nodes.map((node) => {
                    const mx = 120 - node.avg_x;
                    const my = 80 - node.avg_y;
                    const { sx, sy } = pitchToSvgPoint(mx, my, 'horizontal');
                    const isSel = selectedSide === 'opponent' && selectedId === node.player_id;
                    const labelY = sy - 2.7 < 2.5 ? sy + 3.7 : sy - 2.7;
                    return (
                      <text
                        key={`ol-${node.player_id}`}
                        x={sx}
                        y={labelY}
                        text-anchor="middle"
                        fill={isSel ? '#EEF2EE' : '#E89B93'}
                        font-family="Golos Text, sans-serif"
                        font-size={isSel ? '2.25' : '1.9'}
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
                    fill={lane.tone === 'teal' ? 'rgba(63, 181, 168, 0.04)' : 'none'}
                    stroke="#232E27"
                    stroke-width="0.7"
                    stroke-dasharray="4 4"
                    vector-effect="non-scaling-stroke"
                  />
                ))}
              </g>
            )}

            {/* Hulls superpuestos */}
            {focusHull && (
              <polygon
                points={focusHull}
                fill="rgba(59, 158, 98, 0.09)"
                stroke="#3B9E62"
                stroke-width="0.95"
                vector-effect="non-scaling-stroke"
                pointer-events="none"
              />
            )}
            {showOpponent && oppHullMirrored && (
              <polygon
                points={oppHullMirrored}
                fill="rgba(232, 76, 61, 0.07)"
                stroke="#E84C3D"
                stroke-width="0.9"
                stroke-dasharray="4 3"
                vector-effect="non-scaling-stroke"
                pointer-events="none"
              />
            )}

            {/* Aristas de pase del equipo foco */}
            <g pointer-events="none">
              {focus.edges.map((e) => {
                const a = focusNodeMap.get(e.from);
                const b = focusNodeMap.get(e.to);
                if (!a || !b) return null;
                return (
                  <line
                    key={`fe-${e.from}-${e.to}`}
                    x1={a.avg_x}
                    y1={a.avg_y}
                    x2={b.avg_x}
                    y2={b.avg_y}
                    stroke="#3B9E62"
                    stroke-width={(0.8 + Math.min(1, e.count / 12) * 1.8).toFixed(2)}
                    stroke-opacity="0.34"
                    vector-effect="non-scaling-stroke"
                  />
                );
              })}
            </g>

            {/* Vectores de cambio del Tactical Shift (Pre -> Post) */}
            {showShiftVectors && (
              <g pointer-events="none">
                {data.player_shifts.slice(0, 6).map((sh) => {
                  const isSel = selectedSide === 'focus' && selectedId === sh.player_id;
                  return (
                    <g key={`sh-${sh.player_id}`}>
                      <line
                        x1={sh.pre_x}
                        y1={sh.pre_y}
                        x2={sh.post_x}
                        y2={sh.post_y}
                        stroke={isSel ? '#EEF2EE' : '#98A59B'}
                        stroke-width={isSel ? '1.3' : '0.85'}
                        stroke-dasharray="3 2.5"
                        opacity={isSel ? 0.95 : 0.55}
                        vector-effect="non-scaling-stroke"
                      />
                      <circle
                        cx={winKey === 'pre' ? sh.post_x : sh.pre_x}
                        cy={winKey === 'pre' ? sh.post_y : sh.pre_y}
                        r={0.7}
                        fill="none"
                        stroke={isSel ? '#EEF2EE' : '#98A59B'}
                        stroke-width="0.85"
                        opacity="0.7"
                        vector-effect="non-scaling-stroke"
                      />
                    </g>
                  );
                })}
              </g>
            )}

            {/* Nodos rival invertidos (cuadrados rojos) */}
            {showOpponent && (
              <g>
                {opp.nodes.map((node) => {
                  const mx = 120 - node.avg_x;
                  const my = 80 - node.avg_y;
                  const isSel = selectedSide === 'opponent' && selectedId === node.player_id;
                  const half = 1.65;
                  return (
                    <g
                      key={`op-${node.player_id}`}
                      style={{ cursor: 'pointer' }}
                      tabIndex={0}
                      role="button"
                      aria-label={`${oppName}: ${node.name}, ${positionLabelEs(node.position)}`}
                      onMouseEnter={() => {
                        setSelectedSide('opponent');
                        setSelectedId(node.player_id);
                        setHoveredNode({ side: 'opponent', node, x: mx, y: my });
                      }}
                      onMouseLeave={() => setHoveredNode(null)}
                      onClick={() => {
                        setSelectedSide('opponent');
                        setSelectedId(node.player_id);
                      }}
                      onFocus={() => {
                        setSelectedSide('opponent');
                        setSelectedId(node.player_id);
                        setHoveredNode({ side: 'opponent', node, x: mx, y: my });
                      }}
                      onBlur={() => setHoveredNode(null)}
                    >
                      {isSel && (
                        <rect
                          x={mx - half - 0.9}
                          y={my - half - 0.9}
                          width={(half + 0.9) * 2}
                          height={(half + 0.9) * 2}
                          fill="none"
                          stroke="#EEF2EE"
                          stroke-width="0.9"
                          vector-effect="non-scaling-stroke"
                        />
                      )}
                      <rect
                        x={mx - half}
                        y={my - half}
                        width={half * 2}
                        height={half * 2}
                        fill="#121814"
                        stroke="#E84C3D"
                        stroke-width={isSel ? '1.25' : '0.95'}
                        vector-effect="non-scaling-stroke"
                      />
                      <text
                        x={mx}
                        y={my}
                        text-anchor="middle"
                        dominant-baseline="central"
                        fill="#EEF2EE"
                        font-family="Golos Text, sans-serif"
                        font-size="1.65"
                        font-weight="700"
                        pointer-events="none"
                      >
                        {node.jersey ?? ''}
                      </text>
                    </g>
                  );
                })}
              </g>
            )}

            {/* Nodos equipo foco (círculos verdes) */}
            <g>
              {focus.nodes.map((node) => {
                const isSel = selectedSide === 'focus' && selectedId === node.player_id;
                const r = 2.05;
                return (
                  <g
                    key={`fo-${node.player_id}`}
                    style={{ cursor: 'pointer' }}
                    tabIndex={0}
                    role="button"
                    aria-label={`${focusName}: ${node.name}, ${positionLabelEs(node.position)}`}
                    onMouseEnter={() => {
                      setSelectedSide('focus');
                      setSelectedId(node.player_id);
                      setHoveredNode({ side: 'focus', node, x: node.avg_x, y: node.avg_y });
                    }}
                    onMouseLeave={() => setHoveredNode(null)}
                    onClick={() => {
                      setSelectedSide('focus');
                      setSelectedId(node.player_id);
                    }}
                    onFocus={() => {
                      setSelectedSide('focus');
                      setSelectedId(node.player_id);
                      setHoveredNode({ side: 'focus', node, x: node.avg_x, y: node.avg_y });
                    }}
                    onBlur={() => setHoveredNode(null)}
                  >
                    {isSel && (
                      <circle
                        cx={node.avg_x}
                        cy={node.avg_y}
                        r={r + 1.05}
                        fill="none"
                        stroke="#EEF2EE"
                        stroke-width="0.9"
                        vector-effect="non-scaling-stroke"
                      />
                    )}
                    <circle
                      cx={node.avg_x}
                      cy={node.avg_y}
                      r={r}
                      fill="#121814"
                      stroke="#3B9E62"
                      stroke-width={isSel ? '1.25' : '0.95'}
                      vector-effect="non-scaling-stroke"
                    />
                    <text
                      x={node.avg_x}
                      y={node.avg_y}
                      text-anchor="middle"
                      dominant-baseline="central"
                      fill="#EEF2EE"
                      font-family="Golos Text, sans-serif"
                      font-size="1.75"
                      font-weight="700"
                      pointer-events="none"
                    >
                      {node.jersey ?? ''}
                    </text>
                  </g>
                );
              })}
            </g>
          </Pitch120x80>
        </div>

        <aside class="xt-zone-panel__aside" aria-live="polite">
          {selectedNode ? (
            <div class="xt-zone-info">
              <div class="xt-zone-info__k">
                {selectedSide === 'focus' ? focusName : `${oppName} (coordenadas propias)`}
              </div>
              <div class="xt-zone-info__title">{shortPlayer(selectedNode.name)}</div>
              <div class={`xt-zone-info__coords${selectedSide === 'opponent' ? ' xt-zone-info__coords--red' : ''}`}>
                {positionLabelEs(selectedNode.position)}
              </div>

              <div class="xt-node-facts tabular">
                <div class="xt-tooltip__row">
                  <span class="xt-tooltip__label">Centroide ventana</span>
                  <span class="xt-tooltip__val">
                    ({selectedNode.avg_x.toFixed(1)}, {selectedNode.avg_y.toFixed(1)})
                  </span>
                </div>
                <div class="xt-tooltip__row">
                  <span class="xt-tooltip__label">Pases abiertos</span>
                  <span class="xt-tooltip__val">{selectedNode.passes_completed}</span>
                </div>
                {selectedShift && (
                  <>
                    <div class="xt-tooltip__row">
                      <span class="xt-tooltip__label">Cambio de rol (45&apos;)</span>
                      <span class="xt-tooltip__val">
                        {positionLabelEs(selectedShift.pos_pre)} → {positionLabelEs(selectedShift.pos_post)}
                      </span>
                    </div>
                    <div class="xt-tooltip__row">
                      <span class="xt-tooltip__label">Desplazamiento Shift</span>
                      <span class="xt-tooltip__val">
                        Δx {selectedShift.dx >= 0 ? '+' : ''}
                        {selectedShift.dx.toFixed(1)} · Δy {selectedShift.dy >= 0 ? '+' : ''}
                        {selectedShift.dy.toFixed(1)} yd
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>
          ) : null}

          <div class="xt-partner-list tabular">
            <div class="xt-zone-info__k">Entradas al tercio final por carril ({focus.window_minutes}&apos;)</div>
            {LANE_KEYS.map((lane) => {
              const fVal = focus.final_third_by_lane[lane.key];
              const oVal = opp.final_third_by_lane[lane.key];
              return (
                <div class="xt-lane-mini" key={lane.key}>
                  <span class="xt-lane-mini__name">{lane.label}</span>
                  <div class="xt-lane-mini__bars">
                    <div
                      class="xt-lane-mini__bar xt-lane-mini__bar--green"
                      style={{ width: `${Math.max(4, (fVal / maxLaneVal) * 100)}%` }}
                    />
                    <div
                      class="xt-lane-mini__bar xt-lane-mini__bar--red"
                      style={{ width: `${Math.max(4, (oVal / maxLaneVal) * 100)}%` }}
                    />
                  </div>
                  <span class="xt-lane-mini__nums">
                    {fVal} / {oVal}
                  </span>
                </div>
              );
            })}
          </div>

          <div class="xt-partner-list tabular">
            <div class="xt-zone-info__k">Piezas movidas en el Shift (min 45&apos;)</div>
            {data.player_shifts.slice(0, 3).map((sh) => (
              <button
                key={sh.player_id}
                type="button"
                class={`xt-list-pick${selectedSide === 'focus' && selectedId === sh.player_id ? ' is-active' : ''}`}
                onClick={() => {
                  setSelectedSide('focus');
                  setSelectedId(sh.player_id);
                }}
              >
                <span>{shortPlayer(sh.name)}</span>
                <span>
                  Δx {sh.dx >= 0 ? '+' : ''}
                  {sh.dx.toFixed(1)}, Δy {sh.dy >= 0 ? '+' : ''}
                  {sh.dy.toFixed(1)}
                </span>
              </button>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
