import { useMemo, useState } from 'preact/hooks';
import { Pitch120x80 } from './Pitch120x80';
import { SegmentedControl } from './SegmentedControl';
import { ChartTooltip } from './ChartTooltip';
import { SplitMetricBar } from './SplitMetricBar';
import { EntityMark } from './EntityMark';
import { useJsonData } from './useJsonData';
import { VizFrame } from '../charts/VizFrame';
import { EChart } from '../charts/EChart';
import type { ECOption } from '../charts/echartsCore';
import { escapeHtml, XT_COLORS, XT_FONT_FAMILY, xtTooltipBase } from '../charts/xtacticaTheme';
import type { EntityId } from '../../data/entities';

import { withBase } from '../../lib/paths';

interface ProgressiveAction {
  id: string;
  player: string;
  minute: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  dxt: number;
  into_box: boolean;
  lane: string;
}

interface LaneStat {
  lane: string;
  xt: number;
  actions: number;
  share_pct: number;
}

interface PlayerLeader {
  player: string;
  passes: number;
  prog_passes: number;
  prog_carries: number;
  pass_xt: number;
  carry_xt: number;
  total_xt: number;
}

interface TeamProgression {
  name: string;
  entity: EntityId;
  possession_pct: number;
  field_tilt_pct: number;
  passes_completed: number;
  open_play_passes: number;
  final_third_passes: number;
  pass_xt_added: number;
  carry_xt_added: number;
  total_xt_added: number;
  progressive_passes_count: number;
  progressive_carries_count: number;
  line_breaking_passes: number;
  lanes: LaneStat[];
  xt_grid_12x8: number[][];
  progressive_passes: ProgressiveAction[];
  progressive_carries: ProgressiveAction[];
  leaders: PlayerLeader[];
}

interface ProgressionDataset {
  source: {
    provider: string;
    competition: string;
    season: string;
    match_id: number;
    match_date: string;
    home_team: string;
    away_team: string;
    final_score: string;
  };
  xt_base_matrix: number[][];
  teams_order: string[];
  teams: Record<string, TeamProgression>;
}

type ViewMode = 'xt' | 'passes' | 'carries';
type VectorFilter = 'all' | 'high_xt' | 'into_box';

function arrowHeadPoints(x1: number, y1: number, x2: number, y2: number, size = 1.6): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 0.5) return '';
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy;
  const py = ux;
  const bx = x2 - ux * size;
  const by = y2 - uy * size;
  const p1x = bx + px * (size * 0.52);
  const p1y = by + py * (size * 0.52);
  const p2x = bx - px * (size * 0.52);
  const p2y = by - py * (size * 0.52);
  return `${x2.toFixed(2)},${y2.toFixed(2)} ${p1x.toFixed(2)},${p1y.toFixed(2)} ${p2x.toFixed(2)},${p2y.toFixed(2)}`;
}

export function ProgressionFlowExplorer({
  dataUrl = withBase('/data/cap4-momentos/4-1-progresion-xt.json'),
}: {
  dataUrl?: string;
}) {
  const { data, error } = useJsonData<ProgressionDataset>(dataUrl, 'Error cargando datos de progresión.');
  const [selectedTeam, setSelectedTeam] = useState<string>('');
  const [viewMode, setViewMode] = useState<ViewMode>('xt');
  const [vecFilter, setVecFilter] = useState<VectorFilter>('all');
  const [focusedPlayer, setFocusedPlayer] = useState<string | null>(null);
  const [hoverCell, setHoverCell] = useState<{ r: number; c: number } | null>(null);
  const [activeActionId, setActiveActionId] = useState<string | null>(null);

  const activeTeamName = useMemo(() => {
    if (!data) return '';
    return selectedTeam && data.teams[selectedTeam] ? selectedTeam : data.teams_order[0];
  }, [data, selectedTeam]);

  const homeTeam = data ? data.teams[data.teams_order[0]] : null;
  const awayTeam = data ? data.teams[data.teams_order[1]] : null;
  const team = data && activeTeamName ? data.teams[activeTeamName] : null;
  const isHomeSelected = data ? activeTeamName === data.teams_order[0] : true;
  const toneHex = isHomeSelected ? XT_COLORS.green : XT_COLORS.red;

  const maxCellXt = useMemo(() => {
    if (!team) return 0.1;
    let m = 0.05;
    for (const row of team.xt_grid_12x8) {
      for (const v of row) {
        if (v > m) m = v;
      }
    }
    return m;
  }, [team]);

  const rawActionsList = useMemo(() => {
    if (!team) return [];
    return viewMode === 'passes' ? team.progressive_passes : team.progressive_carries;
  }, [team, viewMode]);

  const actionsList = useMemo(() => {
    return rawActionsList.filter((a) => {
      if (vecFilter === 'high_xt') return a.dxt >= 0.02;
      if (vecFilter === 'into_box') return a.into_box;
      return true;
    });
  }, [rawActionsList, vecFilter]);

  const activeAction = useMemo(
    () => actionsList.find((a) => a.id === activeActionId) ?? null,
    [actionsList, activeActionId]
  );

  const maxLeaderXt = useMemo(() => {
    if (!team || !team.leaders.length) return 0.5;
    return Math.max(0.1, ...team.leaders.slice(0, 6).map((p) => p.total_xt));
  }, [team]);

  const laneChartOption = useMemo<ECOption>(() => {
    if (!homeTeam || !awayTeam) return {};
    const labels = homeTeam.lanes.map((l) => l.lane);
    const maxLane = Math.max(
      0.2,
      ...homeTeam.lanes.map((l) => l.xt),
      ...awayTeam.lanes.map((l) => l.xt)
    );
    return {
      grid: { top: 18, right: 54, bottom: 32, left: 96 },
      tooltip: {
        ...xtTooltipBase({ trigger: 'axis', axisPointer: { type: 'shadow' } }),
        formatter: (params: unknown) => {
          const items = Array.isArray(params) ? params : [];
          if (!items.length) return '';
          const idx = (items[0] as { dataIndex?: number }).dataIndex ?? 0;
          const title = String((items[0] as { axisValue?: string }).axisValue ?? '');
          const hLane = homeTeam.lanes[idx];
          const aLane = awayTeam.lanes[idx];
          return (
            `<div style="border-bottom:1px solid ${XT_COLORS.hairline};padding-bottom:4px;margin-bottom:5px;font-weight:600;color:${XT_COLORS.heading}">${escapeHtml(title)}</div>` +
            `<div style="display:flex;justify-content:space-between;gap:14px"><span><span style="display:inline-block;width:8px;height:8px;background:${XT_COLORS.green};margin-right:6px"></span>${escapeHtml(homeTeam.name)}</span><strong>+${hLane.xt.toFixed(3)} (${hLane.share_pct.toFixed(1)}%)</strong></div>` +
            `<div style="display:flex;justify-content:space-between;gap:14px"><span><span style="display:inline-block;width:8px;height:8px;background:${XT_COLORS.red};margin-right:6px"></span>${escapeHtml(awayTeam.name)}</span><strong>+${aLane.xt.toFixed(3)} (${aLane.share_pct.toFixed(1)}%)</strong></div>`
          );
        },
      },
      xAxis: {
        type: 'value',
        max: Number((maxLane * 1.18).toFixed(2)),
        name: 'ΔxT',
        nameLocation: 'end',
        nameTextStyle: { color: XT_COLORS.subtle, fontFamily: XT_FONT_FAMILY, fontSize: 11 },
        axisLine: { lineStyle: { color: XT_COLORS.hairline } },
        axisTick: { show: false },
        axisLabel: {
          color: XT_COLORS.muted,
          fontFamily: XT_FONT_FAMILY,
          fontSize: 11,
          formatter: (v: number) => v.toFixed(2),
        },
        splitLine: { lineStyle: { color: XT_COLORS.gridSubtle } },
      },
      yAxis: {
        type: 'category',
        inverse: true,
        data: labels,
        axisLine: { lineStyle: { color: XT_COLORS.hairline } },
        axisTick: { show: false },
        axisLabel: { color: XT_COLORS.body, fontFamily: XT_FONT_FAMILY, fontSize: 12 },
      },
      series: [
        {
          name: homeTeam.name,
          type: 'bar',
          barMaxWidth: 12,
          animationDuration: 520,
          data: homeTeam.lanes.map((l) => l.xt),
          itemStyle: { color: XT_COLORS.green },
          label: {
            show: true,
            position: 'right',
            distance: 5,
            color: XT_COLORS.muted,
            fontFamily: XT_FONT_FAMILY,
            fontSize: 10.5,
            formatter: (p: unknown) => `+${Number((p as { value?: number }).value ?? 0).toFixed(2)}`,
          },
        },
        {
          name: awayTeam.name,
          type: 'bar',
          barMaxWidth: 12,
          animationDuration: 520,
          data: awayTeam.lanes.map((l) => l.xt),
          itemStyle: { color: XT_COLORS.red },
          label: {
            show: true,
            position: 'right',
            distance: 5,
            color: XT_COLORS.muted,
            fontFamily: XT_FONT_FAMILY,
            fontSize: 10.5,
            formatter: (p: unknown) => `+${Number((p as { value?: number }).value ?? 0).toFixed(2)}`,
          },
        },
      ],
    };
  }, [homeTeam, awayTeam]);

  if (error) return <div class="xt-table-empty">{error}</div>;
  if (!data || !homeTeam || !awayTeam || !team) {
    return <div class="xt-table-empty">Cargando flujo de progresión y matriz xT…</div>;
  }

  const cellTooltipPos = hoverCell
    ? {
        xPct: (((hoverCell.c * 10 + 5) - -3) / 126) * 100,
        yPct: (((hoverCell.r * 10 + 5) - -2) / 84) * 100,
      }
    : { xPct: 50, yPct: 50 };

  const actionTooltipPos = activeAction
    ? {
        xPct: (((activeAction.x1 + activeAction.x2) / 2 - -3) / 126) * 100,
        yPct: (((activeAction.y1 + activeAction.y2) / 2 - -2) / 84) * 100,
      }
    : { xPct: 50, yPct: 50 };

  const tooltipNode =
    viewMode === 'xt' && hoverCell ? (
      <ChartTooltip
        visible
        xPct={cellTooltipPos.xPct}
        yPct={cellTooltipPos.yPct}
        title={`Celda x:${hoverCell.c * 10}–${(hoverCell.c + 1) * 10} · y:${hoverCell.r * 10}–${(hoverCell.r + 1) * 10}`}
        badge={team.name}
        rows={[
          {
            label: 'xT base (Karun Singh)',
            value: (data.xt_base_matrix[hoverCell.r]?.[hoverCell.c] ?? 0).toFixed(4),
          },
          {
            label: 'ΔxT acumulado aquí',
            value: `+${team.xt_grid_12x8[hoverCell.r][hoverCell.c].toFixed(3)}`,
          },
        ]}
      />
    ) : viewMode !== 'xt' && activeAction ? (
      <ChartTooltip
        visible
        xPct={actionTooltipPos.xPct}
        yPct={actionTooltipPos.yPct}
        title={activeAction.player}
        badge={`${activeAction.minute}'`}
        rows={[
          {
            label: 'Acción',
            value: viewMode === 'passes' ? 'Pase progresivo' : 'Conducción progresiva',
          },
          {
            label: 'ΔxT generado',
            value: `${activeAction.dxt >= 0 ? '+' : ''}${activeAction.dxt.toFixed(4)}`,
          },
          { label: 'Carril destino', value: activeAction.lane },
          {
            label: 'Trayectoria',
            value: `(${activeAction.x1}, ${activeAction.y1}) → (${activeAction.x2}, ${activeAction.y2})`,
          },
        ]}
        note={activeAction.into_box ? 'Entrada directa al área rival (x ≥ 102).' : undefined}
      />
    ) : null;

  const handleLeaderSelect = (playerName: string) => {
    setFocusedPlayer((prev) => (prev === playerName ? null : playerName));
    if (viewMode === 'xt') {
      setViewMode('passes');
    }
  };

  return (
    <div class="xt-viz">
      <div class="xt-toolbar">
        <div class="xt-toolbar__row xt-toolbar__row--lined">
          <div class="xt-toolbar__slot">
            <SegmentedControl<string>
              variant="tabs"
              mode="single"
              label="Seleccionar equipo"
              options={[
                { value: homeTeam.name, label: homeTeam.name, tone: 'green', entity: homeTeam.entity },
                { value: awayTeam.name, label: awayTeam.name, tone: 'red', entity: awayTeam.entity },
              ]}
              value={activeTeamName}
              onChange={(v) => {
                setSelectedTeam(v);
                setHoverCell(null);
                setActiveActionId(null);
                setFocusedPlayer(null);
              }}
            />
          </div>

          <div class="xt-toolbar__slot xt-toolbar__slot--end">
            <SegmentedControl<ViewMode>
              variant="segmented"
              mode="single"
              label="Capa de progresión"
              options={[
                { value: 'xt', label: 'Grilla xT (12×8)' },
                { value: 'passes', label: `Pases prog. (${team.progressive_passes_count})` },
                { value: 'carries', label: `Conducciones (${team.progressive_carries_count})` },
              ]}
              value={viewMode}
              onChange={(m) => {
                setViewMode(m);
                setHoverCell(null);
                setActiveActionId(null);
              }}
            />
          </div>
        </div>

        <div class="xt-toolbar__sub">
          {viewMode !== 'xt' ? (
            <>
              <SegmentedControl<VectorFilter>
                variant="segmented"
                mode="single"
                label="Filtrar densidad de vectores"
                options={[
                  { value: 'all', label: `Todos (${rawActionsList.length})` },
                  { value: 'high_xt', label: 'Alto impacto (ΔxT ≥ 0.02)' },
                  { value: 'into_box', label: 'Entradas al área' },
                ]}
                value={vecFilter}
                onChange={(f) => {
                  setVecFilter(f);
                  setActiveActionId(null);
                }}
              />
              <span class="xt-toolbar__meta tabular">
                {focusedPlayer ? (
                  <>
                    Filtro jugador: <strong>{focusedPlayer}</strong>{' '}
                    <button
                      type="button"
                      class="xt-cap4-clear-pill"
                      onClick={() => setFocusedPlayer(null)}
                    >
                      Quitar ×
                    </button>
                  </>
                ) : (
                  `${actionsList.length} vectores visibles`
                )}
              </span>
            </>
          ) : (
            <span class="xt-toolbar__meta tabular">
              {team.name}: {team.passes_completed} pases comp. · {team.final_third_passes} en tercio final ·{' '}
              {team.line_breaking_passes} pases rompe-líneas · +{team.total_xt_added.toFixed(3)} ΔxT
            </span>
          )}
        </div>
      </div>

      <div class="xt-metric-strip">
        <SplitMetricBar
          metric="Posesión total (pases)"
          leftLabel={homeTeam.name}
          leftEntity={homeTeam.entity}
          leftValue={homeTeam.possession_pct}
          rightLabel={awayTeam.name}
          rightEntity={awayTeam.entity}
          rightValue={awayTeam.possession_pct}
          format={(v) => `${v.toFixed(1)}%`}
        />
        <SplitMetricBar
          metric="Field Tilt (tercio final x ≥ 80)"
          leftLabel={homeTeam.name}
          leftEntity={homeTeam.entity}
          leftValue={homeTeam.field_tilt_pct}
          rightLabel={awayTeam.name}
          rightEntity={awayTeam.entity}
          rightValue={awayTeam.field_tilt_pct}
          format={(v) => `${v.toFixed(1)}%`}
        />
        <SplitMetricBar
          metric="ΔxT acumulado (juego abierto)"
          leftLabel={homeTeam.name}
          leftEntity={homeTeam.entity}
          leftValue={homeTeam.total_xt_added}
          rightLabel={awayTeam.name}
          rightEntity={awayTeam.entity}
          rightValue={awayTeam.total_xt_added}
          format={(v) => `+${v.toFixed(3)}`}
        />
      </div>

      <Pitch120x80
        scope="full"
        orientation="horizontal"
        title={
          <>
            <EntityMark id={team.entity} />
            <span>
              {team.name} ·{' '}
              {viewMode === 'xt'
                ? 'Concentración de ΔxT generado (12×8)'
                : viewMode === 'passes'
                  ? 'Pases progresivos completados'
                  : 'Conducciones progresivas'}
            </span>
          </>
        }
        ariaLabel={`Flujo de progresión de ${team.name} en Bayer Leverkusen 3-2 RB Leipzig`}
        attribution={`${data.source.competition} ${data.source.season} · match_id ${data.source.match_id}`}
        tooltip={tooltipNode}
        overlay={
          <g pointer-events="none" font-family={XT_FONT_FAMILY}>
            <rect
              x={80.9}
              y={1.2}
              width={25.5}
              height={4.6}
              fill={XT_COLORS.canvas}
              fill-opacity="0.86"
              stroke={XT_COLORS.hairline}
              stroke-width="0.7"
              vector-effect="non-scaling-stroke"
            />
            <text x={82.1} y={4.3} fill={XT_COLORS.amber} font-size="2.2" font-weight="600">
              Field Tilt (x ≥ 80)
            </text>
          </g>
        }
      >
        <line
          x1={80}
          y1={0}
          x2={80}
          y2={80}
          stroke={XT_COLORS.amber}
          stroke-width="1.05"
          stroke-dasharray="4 3"
          opacity="0.7"
          vector-effect="non-scaling-stroke"
          pointer-events="none"
        />

        {viewMode === 'xt' &&
          team.xt_grid_12x8.map((row, r) =>
            row.map((val, c) => {
              const intensity = val > 0 ? Math.min(1, Math.pow(val / maxCellXt, 0.7)) : 0;
              const isHover = hoverCell?.r === r && hoverCell?.c === c;
              return (
                <g
                  key={`cell-${r}-${c}`}
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={() => setHoverCell({ r, c })}
                  onMouseLeave={() => setHoverCell(null)}
                >
                  <rect
                    x={c * 10}
                    y={r * 10}
                    width={10}
                    height={10}
                    fill={val > 0 ? toneHex : 'transparent'}
                    fill-opacity={val > 0 ? 0.08 + intensity * 0.72 : 0}
                    stroke={isHover ? XT_COLORS.heading : XT_COLORS.hairline}
                    stroke-width={isHover ? '1.15' : '0.6'}
                    vector-effect="non-scaling-stroke"
                  />
                  {val >= 0.02 && (
                    <text
                      x={c * 10 + 5}
                      y={r * 10 + 5.75}
                      text-anchor="middle"
                      fill={intensity > 0.5 ? '#0B0F0C' : XT_COLORS.heading}
                      font-size="2.35"
                      font-weight="600"
                      font-family={XT_FONT_FAMILY}
                      pointer-events="none"
                    >
                      {val.toFixed(2)}
                    </text>
                  )}
                </g>
              );
            })
          )}

        {viewMode !== 'xt' &&
          actionsList.map((act) => {
            const isActive = activeActionId === act.id;
            const matchesPlayer = !focusedPlayer || act.player === focusedPlayer;
            const strokeColor = act.into_box
              ? XT_COLORS.amber
              : viewMode === 'carries'
                ? XT_COLORS.teal
                : toneHex;
            const baseOpacity = !matchesPlayer
              ? 0.09
              : isActive
                ? 1
                : focusedPlayer
                  ? 0.96
                  : act.into_box
                    ? 0.88
                    : act.dxt >= 0.02
                      ? 0.72
                      : 0.34;
            const head = arrowHeadPoints(act.x1, act.y1, act.x2, act.y2, isActive ? 2.15 : 1.5);
            return (
              <g
                key={act.id}
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => setActiveActionId(act.id)}
                onClick={() => setActiveActionId(act.id)}
                onMouseLeave={() => setActiveActionId(null)}
              >
                <line
                  x1={act.x1}
                  y1={act.y1}
                  x2={act.x2}
                  y2={act.y2}
                  stroke={strokeColor}
                  stroke-width={isActive ? '2.25' : act.into_box || (focusedPlayer && matchesPlayer) ? '1.55' : '1.05'}
                  stroke-dasharray={viewMode === 'carries' ? '4 2.5' : undefined}
                  opacity={baseOpacity}
                  vector-effect="non-scaling-stroke"
                />
                {head && <polygon points={head} fill={strokeColor} opacity={baseOpacity} />}
                <circle
                  cx={act.x1}
                  cy={act.y1}
                  r={isActive ? 1.15 : 0.65}
                  fill={strokeColor}
                  opacity={baseOpacity}
                />
              </g>
            );
          })}
      </Pitch120x80>

      <div class="xt-shot-legend text-sm text-muted">
        {viewMode === 'xt' ? (
          <span class="xt-zone-legend__row">
            <span>Intensidad de celda:</span>
            <span class="tabular">0.00</span>
            <span
              class="xt-thermal-scale__bar"
              style={{
                background: isHomeSelected
                  ? 'linear-gradient(90deg, rgba(59,158,98,0.12), #3B9E62)'
                  : 'linear-gradient(90deg, rgba(232,76,61,0.12), #E84C3D)',
              }}
            />
            <span class="tabular">+{maxCellXt.toFixed(2)} ΔxT</span>
          </span>
        ) : (
          <>
            <span class="xt-zone-legend__row">
              <span class="xt-swatch" style={{ background: XT_COLORS.amber }} />
              <span>Ámbar = entrada directa al área (x ≥ 102)</span>
            </span>
            {viewMode === 'carries' && (
              <span class="xt-zone-legend__row">
                <span class="xt-swatch" style={{ background: XT_COLORS.teal }} />
                <span>Trazo discontinuo = conducción progresiva (≥ 10 yd hacia portería)</span>
              </span>
            )}
          </>
        )}
      </div>

      <div class="xt-cap4-pair">
        <VizFrame
          title="ΔxT acumulado por carril vertical"
          headerRight={
            <div class="xt-chart-legend">
              <span class="xt-zone-legend__row">
                <EntityMark id={homeTeam.entity} />
                <span class="xt-swatch xt-swatch--green" />
                <span>{homeTeam.name}</span>
              </span>
              <span class="xt-zone-legend__row">
                <EntityMark id={awayTeam.entity} />
                <span class="xt-swatch xt-swatch--red" />
                <span>{awayTeam.name}</span>
              </span>
            </div>
          }
          footerLeft="Pases + conducciones positivas en juego abierto"
          bodyClass="xt-viz-frame__body--chart"
        >
          <EChart
            option={laneChartOption}
            height={260}
            minHeight={260}
            ariaLabel="Comparación de ΔxT acumulado por carril vertical entre Bayer Leverkusen y RB Leipzig"
          />
        </VizFrame>

        <VizFrame
          title={
            <>
              <EntityMark id={team.entity} />
              <span>Líderes de progresión · {team.name}</span>
            </>
          }
          footerLeft="Haz clic en un jugador para aislar sus vectores en cancha"
        >
          <div class="xt-cap4-table-wrap">
            <table class="xt-cap4-table tabular">
              <thead>
                <tr>
                  <th>Jugador</th>
                  <th class="is-num">Pases</th>
                  <th class="is-num">Cond.</th>
                  <th class="is-num">ΔxT pase</th>
                  <th class="is-num">ΔxT cond.</th>
                  <th class="is-num">Total ΔxT</th>
                </tr>
              </thead>
              <tbody>
                {team.leaders.slice(0, 6).map((p) => {
                  const isFocused = focusedPlayer === p.player;
                  const pct = Math.min(100, (p.total_xt / maxLeaderXt) * 100);
                  return (
                    <tr
                      key={p.player}
                      class={`xt-cap4-row-clickable${isFocused ? ' is-selected' : ''}`}
                      onClick={() => handleLeaderSelect(p.player)}
                      title={`Filtrar acciones de ${p.player} en cancha`}
                    >
                      <td class="xt-cap4-table__name">{p.player}</td>
                      <td class="is-num">{p.prog_passes}</td>
                      <td class="is-num">{p.prog_carries}</td>
                      <td class="is-num">+{p.pass_xt.toFixed(3)}</td>
                      <td class="is-num">+{p.carry_xt.toFixed(3)}</td>
                      <td class="is-num xt-cap4-table__em">
                        <span class="xt-cap4-barcell">
                          <span
                            class="xt-cap4-barcell__fill"
                            style={{ width: `${pct}%`, background: toneHex }}
                          />
                          <span class="xt-cap4-barcell__val">+{p.total_xt.toFixed(3)}</span>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </VizFrame>
      </div>
    </div>
  );
}
