import { useEffect, useMemo, useState } from 'preact/hooks';
import { FormationGlyph } from '../icons/TacticalIcons';
import { ChartTooltip } from './ChartTooltip';
import { Pitch120x80 } from './Pitch120x80';
import { SegmentedControl } from './SegmentedControl';
import { EntityMark } from './EntityMark';
import { teamNameToEntity, type EntityId } from '../../data/entities';
import { FIVE_LANES_ZONES, pitchToSvgPoint } from './pitchMath';
import { classifyLane, positionLabelEs, shortPlayer, teamLabelEs } from './formationHelpers';

import { withBase } from '../../lib/paths';

export interface PassNode {
  player_id: number;
  name: string;
  jersey?: number | null;
  position: string;
  avg_x: number;
  avg_y: number;
  median_x?: number;
  median_y?: number;
  std_x?: number;
  std_y?: number;
  centroid_alert?: boolean;
  passes_completed: number;
  progressive_passes: number;
  xt_added?: number;
  def_actions?: number;
  def_avg_x?: number | null;
  def_avg_y?: number | null;
  low_sample_def?: boolean;
  degree?: number;
  weighted_degree?: number;
  betweenness?: number;
  closeness?: number;
  clustering?: number;
}

export interface PassEdge {
  from: number;
  to: number;
  count: number;
  progressive_count?: number;
  xt_gain?: number;
}

export interface HullData {
  area_yd2: number;
  polygon: Array<{ x: number; y: number }>;
}

export interface TeamPassNetwork {
  formation_sheet: string;
  window_minutes: string;
  cutoff_reason?: string;
  score_in_window?: string;
  open_play_passes?: number;
  defensive_actions_count?: number;
  avg_possession_height_x?: number;
  avg_defensive_height_x?: number;
  vertical_compactness_x?: number;
  horizontal_spread_y?: number;
  vertical_compactness_def_x?: number;
  horizontal_spread_def_y?: number;
  convex_hull_possession?: HullData;
  convex_hull_defense?: HullData;
  nodes: PassNode[];
  edges: PassEdge[];
}

export interface PassNetworkDataset {
  default_team?: string;
  case?: {
    id: string;
    label: string;
    default_team: string;
  };
  source: {
    provider: string;
    dataset_url: string;
    competition: string;
    season?: string;
    match_id: number;
    match_date?: string;
    home_team?: string;
    away_team?: string;
    final_score?: string;
    pitch_standard: string;
  };
  teams: Record<string, TeamPassNetwork>;
}

export interface PassNetworkCase {
  id: string;
  label: string;
  dataUrl: string;
  defaultTeam?: string;
  entity?: EntityId;
  defaultDispersion?: boolean;
}

export interface PassNetworkProps {
  dataUrl?: string;
  defaultTeam?: string;
  cases?: PassNetworkCase[];
}

type LensMode = 'volume' | 'xt' | 'dispersion' | 'defense';

export function PassNetwork({
  dataUrl = withBase('/data/arg-fra-2022/pass_network.json'),
  defaultTeam,
  cases,
}: PassNetworkProps) {
  const hasCases = Array.isArray(cases) && cases.length > 0;
  const [activeCaseId, setActiveCaseId] = useState<string>(hasCases ? cases[0].id : 'single');
  const [cache, setCache] = useState<Record<string, PassNetworkDataset>>({});
  const [error, setError] = useState<string | null>(null);

  const activeCase = hasCases ? (cases.find((c) => c.id === activeCaseId) ?? cases[0]) : null;
  const currentUrl = activeCase ? activeCase.dataUrl : dataUrl;
  const data = cache[currentUrl] ?? null;

  const [team, setTeam] = useState<string>(activeCase?.defaultTeam ?? defaultTeam ?? '');
  const [lens, setLens] = useState<LensMode>(activeCase?.defaultDispersion ? 'dispersion' : 'volume');
  const [showHull, setShowHull] = useState<boolean>(true);
  const [showLanes, setShowLanes] = useState<boolean>(true);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<number | null>(null);
  const [hoveredEdge, setHoveredEdge] = useState<PassEdge | null>(null);

  const phase: 'possession' | 'defense' = lens === 'defense' ? 'defense' : 'possession';
  const edgeMetric: 'volume' | 'xt' = lens === 'xt' ? 'xt' : 'volume';
  const showDispersion = lens === 'dispersion';

  useEffect(() => {
    if (cache[currentUrl]) {
      setError(null);
      return;
    }
    let cancelled = false;
    setError(null);
    fetch(currentUrl)
      .then((res) => {
        if (!res.ok) throw new Error(`Error al cargar ${currentUrl} (${res.status})`);
        return res.json();
      })
      .then((json: PassNetworkDataset) => {
        if (!cancelled) {
          setCache((prev) => ({ ...prev, [currentUrl]: json }));
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Error cargando red de pases.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [currentUrl]);

  const teamKeys = useMemo(() => (data ? Object.keys(data.teams) : []), [data]);

  useEffect(() => {
    if (!data || teamKeys.length === 0) return;
    const preferred =
      activeCase?.defaultTeam ?? data.default_team ?? data.case?.default_team ?? defaultTeam;
    if (preferred && data.teams[preferred]) {
      setTeam(preferred);
    } else if (!data.teams[team]) {
      setTeam(teamKeys[0]);
    }
    setLens(activeCase?.defaultDispersion ? 'dispersion' : 'volume');
    setSelectedId(null);
  }, [currentUrl, data]);

  const activeTeamKey = data && data.teams[team] ? team : (teamKeys[0] ?? '');
  const currentTeam = data && activeTeamKey ? data.teams[activeTeamKey] : null;

  useEffect(() => {
    if (!currentTeam) return;
    const exists = currentTeam.nodes.some((n) => n.player_id === selectedId);
    if (!exists) {
      const outfield = currentTeam.nodes.filter((n) => n.position !== 'Goalkeeper');
      const pool = outfield.length > 0 ? outfield : currentTeam.nodes;
      if (activeCase?.defaultDispersion) {
        const alertNode = [...pool].sort((a, b) => (b.std_y ?? 0) - (a.std_y ?? 0))[0];
        setSelectedId(alertNode?.player_id ?? null);
      } else {
        const best = [...pool].sort(
          (a, b) =>
            (b.betweenness ?? 0) - (a.betweenness ?? 0) || b.passes_completed - a.passes_completed
        )[0];
        setSelectedId(best?.player_id ?? null);
      }
    }
  }, [activeTeamKey, currentTeam, activeCase?.id]);

  const nodeMap = useMemo(() => {
    const map = new Map<number, PassNode>();
    for (const node of currentTeam?.nodes ?? []) {
      map.set(node.player_id, node);
    }
    return map;
  }, [currentTeam]);

  const maxEdgeCount = useMemo(
    () => Math.max(3, ...(currentTeam?.edges.map((e) => e.count) ?? [3])),
    [currentTeam]
  );

  const hasXtEdges = useMemo(
    () => Boolean(currentTeam?.edges.some((e) => e.xt_gain !== undefined)),
    [currentTeam]
  );

  const maxEdgeXt = useMemo(
    () => Math.max(0.01, ...(currentTeam?.edges.map((e) => Math.max(0, e.xt_gain ?? 0)) ?? [0.01])),
    [currentTeam]
  );

  const hasDefenseData = useMemo(
    () => Boolean(currentTeam?.nodes.some((n) => n.def_avg_x !== null && n.def_avg_x !== undefined)),
    [currentTeam]
  );

  const hasMedianData = useMemo(
    () => Boolean(currentTeam?.nodes.some((n) => n.median_x !== undefined)),
    [currentTeam]
  );

  if (error) return <div class="xt-table-empty">{error}</div>;
  if (!data || !currentTeam) {
    return <div class="xt-table-empty">Cargando red de pases (StatsBomb Open Data)…</div>;
  }

  const preferredKey =
    activeCase?.defaultTeam ?? data.default_team ?? data.case?.default_team ?? teamKeys[0];
  const isPrimaryTeam = activeTeamKey === preferredKey;
  const accent = isPrimaryTeam ? '#3B9E62' : '#56A3D9';
  const accentFill = isPrimaryTeam ? 'rgba(59, 158, 98, 0.11)' : 'rgba(86, 163, 217, 0.11)';
  const teamEntity = teamNameToEntity(activeTeamKey);
  const teamDisplay = teamLabelEs(activeTeamKey);

  const selectedNode = selectedId !== null ? (nodeMap.get(selectedId) ?? null) : null;

  const selectedPartners = selectedNode
    ? currentTeam.edges
        .filter((e) => e.from === selectedNode.player_id || e.to === selectedNode.player_id)
        .map((e) => {
          const otherId = e.from === selectedNode.player_id ? e.to : e.from;
          const other = nodeMap.get(otherId);
          return {
            id: otherId,
            name: other ? shortPlayer(other.name) : String(otherId),
            count: e.count,
            xt: e.xt_gain,
            prog: e.progressive_count,
          };
        })
        .sort((a, b) =>
          edgeMetric === 'xt' ? (b.xt ?? 0) - (a.xt ?? 0) : b.count - a.count
        )
        .slice(0, 5)
    : [];

  const activeHull =
    phase === 'defense' ? currentTeam.convex_hull_defense : currentTeam.convex_hull_possession;
  const hullPointsStr = activeHull?.polygon
    ?.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ');

  const avgHeightDisplay =
    phase === 'defense'
      ? currentTeam.avg_defensive_height_x
      : (currentTeam.avg_possession_height_x ??
          (currentTeam.nodes.length > 0
            ? Number(
                (
                  currentTeam.nodes.reduce((sum, n) => sum + n.avg_x, 0) / currentTeam.nodes.length
                ).toFixed(1)
              )
            : 0));

  const vCompDisplay =
    phase === 'defense'
      ? (currentTeam.vertical_compactness_def_x ?? currentTeam.vertical_compactness_x)
      : currentTeam.vertical_compactness_x;

  const hSpreadDisplay =
    phase === 'defense'
      ? (currentTeam.horizontal_spread_def_y ?? currentTeam.horizontal_spread_y)
      : currentTeam.horizontal_spread_y;

  const attribution = [
    `${data.source.competition}${data.source.season ? ` ${data.source.season}` : ''}`,
    data.source.match_date,
    `match_id ${data.source.match_id}`,
  ]
    .filter(Boolean)
    .join(' · ');

  const getNodeCoords = (node: PassNode) => {
    if (
      phase === 'defense' &&
      node.def_avg_x !== null &&
      node.def_avg_x !== undefined &&
      node.def_avg_y !== null &&
      node.def_avg_y !== undefined
    ) {
      return { x: node.def_avg_x, y: node.def_avg_y };
    }
    return { x: node.avg_x, y: node.avg_y };
  };

  const lensOptions: Array<{ value: LensMode; label: string; tone?: 'green' | 'red' }> = [
    { value: 'volume', label: 'Volumen' },
    ...(hasXtEdges ? [{ value: 'xt' as LensMode, label: 'Progresión ΔxT' }] : []),
    ...(hasMedianData ? [{ value: 'dispersion' as LensMode, label: 'Dispersión σ', tone: 'red' as const }] : []),
    ...(hasDefenseData ? [{ value: 'defense' as LensMode, label: 'Sin balón', tone: 'red' as const }] : []),
  ];

  return (
    <div class="xt-viz">
      {/* Una sola barra superior limpia: selector de caso/equipo + 1 único lente */}
      <div class="xt-toolbar">
        <div class="xt-toolbar__row xt-toolbar__row--lined">
          <div class="xt-toolbar__slot">
            {hasCases && (
              <label class="xt-inline-select" style="padding-bottom: 0.45rem;">
                <span class="sr-only">Seleccionar partido real</span>
                <select
                  class="xt-select"
                  value={activeCaseId}
                  onChange={(e) => setActiveCaseId((e.target as HTMLSelectElement).value)}
                >
                  {cases.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <SegmentedControl<string>
              variant="tabs"
              mode="single"
              label="Seleccionar equipo del partido"
              options={teamKeys.map((k) => ({
                value: k,
                label: `${teamLabelEs(k)} (${data.teams[k].formation_sheet})`,
                tone: k === preferredKey ? 'green' : 'red',
                entity: teamNameToEntity(k),
              }))}
              value={activeTeamKey}
              onChange={setTeam}
            />
          </div>

          {lensOptions.length > 1 && (
            <div class="xt-toolbar__slot xt-toolbar__slot--end">
              <SegmentedControl<LensMode>
                variant="segmented"
                mode="single"
                label="Lente de análisis de la red"
                options={lensOptions}
                value={lens}
                onChange={setLens}
              />
            </div>
          )}
        </div>
      </div>

      <div class="xt-kpi-grid">
        <div class="xt-kpi-cell">
          <span class="xt-kpi-cell__k">Planilla · Ventana limpia</span>
          <span class="xt-kpi-cell__v xt-inline-tag tabular">
            <FormationGlyph code={currentTeam.formation_sheet} />
            <span>
              {currentTeam.formation_sheet} · {currentTeam.window_minutes}&apos;
              {currentTeam.score_in_window ? ` (${currentTeam.score_in_window})` : ''}
            </span>
          </span>
        </div>
        <div class="xt-kpi-cell">
          <span class="xt-kpi-cell__k">
            {phase === 'defense' ? 'Altura defensiva' : 'Altura media · Aristas ≥ 3'}
          </span>
          <span class="xt-kpi-cell__v tabular">
            x = {avgHeightDisplay?.toFixed(1) ?? '—'}
            {phase === 'possession' ? ` · ${currentTeam.edges.length} aristas` : ''}
          </span>
        </div>
        <div class="xt-kpi-cell">
          <span class="xt-kpi-cell__k">Compacidad Δx · Amplitud Δy</span>
          <span class="xt-kpi-cell__v tabular">
            {vCompDisplay !== undefined && hSpreadDisplay !== undefined
              ? `${vCompDisplay.toFixed(1)} × ${hSpreadDisplay.toFixed(1)} yd`
              : '—'}
          </span>
        </div>
        <div class="xt-kpi-cell">
          <span class="xt-kpi-cell__k">Convex Hull (10 jug. campo)</span>
          <span class="xt-kpi-cell__v tabular">
            {activeHull ? `${Math.round(activeHull.area_yd2)} yd²` : '—'}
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
                {teamEntity && <EntityMark id={teamEntity} />}
                <span>
                  {teamDisplay} ({currentTeam.formation_sheet}) ·{' '}
                  {phase === 'defense'
                    ? 'Acciones defensivas'
                    : showDispersion
                      ? 'Dispersión σ y Mediana'
                      : edgeMetric === 'xt'
                        ? 'Red ponderada por ΔxT'
                        : 'Red de pases (juego abierto)'}
                </span>
              </>
            }
            headerRight={
              <div class="xt-pitch-layers">
                {activeHull && (
                  <>
                    <button
                      type="button"
                      class={`xt-layer-link${showHull ? ' is-active' : ''}`}
                      aria-pressed={showHull}
                      onClick={() => setShowHull((prev) => !prev)}
                    >
                      Convex Hull
                    </button>
                    <span class="xt-layer-sep" aria-hidden="true">·</span>
                  </>
                )}
                <button
                  type="button"
                  class={`xt-layer-link${showLanes ? ' is-active' : ''}`}
                  aria-pressed={showLanes}
                  onClick={() => setShowLanes((prev) => !prev)}
                >
                  5 carriles
                </button>
              </div>
            }
            ariaLabel={`${teamDisplay}: ${phase === 'defense' ? 'forma sin balón' : 'red de pases en juego abierto'}`}
            attribution={attribution}
            tooltip={(() => {
              if (hoveredNodeId !== null) {
                const n = nodeMap.get(hoveredNodeId);
                if (n) {
                  const pos = getNodeCoords(n);
                  return (
                    <ChartTooltip
                      visible
                      xPct={((pos.x + 2) / 124) * 100}
                      yPct={((pos.y + 2) / 84) * 100}
                      title={shortPlayer(n.name)}
                      badge={positionLabelEs(n.position)}
                      rows={[
                        { label: 'Posición', value: `(${pos.x.toFixed(1)}, ${pos.y.toFixed(1)}) · ${classifyLane(pos.y)}` },
                        phase === 'defense'
                          ? { label: 'Acciones defensivas', value: String(n.def_actions ?? 0) }
                          : { label: 'Pases / Prog.', value: `${n.passes_completed} / ${n.progressive_passes}` },
                        ...(phase === 'possession' && n.xt_added !== undefined
                          ? [{ label: 'ΔxT aportado', value: `${n.xt_added >= 0 ? '+' : ''}${n.xt_added.toFixed(3)}` }]
                          : []),
                        ...(showDispersion && n.std_x !== undefined && n.std_y !== undefined
                          ? [{ label: 'Dispersión (σx, σy)', value: `±${n.std_x.toFixed(1)}, ±${n.std_y.toFixed(1)} yd` }]
                          : []),
                      ]}
                    />
                  );
                }
              }
              if (hoveredEdge) {
                const a = nodeMap.get(hoveredEdge.from);
                const b = nodeMap.get(hoveredEdge.to);
                if (a && b) {
                  const mx = (a.avg_x + b.avg_x) / 2;
                  const my = (a.avg_y + b.avg_y) / 2;
                  return (
                    <ChartTooltip
                      visible
                      xPct={((mx + 2) / 124) * 100}
                      yPct={((my + 2) / 84) * 100}
                      title={`${shortPlayer(a.name)} ↔ ${shortPlayer(b.name)}`}
                      badge="Conexión"
                      rows={[
                        { label: 'Pases mutuos', value: String(hoveredEdge.count) },
                        ...(hoveredEdge.progressive_count !== undefined
                          ? [{ label: 'Progresivos', value: String(hoveredEdge.progressive_count) }]
                          : []),
                        ...(hoveredEdge.xt_gain !== undefined
                          ? [{ label: 'ΔxT conexión', value: `${hoveredEdge.xt_gain >= 0 ? '+' : ''}${hoveredEdge.xt_gain.toFixed(3)}` }]
                          : []),
                      ]}
                    />
                  );
                }
              }
              return null;
            })()}
            overlay={
              <g pointer-events="none">
                {currentTeam.nodes.map((node) => {
                  if (
                    phase === 'defense' &&
                    (node.def_avg_x === null || node.def_avg_x === undefined)
                  ) {
                    return null;
                  }
                  const pos = getNodeCoords(node);
                  const { sx, sy } = pitchToSvgPoint(pos.x, pos.y, 'horizontal');
                  const metricCount =
                    phase === 'defense' ? (node.def_actions ?? 0) : node.passes_completed;
                  const r = 1.65 + Math.sqrt(Math.max(metricCount, 1)) * 0.34;
                  const isSelected = selectedId === node.player_id;
                  const labelY = sy + r + 2.55 > 78.5 ? sy - r - 1.55 : sy + r + 2.55;

                  return (
                    <text
                      key={`lbl-${node.player_id}`}
                      x={sx}
                      y={labelY}
                      text-anchor="middle"
                      fill={
                        isSelected
                          ? '#EEF2EE'
                          : showDispersion && node.centroid_alert
                            ? '#E84C3D'
                            : '#C5CFC7'
                      }
                      font-family="Golos Text, sans-serif"
                      font-size={isSelected ? '2.45' : '2.15'}
                      font-weight={isSelected || (showDispersion && node.centroid_alert) ? '700' : '500'}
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

            {showHull && hullPointsStr && (
              <polygon
                points={hullPointsStr}
                fill={accentFill}
                stroke={accent}
                stroke-width="0.95"
                stroke-dasharray={phase === 'defense' ? '4 3' : undefined}
                vector-effect="non-scaling-stroke"
                pointer-events="none"
              />
            )}

            {/* Capa Con balón: aristas por volumen o por ΔxT */}
            {phase === 'possession' && (
              <g>
                {currentTeam.edges.map((edge) => {
                  const a = nodeMap.get(edge.from);
                  const b = nodeMap.get(edge.to);
                  if (!a || !b) return null;
                  const isConnected =
                    selectedId === null || edge.from === selectedId || edge.to === selectedId;
                  const ratio =
                    edgeMetric === 'xt'
                      ? Math.max(0, edge.xt_gain ?? 0) / maxEdgeXt
                      : edge.count / maxEdgeCount;
                  const strokeW = 0.8 + ratio * 2.8;
                  const edgeColor =
                    edgeMetric === 'xt'
                      ? ratio >= 0.45
                        ? '#DDA448'
                        : 'rgba(221, 164, 72, 0.72)'
                      : isConnected
                        ? accent
                        : '#545454';

                  const isEdgeHover =
                    hoveredEdge !== null &&
                    hoveredEdge.from === edge.from &&
                    hoveredEdge.to === edge.to;

                  return (
                    <g
                      key={`${edge.from}-${edge.to}`}
                      style={{ cursor: 'pointer' }}
                      onMouseEnter={() => {
                        setHoveredNodeId(null);
                        setHoveredEdge(edge);
                      }}
                      onMouseLeave={() => setHoveredEdge(null)}
                    >
                      <line
                        x1={a.avg_x}
                        y1={a.avg_y}
                        x2={b.avg_x}
                        y2={b.avg_y}
                        stroke="transparent"
                        stroke-width="10"
                        vector-effect="non-scaling-stroke"
                      />
                      <line
                        x1={a.avg_x}
                        y1={a.avg_y}
                        x2={b.avg_x}
                        y2={b.avg_y}
                        stroke={isEdgeHover ? '#EEF2EE' : isConnected ? edgeColor : '#545454'}
                        stroke-width={(isEdgeHover ? strokeW + 1 : strokeW).toFixed(2)}
                        stroke-opacity={
                          isEdgeHover
                            ? 0.96
                            : isConnected
                              ? edgeMetric === 'xt'
                                ? 0.14 + ratio * 0.78
                                : 0.3 + ratio * 0.58
                              : 0.1
                        }
                        vector-effect="non-scaling-stroke"
                      />
                    </g>
                  );
                })}
              </g>
            )}

            {/* Capa Sin balón: vectores fantasma */}
            {phase === 'defense' && (
              <g pointer-events="none">
                {currentTeam.nodes.map((node) => {
                  if (node.def_avg_x == null || node.def_avg_y == null) return null;
                  const isSelected = selectedId === node.player_id;
                  return (
                    <g key={`shift-${node.player_id}`}>
                      <line
                        x1={node.avg_x}
                        y1={node.avg_y}
                        x2={node.def_avg_x}
                        y2={node.def_avg_y}
                        stroke={isSelected ? '#EEF2EE' : '#6D7A71'}
                        stroke-width={isSelected ? '1.15' : '0.75'}
                        stroke-dasharray="3 3"
                        opacity={isSelected ? 0.9 : 0.45}
                        vector-effect="non-scaling-stroke"
                      />
                      <circle
                        cx={node.avg_x}
                        cy={node.avg_y}
                        r={isSelected ? 0.85 : 0.55}
                        fill="none"
                        stroke={isSelected ? '#EEF2EE' : '#6D7A71'}
                        stroke-width="0.85"
                        opacity={isSelected ? 0.85 : 0.45}
                        vector-effect="non-scaling-stroke"
                      />
                    </g>
                  );
                })}
              </g>
            )}

            {/* Capa Elipses de dispersión (σx, σy) y Mediana */}
            {phase === 'possession' && showDispersion && (
              <g pointer-events="none">
                {currentTeam.nodes.map((node) => {
                  if (node.median_x === undefined || node.median_y === undefined) return null;
                  const isSelected = selectedId === node.player_id;
                  const isAlert = Boolean(node.centroid_alert || (node.std_y ?? 0) >= 18);
                  const showEllipse = isSelected || isAlert;
                  const mx = node.median_x;
                  const my = node.median_y;
                  return (
                    <g key={`med-${node.player_id}`}>
                      {showEllipse && node.std_x !== undefined && node.std_y !== undefined && (
                        <ellipse
                          cx={node.avg_x}
                          cy={node.avg_y}
                          rx={Math.max(2, node.std_x * 0.5)}
                          ry={Math.max(2, node.std_y * 0.5)}
                          fill={isAlert ? 'rgba(232, 76, 61, 0.12)' : 'rgba(238, 242, 238, 0.05)'}
                          stroke={isAlert ? '#E84C3D' : '#98A59B'}
                          stroke-width={isSelected ? '1.15' : '0.85'}
                          stroke-dasharray="3 2.5"
                          vector-effect="non-scaling-stroke"
                        />
                      )}
                      <line
                        x1={node.avg_x}
                        y1={node.avg_y}
                        x2={mx}
                        y2={my}
                        stroke={isAlert ? '#E84C3D' : isSelected ? '#EEF2EE' : '#98A59B'}
                        stroke-width={isSelected || isAlert ? '1.15' : '0.75'}
                        stroke-dasharray="2.5 2.5"
                        opacity={isSelected || isAlert ? 0.95 : 0.5}
                        vector-effect="non-scaling-stroke"
                      />
                      <polygon
                        points={`${mx},${my - 1.15} ${mx + 1.15},${my} ${mx},${my + 1.15} ${mx - 1.15},${my}`}
                        fill="#0B0F0C"
                        stroke={isAlert ? '#E84C3D' : isSelected ? '#EEF2EE' : '#98A59B'}
                        stroke-width="0.95"
                        vector-effect="non-scaling-stroke"
                      />
                    </g>
                  );
                })}
              </g>
            )}

            {/* Nodos de futbolistas */}
            <g>
              {currentTeam.nodes.map((node) => {
                if (phase === 'defense' && (node.def_avg_x == null || node.def_avg_y == null)) {
                  return null;
                }
                const pos = getNodeCoords(node);
                const metricCount =
                  phase === 'defense' ? (node.def_actions ?? 0) : node.passes_completed;
                const r = 1.65 + Math.sqrt(Math.max(metricCount, 1)) * 0.34;
                const isSelected = selectedId === node.player_id;
                const isAlert = showDispersion && Boolean(node.centroid_alert || (node.std_y ?? 0) >= 18);
                const isPartner =
                  phase === 'possession' &&
                  selectedId !== null &&
                  currentTeam.edges.some(
                    (e) =>
                      (e.from === selectedId && e.to === node.player_id) ||
                      (e.to === selectedId && e.from === node.player_id)
                  );
                const dimmed =
                  phase === 'possession' && selectedId !== null && !isSelected && !isPartner && !isAlert;

                return (
                  <g
                    key={node.player_id}
                    style={{ cursor: 'pointer' }}
                    tabIndex={0}
                    role="button"
                    aria-label={`${node.name}, ${positionLabelEs(node.position)}, (${pos.x.toFixed(1)}, ${pos.y.toFixed(1)})`}
                    onMouseEnter={() => {
                      setSelectedId(node.player_id);
                      setHoveredEdge(null);
                      setHoveredNodeId(node.player_id);
                    }}
                    onMouseLeave={() => setHoveredNodeId(null)}
                    onFocus={() => {
                      setSelectedId(node.player_id);
                      setHoveredNodeId(node.player_id);
                    }}
                    onBlur={() => setHoveredNodeId(null)}
                    onClick={() => setSelectedId(node.player_id)}
                  >
                    {isSelected && (
                      <circle
                        cx={pos.x}
                        cy={pos.y}
                        r={r + 1.05}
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
                      fill-opacity={dimmed ? 0.55 : 0.96}
                      stroke={isAlert ? '#E84C3D' : accent}
                      stroke-width={isSelected ? '1.25' : '0.95'}
                      stroke-opacity={dimmed ? 0.42 : 1}
                      vector-effect="non-scaling-stroke"
                    />
                    <text
                      x={pos.x}
                      y={pos.y}
                      text-anchor="middle"
                      dominant-baseline="central"
                      fill={dimmed ? '#98A59B' : '#EEF2EE'}
                      font-family="Golos Text, sans-serif"
                      font-size="1.85"
                      font-weight="700"
                      pointer-events="none"
                    >
                      {metricCount}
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
              <div class="xt-zone-info__k">Nodo inspeccionado</div>
              <div class="xt-zone-info__title">{shortPlayer(selectedNode.name)}</div>
              <div class={`xt-zone-info__coords${!isPrimaryTeam ? ' xt-zone-info__coords--red' : ''}`}>
                {positionLabelEs(selectedNode.position)} ·{' '}
                {classifyLane(
                  phase === 'defense' && selectedNode.def_avg_y != null
                    ? selectedNode.def_avg_y
                    : selectedNode.avg_y
                )}
              </div>

              <div class="xt-node-facts tabular">
                <div class="xt-tooltip__row">
                  <span class="xt-tooltip__label">Media (avg_x, avg_y)</span>
                  <span class="xt-tooltip__val">
                    ({selectedNode.avg_x.toFixed(1)}, {selectedNode.avg_y.toFixed(1)})
                  </span>
                </div>
                {selectedNode.median_x !== undefined && selectedNode.median_y !== undefined && (
                  <div class="xt-tooltip__row">
                    <span class="xt-tooltip__label">Mediana (x̃, ỹ)</span>
                    <span class="xt-tooltip__val">
                      ({selectedNode.median_x.toFixed(1)}, {selectedNode.median_y.toFixed(1)})
                    </span>
                  </div>
                )}
                {selectedNode.std_x !== undefined && selectedNode.std_y !== undefined && (
                  <div class="xt-tooltip__row">
                    <span class="xt-tooltip__label">Dispersión (σ_x, σ_y)</span>
                    <span
                      class={`xt-tooltip__val${(selectedNode.std_y ?? 0) >= 18 ? ' xt-text-red' : ''}`}
                    >
                      ±{selectedNode.std_x.toFixed(1)}, ±{selectedNode.std_y.toFixed(1)} yd
                    </span>
                  </div>
                )}
                <div class="xt-tooltip__row">
                  <span class="xt-tooltip__label">Pases · Progresivos</span>
                  <span class="xt-tooltip__val">
                    {selectedNode.passes_completed} · {selectedNode.progressive_passes}
                  </span>
                </div>
                {selectedNode.weighted_degree !== undefined && (
                  <div class="xt-tooltip__row">
                    <span class="xt-tooltip__label">Grado ponderado</span>
                    <span class="xt-tooltip__val">
                      {selectedNode.weighted_degree} ({selectedNode.degree ?? 0} socios)
                    </span>
                  </div>
                )}
                {selectedNode.betweenness !== undefined && (
                  <div class="xt-tooltip__row">
                    <span class="xt-tooltip__label">Betweenness (C_B)</span>
                    <span class="xt-tooltip__val">{selectedNode.betweenness.toFixed(3)}</span>
                  </div>
                )}
                {selectedNode.closeness !== undefined && selectedNode.clustering !== undefined && (
                  <div class="xt-tooltip__row">
                    <span class="xt-tooltip__label">Closeness · Clustering</span>
                    <span class="xt-tooltip__val">
                      {selectedNode.closeness.toFixed(2)} · {selectedNode.clustering.toFixed(2)}
                    </span>
                  </div>
                )}
                {selectedNode.xt_added !== undefined && (
                  <div class="xt-tooltip__row">
                    <span class="xt-tooltip__label">ΔxT aportado</span>
                    <span class="xt-tooltip__val">
                      {selectedNode.xt_added >= 0 ? '+' : ''}
                      {selectedNode.xt_added.toFixed(3)}
                    </span>
                  </div>
                )}
              </div>

              {(selectedNode.centroid_alert || (selectedNode.std_y ?? 0) >= 18) && (
                <p class="xt-alert-note">
                  Alerta de falacia del centroide: σ_y = {selectedNode.std_y?.toFixed(1)} yd (≥ 18 yd).
                  La media ({selectedNode.avg_y.toFixed(1)}) se separa de la mediana (
                  {selectedNode.median_y?.toFixed(1)}) por rotación lateral amplia.
                </p>
              )}
            </div>
          )}

          {phase === 'possession' && selectedPartners.length > 0 && (
            <div class="xt-partner-list tabular">
              <div class="xt-zone-info__k">
                {edgeMetric === 'xt'
                  ? 'Socios por progresión (ΔxT)'
                  : 'Socios principales (aristas ≥ 3)'}
              </div>
              {selectedPartners.map((p) => (
                <div class="xt-tooltip__row" key={p.id}>
                  <span class="xt-tooltip__label">{p.name}</span>
                  <span class="xt-tooltip__val">
                    {p.count} pases
                    {p.xt !== undefined ? ` · ${p.xt >= 0 ? '+' : ''}${p.xt.toFixed(3)} xT` : ''}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div class="xt-zone-legend">
            <span class="xt-zone-legend__row">
              <span class={`xt-swatch ${isPrimaryTeam ? 'xt-swatch--green' : 'xt-swatch--red'}`} />
              {phase === 'defense'
                ? 'Acciones defensivas (Pressure, Duel, Interception)'
                : edgeMetric === 'xt'
                  ? 'Grosor proporcional a ΔxT acumulado'
                  : 'Grosor proporcional al volumen de pases'}
            </span>
            {showDispersion && phase === 'possession' && (
              <span class="xt-zone-legend__row">
                <span class="xt-swatch xt-swatch--red" />
                Elipse roja: σ_y ≥ 18 yd · Rombo: mediana (x̃, ỹ)
              </span>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
