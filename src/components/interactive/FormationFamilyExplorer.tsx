import { useEffect, useMemo, useState } from 'preact/hooks';
import { EChart } from '../charts/EChart';
import { VizFrame } from '../charts/VizFrame';
import type { ECOption } from '../charts/echartsCore';
import { escapeHtml, XT_COLORS, XT_FONT_FAMILY, xtTooltipBase } from '../charts/xtacticaTheme';
import { FormationGlyph } from '../icons/TacticalIcons';
import { ChartTooltip } from './ChartTooltip';
import { Pitch120x80 } from './Pitch120x80';
import { SegmentedControl } from './SegmentedControl';
import { EntityMark } from './EntityMark';
import { useJsonData } from './useJsonData';
import { FIVE_LANES_ZONES, pitchToSvgPoint } from './pitchMath';
import type { EntityId } from '../../data/entities';
import { withBase } from '../../lib/paths';

import {
  classifyLane,
  positionLabelEs,
  shortPlayer,
  type Cap2Node,
  type Cap2Source,
  type Cap2TeamNetwork,
} from './formationHelpers';

interface DistributionRow {
  formation: string;
  count: number;
  pct: number;
  family: 'Back 4' | 'Back 3 / 5';
}

interface ContrastEntry {
  id: string;
  entity: EntityId;
  label: string;
  match_label: string;
  match_id: number;
  match_date: string;
  data: Cap2TeamNetwork;
}

interface TaxonomyDataset {
  source: Cap2Source;
  season_summary: {
    total_matches: number;
    total_team_lineups: number;
    unique_codes: number;
    back4_count: number;
    back4_pct: number;
    back35_count: number;
    back35_pct: number;
    distribution: DistributionRow[];
  };
  contrast: {
    shared_formation: string;
    teams: ContrastEntry[];
  };
}

type ViewTab = 'contrast' | 'distribution';
type FamilyFilter = 'all' | 'Back 4' | 'Back 3 / 5';

export interface FormationFamilyExplorerProps {
  dataUrl?: string;
}

export function FormationFamilyExplorer({
  dataUrl = withBase('/data/cap2-formaciones/2-1-serie-a-taxonomia.json'),
}: FormationFamilyExplorerProps) {
  const { data, error } = useJsonData<TaxonomyDataset>(dataUrl, 'Error cargando taxonomía.');

  const [view, setView] = useState<ViewTab>('contrast');
  const [familyFilter, setFamilyFilter] = useState<FamilyFilter>('all');
  const [activeTeamId, setActiveTeamId] = useState<string>('napoli');
  const [showLanes, setShowLanes] = useState<boolean>(true);
  const [showDefHeight, setShowDefHeight] = useState<boolean>(true);
  const [selectedPlayerId, setSelectedPlayerId] = useState<number | null>(null);
  const [hoveredPlayerId, setHoveredPlayerId] = useState<number | null>(null);

  useEffect(() => {
    if (data && data.contrast.teams.length > 0) {
      setActiveTeamId(data.contrast.teams[0].id);
    }
  }, [data]);

  const activeEntry = useMemo(() => {
    if (!data) return null;
    return data.contrast.teams.find((t) => t.id === activeTeamId) ?? data.contrast.teams[0] ?? null;
  }, [data, activeTeamId]);

  const otherEntry = useMemo(() => {
    if (!data || !activeEntry) return null;
    return data.contrast.teams.find((t) => t.id !== activeEntry.id) ?? null;
  }, [data, activeEntry]);

  useEffect(() => {
    if (!activeEntry) return;
    const outfield = activeEntry.data.nodes.filter((n) => n.position !== 'Goalkeeper');
    const top = [...outfield].sort((a, b) => b.passes_completed - a.passes_completed)[0];
    setSelectedPlayerId(top?.player_id ?? null);
  }, [activeEntry?.id]);

  const filteredRows = useMemo(() => {
    if (!data) return [];
    const rows = data.season_summary.distribution;
    return familyFilter === 'all' ? rows : rows.filter((r) => r.family === familyFilter);
  }, [data, familyFilter]);

  const maxCount = useMemo(() => {
    if (!data) return 1;
    return Math.max(1, ...data.season_summary.distribution.map((r) => r.count));
  }, [data]);

  const distributionOption = useMemo<ECOption>(() => {
    if (!filteredRows.length) return {};
    return {
      grid: {
        top: 28,
        right: 112,
        bottom: 34,
        left: 96,
      },
      tooltip: {
        ...xtTooltipBase({ trigger: 'axis', axisPointer: { type: 'shadow' } }),
        formatter: (params: unknown) => {
          const arr = Array.isArray(params) ? params : [params];
          const idx = (arr[0] as { dataIndex?: number } | undefined)?.dataIndex ?? 0;
          const row = filteredRows[idx];
          if (!row) return '';
          const warn =
            row.count < 15
              ? `<div style="margin-top:5px;color:${XT_COLORS.red};font-size:12px">Alerta: muestra baja (n &lt; 15) — alta varianza</div>`
              : '';
          return (
            `<div style="font-weight:700;color:${XT_COLORS.heading};margin-bottom:4px">${escapeHtml(row.formation)} <span style="color:${XT_COLORS.muted};font-weight:400">(${escapeHtml(row.family)})</span></div>` +
            `<div>Apariciones en Starting XI: <strong>n = ${row.count}</strong> (${row.pct.toFixed(1)}%)</div>` +
            warn
          );
        },
      },
      xAxis: {
        type: 'value',
        max: Math.ceil((maxCount * 1.12) / 10) * 10,
        axisLine: { lineStyle: { color: XT_COLORS.hairline } },
        axisTick: { show: false },
        axisLabel: { color: XT_COLORS.muted, fontFamily: XT_FONT_FAMILY, fontSize: 12 },
        splitLine: { lineStyle: { color: XT_COLORS.gridSubtle, width: 1 } },
      },
      yAxis: {
        type: 'category',
        inverse: true,
        data: filteredRows.map((r) => r.formation),
        axisLine: { lineStyle: { color: XT_COLORS.hairline } },
        axisTick: { show: false },
        axisLabel: {
          color: XT_COLORS.heading,
          fontFamily: XT_FONT_FAMILY,
          fontSize: 12.5,
          fontWeight: 600,
          margin: 12,
        },
      },
      series: [
        {
          id: 'serie-a-distribution',
          name: 'Starting XI',
          type: 'bar',
          barWidth: 14,
          animationDelay: (idx: number) => Math.min(idx * 24, 300),
          data: filteredRows.map((row) => ({
            value: row.count,
            pct: row.pct,
            family: row.family,
            itemStyle: {
              color:
                row.count < 15
                  ? XT_COLORS.red
                  : row.family === 'Back 4'
                    ? XT_COLORS.green
                    : XT_COLORS.sky,
            },
          })),
          label: {
            show: true,
            position: 'right',
            distance: 8,
            color: XT_COLORS.body,
            fontFamily: XT_FONT_FAMILY,
            fontSize: 12,
            formatter: (params: unknown) => {
              const d = (params as { data?: { value: number; pct: number } }).data;
              if (!d) return '';
              return `n = ${d.value} (${d.pct.toFixed(1)}%)`;
            },
          },
          markLine: {
            silent: true,
            symbol: ['none', 'none'],
            lineStyle: { color: XT_COLORS.red, width: 1, type: 'dashed' },
            label: {
              show: true,
              position: 'insideEndTop',
              formatter: 'Umbral n = 15',
              color: XT_COLORS.red,
              fontFamily: XT_FONT_FAMILY,
              fontSize: 11.5,
              fontWeight: 600,
            },
            data: [{ xAxis: 15 }],
          },
        },
      ],
    };
  }, [filteredRows, maxCount]);

  if (error) return <div class="xt-table-empty">{error}</div>;
  if (!data || !activeEntry) {
    return <div class="xt-table-empty">Cargando Serie A 2015/16 (StatsBomb Open Data)…</div>;
  }

  const net = activeEntry.data;
  const isFirst = activeEntry.id === data.contrast.teams[0]?.id;
  const accent = isFirst ? '#3B9E62' : '#56A3D9';
  const accentFill = isFirst ? 'rgba(59, 158, 98, 0.12)' : 'rgba(86, 163, 217, 0.12)';

  const nodeMap = new Map<number, Cap2Node>();
  for (const n of net.nodes) nodeMap.set(n.player_id, n);
  const selectedNode = selectedPlayerId !== null ? (nodeMap.get(selectedPlayerId) ?? null) : null;
  const maxEdge = Math.max(3, ...net.edges.map((e) => e.count));

  const hullPoints = net.convex_hull_possession.polygon
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ');

  return (
    <div class="xt-viz">
      <div class="xt-toolbar">
        <div class="xt-toolbar__row xt-toolbar__row--lined">
          <div class="xt-toolbar__slot">
            <SegmentedControl<ViewTab>
              variant="tabs"
              mode="single"
              label="Cambiar vista de taxonomía Serie A 2015/16"
              options={[
                { value: 'contrast', label: `Misma etiqueta (${data.contrast.shared_formation}): Napoli vs. Frosinone` },
                { value: 'distribution', label: 'Distribución Serie A 2015/16 (380 partidos)' },
              ]}
              value={view}
              onChange={setView}
            />
          </div>

          {view === 'contrast' ? (
            <div class="xt-toolbar__slot xt-toolbar__slot--end">
              <SegmentedControl<string>
                variant="segmented"
                mode="single"
                label="Seleccionar equipo con etiqueta 4-3-3"
                options={data.contrast.teams.map((t, idx) => ({
                  value: t.id,
                  label: t.id === 'napoli' ? 'Napoli' : 'Frosinone',
                  tone: idx === 0 ? 'green' : 'red',
                  entity: t.entity,
                }))}
                value={activeEntry.id}
                onChange={setActiveTeamId}
              />
            </div>
          ) : (
            <div class="xt-toolbar__slot xt-toolbar__slot--end">
              <SegmentedControl<FamilyFilter>
                variant="segmented"
                mode="single"
                label="Filtrar familia estructural"
                options={[
                  { value: 'all', label: `Todas (${data.season_summary.unique_codes})` },
                  { value: 'Back 4', label: `Línea de 4 (${data.season_summary.back4_pct}%)`, tone: 'green' },
                  { value: 'Back 3 / 5', label: `Línea de 3/5 (${data.season_summary.back35_pct}%)`, tone: 'red' },
                ]}
                value={familyFilter}
                onChange={setFamilyFilter}
              />
            </div>
          )}
        </div>
      </div>

      {view === 'contrast' ? (
        <>
          <div class="xt-kpi-grid">
            <div class="xt-kpi-cell">
              <span class="xt-kpi-cell__k">Planilla · Ventana limpia</span>
              <span class="xt-kpi-cell__v xt-inline-tag tabular">
                <FormationGlyph code={net.formation_sheet} />
                <span>
                  {net.formation_sheet} · {net.window_minutes}&apos; ({net.score_in_window})
                </span>
              </span>
            </div>
            <div class="xt-kpi-cell">
              <span class="xt-kpi-cell__k">Altura ofensiva · defensiva</span>
              <span class="xt-kpi-cell__v tabular">
                x = {net.avg_possession_height_x.toFixed(1)} · {net.avg_defensive_height_x.toFixed(1)}
              </span>
            </div>
            <div class="xt-kpi-cell">
              <span class="xt-kpi-cell__k">Juego interior vs. bandas</span>
              <span class="xt-kpi-cell__v tabular">
                {net.central_lane_pct.toFixed(1)}% · {net.wide_lane_pct.toFixed(1)}%
              </span>
            </div>
            <div class="xt-kpi-cell">
              <span class="xt-kpi-cell__k">Compacidad Δx · Amplitud Δy</span>
              <span class="xt-kpi-cell__v tabular">
                {net.vertical_compactness_x.toFixed(1)} × {net.horizontal_spread_y.toFixed(1)} yd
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
                    <EntityMark id={activeEntry.entity} />
                    <span>{activeEntry.label}</span>
                  </>
                }
                headerRight={
                  <div class="xt-pitch-layers">
                    <button
                      type="button"
                      class={`xt-layer-link${showDefHeight ? ' is-active' : ''}`}
                      aria-pressed={showDefHeight}
                      onClick={() => setShowDefHeight((v) => !v)}
                    >
                      Altura def.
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
                ariaLabel={`${activeEntry.label} en cancha 120 por 80`}
                attribution={`Serie A 2015/16 · ${activeEntry.match_date} · match_id ${activeEntry.match_id}`}
                tooltip={(() => {
                  const hn = hoveredPlayerId !== null ? nodeMap.get(hoveredPlayerId) : null;
                  if (!hn) return null;
                  return (
                    <ChartTooltip
                      visible
                      xPct={((hn.avg_x + 2) / 124) * 100}
                      yPct={((hn.avg_y + 2) / 84) * 100}
                      title={shortPlayer(hn.name)}
                      badge={positionLabelEs(hn.position)}
                      rows={[
                        { label: 'Media (x, y)', value: `(${hn.avg_x.toFixed(1)}, ${hn.avg_y.toFixed(1)}) · ${classifyLane(hn.avg_y)}` },
                        { label: 'Pases / Prog.', value: `${hn.passes_completed} / ${hn.progressive_passes}` },
                        { label: 'Altura def.', value: hn.def_avg_x !== null ? `x = ${hn.def_avg_x.toFixed(1)}` : '—' },
                      ]}
                    />
                  );
                })()}
                overlay={
                  <g pointer-events="none">
                    {net.nodes.map((node) => {
                      const { sx, sy } = pitchToSvgPoint(node.avg_x, node.avg_y, 'horizontal');
                      const r = 1.65 + Math.sqrt(Math.max(node.passes_completed, 1)) * 0.34;
                      const isSel = selectedPlayerId === node.player_id;
                      const labelY = sy + r + 2.5 > 78.5 ? sy - r - 1.5 : sy + r + 2.5;
                      return (
                        <text
                          key={`lbl-${node.player_id}`}
                          x={sx}
                          y={labelY}
                          text-anchor="middle"
                          fill={isSel ? '#EEF2EE' : '#C5CFC7'}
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
                    {showDefHeight && (
                      <text
                        x={Math.min(113, Math.max(8, net.avg_defensive_height_x))}
                        y={4.2}
                        text-anchor="middle"
                        fill={accent}
                        font-family="Golos Text, sans-serif"
                        font-size="2.15"
                        font-weight="700"
                        paint-order="stroke"
                        stroke="#0D120F"
                        stroke-width="2.8"
                        stroke-linejoin="round"
                        vector-effect="non-scaling-stroke"
                      >
                        Altura def. x = {net.avg_defensive_height_x.toFixed(1)}
                      </text>
                    )}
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

                {hullPoints && (
                  <polygon
                    points={hullPoints}
                    fill={accentFill}
                    stroke={accent}
                    stroke-width="0.95"
                    vector-effect="non-scaling-stroke"
                    pointer-events="none"
                  />
                )}

                {showDefHeight && (
                  <line
                    x1={net.avg_defensive_height_x}
                    y1={0}
                    x2={net.avg_defensive_height_x}
                    y2={80}
                    stroke={accent}
                    stroke-width="1.1"
                    stroke-dasharray="5 4"
                    opacity="0.85"
                    vector-effect="non-scaling-stroke"
                    pointer-events="none"
                  />
                )}

                <g>
                  {net.edges.map((edge) => {
                    const a = nodeMap.get(edge.from);
                    const b = nodeMap.get(edge.to);
                    if (!a || !b) return null;
                    const ratio = edge.count / maxEdge;
                    const isConn =
                      selectedPlayerId === null ||
                      edge.from === selectedPlayerId ||
                      edge.to === selectedPlayerId;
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

                <g>
                  {net.nodes.map((node) => {
                    const r = 1.65 + Math.sqrt(Math.max(node.passes_completed, 1)) * 0.34;
                    const isSel = selectedPlayerId === node.player_id;
                    return (
                      <g
                        key={node.player_id}
                        style={{ cursor: 'pointer' }}
                        tabIndex={0}
                        role="button"
                        aria-label={`${node.name}, ${positionLabelEs(node.position)}, (${node.avg_x.toFixed(1)}, ${node.avg_y.toFixed(1)})`}
                        onMouseEnter={() => {
                          setSelectedPlayerId(node.player_id);
                          setHoveredPlayerId(node.player_id);
                        }}
                        onMouseLeave={() => setHoveredPlayerId(null)}
                        onFocus={() => {
                          setSelectedPlayerId(node.player_id);
                          setHoveredPlayerId(node.player_id);
                        }}
                        onBlur={() => setHoveredPlayerId(null)}
                        onClick={() => setSelectedPlayerId(node.player_id)}
                      >
                        {isSel && (
                          <circle
                            cx={node.avg_x}
                            cy={node.avg_y}
                            r={r + 1.05}
                            fill="none"
                            stroke="rgba(238, 242, 238, 0.82)"
                            stroke-width="0.9"
                            vector-effect="non-scaling-stroke"
                          />
                        )}
                        <circle
                          cx={node.avg_x}
                          cy={node.avg_y}
                          r={r}
                          fill="#121814"
                          stroke={accent}
                          stroke-width={isSel ? '1.2' : '0.9'}
                          vector-effect="non-scaling-stroke"
                        />
                        <text
                          x={node.avg_x}
                          y={node.avg_y}
                          text-anchor="middle"
                          dominant-baseline="central"
                          fill="#EEF2EE"
                          font-family="Golos Text, sans-serif"
                          font-size="1.85"
                          font-weight="700"
                          pointer-events="none"
                        >
                          {node.passes_completed}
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
                  <div class="xt-zone-info__k">Titular seleccionado</div>
                  <div class="xt-zone-info__title">{shortPlayer(selectedNode.name)}</div>
                  <div class={`xt-zone-info__coords${!isFirst ? ' xt-zone-info__coords--red' : ''}`}>
                    {positionLabelEs(selectedNode.position)} · {classifyLane(selectedNode.avg_y)}
                  </div>

                  <div class="xt-node-facts tabular">
                    <div class="xt-tooltip__row">
                      <span class="xt-tooltip__label">Media (x, y)</span>
                      <span class="xt-tooltip__val">
                        ({selectedNode.avg_x.toFixed(1)}, {selectedNode.avg_y.toFixed(1)})
                      </span>
                    </div>
                    <div class="xt-tooltip__row">
                      <span class="xt-tooltip__label">Pases completados</span>
                      <span class="xt-tooltip__val">{selectedNode.passes_completed}</span>
                    </div>
                    <div class="xt-tooltip__row">
                      <span class="xt-tooltip__label">Pases progresivos</span>
                      <span class="xt-tooltip__val">{selectedNode.progressive_passes}</span>
                    </div>
                    <div class="xt-tooltip__row">
                      <span class="xt-tooltip__label">Altura def. individual</span>
                      <span class="xt-tooltip__val">
                        {selectedNode.def_avg_x !== null ? `x = ${selectedNode.def_avg_x.toFixed(1)}` : '—'}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {otherEntry && (
                <div class="xt-partner-list tabular">
                  <div class="xt-zone-info__k">
                    Contraste directo (ambos etiquetados {data.contrast.shared_formation})
                  </div>
                  <div class="xt-tooltip__row">
                    <span class="xt-tooltip__label">Δ altura defensiva</span>
                    <span class="xt-tooltip__val">
                      {(net.avg_defensive_height_x - otherEntry.data.avg_defensive_height_x) >= 0 ? '+' : ''}
                      {(net.avg_defensive_height_x - otherEntry.data.avg_defensive_height_x).toFixed(1)} yd
                    </span>
                  </div>
                  <div class="xt-tooltip__row">
                    <span class="xt-tooltip__label">Δ pases interiores</span>
                    <span class="xt-tooltip__val">
                      {(net.central_lane_pct - otherEntry.data.central_lane_pct) >= 0 ? '+' : ''}
                      {(net.central_lane_pct - otherEntry.data.central_lane_pct).toFixed(1)} pp
                    </span>
                  </div>
                  <div class="xt-tooltip__row">
                    <span class="xt-tooltip__label">Pases juego abierto</span>
                    <span class="xt-tooltip__val">
                      {net.open_play_passes} vs. {otherEntry.data.open_play_passes}
                    </span>
                  </div>
                  <div class="xt-tooltip__row">
                    <span class="xt-tooltip__label">Convex Hull posesión</span>
                    <span class="xt-tooltip__val">
                      {Math.round(net.convex_hull_possession.area_yd2)} vs.{' '}
                      {Math.round(otherEntry.data.convex_hull_possession.area_yd2)} yd²
                    </span>
                  </div>
                </div>
              )}
            </aside>
          </div>
        </>
      ) : (
        <>
          <div class="xt-kpi-grid">
            <div class="xt-kpi-cell">
              <span class="xt-kpi-cell__k">Partidos · Alineaciones</span>
              <span class="xt-kpi-cell__v tabular">
                {data.season_summary.total_matches} · {data.season_summary.total_team_lineups}
              </span>
            </div>
            <div class="xt-kpi-cell">
              <span class="xt-kpi-cell__k">Códigos únicos en Starting XI</span>
              <span class="xt-kpi-cell__v tabular">{data.season_summary.unique_codes} códigos</span>
            </div>
            <div class="xt-kpi-cell">
              <span class="xt-kpi-cell__k">Familia Línea de 4 (Back 4)</span>
              <span class="xt-kpi-cell__v xt-inline-tag tabular">
                <FormationGlyph code="4-3-3" />
                <span>
                  {data.season_summary.back4_count} ({data.season_summary.back4_pct}%)
                </span>
              </span>
            </div>
            <div class="xt-kpi-cell">
              <span class="xt-kpi-cell__k">Familia Línea de 3 / 5</span>
              <span class="xt-kpi-cell__v xt-inline-tag tabular">
                <FormationGlyph code="3-5-2" />
                <span>
                  {data.season_summary.back35_count} ({data.season_summary.back35_pct}%)
                </span>
              </span>
            </div>
          </div>

          <VizFrame
            title={
              <>
                Frecuencia real de <code>tactics.formation</code> · Serie A 2015/16
              </>
            }
            headerRight={
              <span class="xt-toolbar__meta">
                Línea roja <span class="xt-text-red">n = 15</span>: fragmentación muestral
              </span>
            }
            footerLeft="Cada partido aporta 2 registros de Starting XI (local + visitante)"
            footerRight="Serie A 2015/2016 · 380 partidos"
            bodyClass="xt-viz-frame__body--chart"
          >
            <EChart
              option={distributionOption}
              height={Math.max(290, filteredRows.length * 30 + 68)}
              minHeight={290}
              ariaLabel="Distribución de códigos tactics.formation en Serie A 2015/16"
            />
          </VizFrame>
        </>
      )}
    </div>
  );
}
