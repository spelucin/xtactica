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

interface DefensiveAction {
  minute: number;
  period: number;
  player: string;
  category: 'pressure' | 'high_turnover' | 'tackle_int';
  raw_type: string;
  x: number;
  y: number;
  in_ppda_zone: boolean;
  high_turnover: boolean;
  led_to_shot_15s: boolean;
}

interface TeamDefense {
  name: string;
  entity: EntityId;
  possession_pct: number;
  opp_possession_pct: number;
  ppda: number;
  opp_passes_60: number;
  def_actions_60: number;
  avg_defensive_height_x: number;
  high_turnovers: number;
  high_turnovers_shot_15s: number;
  pressures_count: number;
  tackle_int_count: number;
  clear_block_count: number;
  raw_def_actions: number;
  padj_factor: number;
  padj_def_actions: number;
  actions: DefensiveAction[];
}

interface PpdaInterval {
  label: string;
  home_ppda: number | null;
  away_ppda: number | null;
  home_counts: string;
  away_counts: string;
}

interface PadjPlayerRow {
  player: string;
  team: string;
  entity: EntityId;
  position: string;
  raw_tackle_int: number;
  raw_total: number;
  padj_tackle_int: number;
  padj_total: number;
  opp_possession_pct: number;
}

interface DefenseDataset {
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
  teams_order: string[];
  teams: Record<string, TeamDefense>;
  ppda_intervals: PpdaInterval[];
  padj_players: PadjPlayerRow[];
}

type LayerFilter = 'all' | 'pressure' | 'high_turnover' | 'tackle_int';

export function PressingBlockExplorer({
  dataUrl = withBase('/data/cap4-momentos/4-3-defensa-ppda-padj.json'),
}: {
  dataUrl?: string;
}) {
  const { data, error } = useJsonData<DefenseDataset>(dataUrl, 'Error cargando datos defensivos.');
  const [selectedTeam, setSelectedTeam] = useState<string>('');
  const [layer, setLayer] = useState<LayerFilter>('all');
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const activeTeamName = useMemo(() => {
    if (!data) return '';
    return selectedTeam && data.teams[selectedTeam] ? selectedTeam : data.teams_order[0];
  }, [data, selectedTeam]);

  const home = data ? data.teams[data.teams_order[0]] : null;
  const away = data ? data.teams[data.teams_order[1]] : null;
  const team = data && activeTeamName ? data.teams[activeTeamName] : null;
  const opponent = data && activeTeamName ? (activeTeamName === data.teams_order[0] ? away : home) : null;
  const isHome = data ? activeTeamName === data.teams_order[0] : true;
  const teamColor = isHome ? XT_COLORS.green : XT_COLORS.red;

  const visibleActions = useMemo(() => {
    if (!team) return [];
    if (layer === 'all') return team.actions;
    return team.actions.filter((a) => a.category === layer);
  }, [team, layer]);

  const activeAction = activeIdx !== null ? (visibleActions[activeIdx] ?? null) : null;

  const padjOption = useMemo<ECOption>(() => {
    if (!data || !home || !away) return {};
    const topRows = [...data.padj_players]
      .sort((a, b) => b.padj_total - a.padj_total)
      .slice(0, 7);
    const labels = topRows.map((r) => `${r.player} (${r.team === home.name ? 'CMR' : 'GUI'})`);
    return {
      grid: { top: 18, right: 42, bottom: 32, left: 158 },
      tooltip: {
        ...xtTooltipBase({ trigger: 'axis', axisPointer: { type: 'shadow' } }),
        formatter: (params: unknown) => {
          const items = Array.isArray(params) ? params : [];
          if (!items.length) return '';
          const idx = (items[0] as { dataIndex?: number }).dataIndex ?? 0;
          const row = topRows[idx];
          if (!row) return '';
          return (
            `<div style="border-bottom:1px solid ${XT_COLORS.hairline};padding-bottom:4px;margin-bottom:5px;font-weight:600;color:${XT_COLORS.heading}">${escapeHtml(row.player)} · ${escapeHtml(row.team)}</div>` +
            `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:${XT_COLORS.muted}">Bruto (ent.+int.+desp.+bloq.)</span><strong>${row.raw_total}</strong></div>` +
            `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:${XT_COLORS.muted}">PAdj (ajustado a 50% pos. rival)</span><strong>${row.padj_total.toFixed(1)}</strong></div>` +
            `<div style="margin-top:4px;color:${XT_COLORS.subtle};font-size:12px">Posesión rival enfrentada: ${row.opp_possession_pct.toFixed(1)}%</div>`
          );
        },
      },
      xAxis: {
        type: 'value',
        max: 18,
        axisLine: { lineStyle: { color: XT_COLORS.hairline } },
        axisTick: { show: false },
        axisLabel: { color: XT_COLORS.muted, fontFamily: XT_FONT_FAMILY, fontSize: 11 },
        splitLine: { lineStyle: { color: XT_COLORS.gridSubtle } },
      },
      yAxis: {
        type: 'category',
        inverse: true,
        data: labels,
        axisLine: { lineStyle: { color: XT_COLORS.hairline } },
        axisTick: { show: false },
        axisLabel: { color: XT_COLORS.body, fontFamily: XT_FONT_FAMILY, fontSize: 11.5 },
      },
      series: [
        {
          name: 'Bruto',
          type: 'bar',
          barMaxWidth: 9,
          animationDuration: 520,
          data: topRows.map((r) => r.raw_total),
          itemStyle: { color: XT_COLORS.sky },
        },
        {
          name: 'PAdj',
          type: 'bar',
          barMaxWidth: 9,
          animationDuration: 520,
          data: topRows.map((r) => ({
            value: r.padj_total,
            itemStyle: { color: r.team === home.name ? XT_COLORS.green : XT_COLORS.red },
          })),
          label: {
            show: true,
            position: 'right',
            distance: 5,
            color: XT_COLORS.heading,
            fontFamily: XT_FONT_FAMILY,
            fontSize: 10.5,
            formatter: (p: unknown) => Number((p as { value?: number }).value ?? 0).toFixed(1),
          },
        },
      ],
    };
  }, [data, home, away]);

  const intervalsOption = useMemo<ECOption>(() => {
    if (!data || !home || !away) return {};
    return {
      grid: { top: 24, right: 16, bottom: 32, left: 42 },
      tooltip: {
        ...xtTooltipBase({ trigger: 'axis', axisPointer: { type: 'shadow' } }),
        formatter: (params: unknown) => {
          const items = Array.isArray(params) ? params : [];
          if (!items.length) return '';
          const idx = (items[0] as { dataIndex?: number }).dataIndex ?? 0;
          const iv = data.ppda_intervals[idx];
          if (!iv) return '';
          const awayTxt = iv.away_ppda !== null ? `${iv.away_ppda.toFixed(1)} (${iv.away_counts})` : `∞ · 0 acc. (${iv.away_counts})`;
          return (
            `<div style="border-bottom:1px solid ${XT_COLORS.hairline};padding-bottom:4px;margin-bottom:5px;font-weight:600;color:${XT_COLORS.heading}">Tramo ${escapeHtml(iv.label)}</div>` +
            `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:${XT_COLORS.green}">${escapeHtml(home.name)}</span><strong>${iv.home_ppda !== null ? iv.home_ppda.toFixed(1) : '—'} (${iv.home_counts})</strong></div>` +
            `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:${XT_COLORS.red}">${escapeHtml(away.name)}</span><strong>${escapeHtml(awayTxt)}</strong></div>`
          );
        },
      },
      xAxis: {
        type: 'category',
        data: data.ppda_intervals.map((iv) => iv.label),
        axisLine: { lineStyle: { color: XT_COLORS.hairline } },
        axisTick: { show: false },
        axisLabel: { color: XT_COLORS.muted, fontFamily: XT_FONT_FAMILY, fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        name: 'PPDA',
        nameTextStyle: { color: XT_COLORS.subtle, fontFamily: XT_FONT_FAMILY, fontSize: 11 },
        axisLine: { lineStyle: { color: XT_COLORS.hairline } },
        axisTick: { show: false },
        axisLabel: { color: XT_COLORS.muted, fontFamily: XT_FONT_FAMILY, fontSize: 11 },
        splitLine: { lineStyle: { color: XT_COLORS.gridSubtle } },
      },
      series: [
        {
          name: home.name,
          type: 'bar',
          barMaxWidth: 16,
          animationDuration: 520,
          data: data.ppda_intervals.map((iv) => iv.home_ppda),
          itemStyle: { color: XT_COLORS.green },
        },
        {
          name: away.name,
          type: 'bar',
          barMaxWidth: 16,
          animationDuration: 520,
          data: data.ppda_intervals.map((iv) => iv.away_ppda),
          itemStyle: { color: XT_COLORS.red },
        },
      ],
    };
  }, [data, home, away]);

  if (error) return <div class="xt-table-empty">{error}</div>;
  if (!data || !home || !away || !team || !opponent) {
    return <div class="xt-table-empty">Cargando mapa defensivo y métricas PPDA / PAdj…</div>;
  }

  const tooltipPos = activeAction
    ? {
        xPct: ((activeAction.x - -3) / 126) * 100,
        yPct: ((activeAction.y - -2) / 84) * 100,
      }
    : { xPct: 50, yPct: 50 };

  const heightDelta = Math.abs(team.avg_defensive_height_x - opponent.avg_defensive_height_x);

  return (
    <div class="xt-viz">
      <div class="xt-toolbar">
        <div class="xt-toolbar__row xt-toolbar__row--lined">
          <div class="xt-toolbar__slot">
            <SegmentedControl<string>
              variant="tabs"
              mode="single"
              label="Equipo sin balón"
              options={[
                { value: home.name, label: `${home.name} (PPDA ${home.ppda.toFixed(2)})`, tone: 'green', entity: home.entity },
                { value: away.name, label: `${away.name} (PPDA ${away.ppda.toFixed(2)})`, tone: 'red', entity: away.entity },
              ]}
              value={activeTeamName}
              onChange={(v) => {
                setSelectedTeam(v);
                setActiveIdx(null);
              }}
            />
          </div>

          <div class="xt-toolbar__slot xt-toolbar__slot--end">
            <SegmentedControl<LayerFilter>
              variant="segmented"
              mode="single"
              label="Capa de acciones defensivas"
              options={[
                { value: 'all', label: 'Todas' },
                { value: 'pressure', label: `Presiones (${team.pressures_count})` },
                { value: 'high_turnover', label: `Recup. altas (${team.high_turnovers})` },
                { value: 'tackle_int', label: 'Ent.+Int.' },
              ]}
              value={layer}
              onChange={(l) => {
                setLayer(l);
                setActiveIdx(null);
              }}
            />
          </div>
        </div>

        <div class="xt-toolbar__sub">
          <span class="xt-toolbar__meta tabular">
            {team.name}: {team.possession_pct.toFixed(1)}% pos. · PPDA {team.ppda.toFixed(2)} ({team.opp_passes_60} pases /{' '}
            {team.def_actions_60} acc.) · Altura x = {team.avg_defensive_height_x.toFixed(1)} (brecha {heightDelta.toFixed(1)}{' '}
            yd vs. {opponent.name}) · Factor PAdj ×{team.padj_factor.toFixed(2)}
          </span>
        </div>
      </div>

      <div class="xt-metric-strip">
        <SplitMetricBar
          metric="PPDA (menor = presión más alta)"
          leftLabel={home.name}
          leftEntity={home.entity}
          leftValue={home.ppda}
          rightLabel={away.name}
          rightEntity={away.entity}
          rightValue={away.ppda}
          format={(v) => v.toFixed(2)}
        />
        <SplitMetricBar
          metric="Altura media defensiva (x en 120×80)"
          leftLabel={home.name}
          leftEntity={home.entity}
          leftValue={home.avg_defensive_height_x}
          rightLabel={away.name}
          rightEntity={away.entity}
          rightValue={away.avg_defensive_height_x}
          format={(v) => `${v.toFixed(1)} yd`}
        />
        <SplitMetricBar
          metric="Acciones defensivas PAdj (vs. brutas)"
          leftLabel={home.name}
          leftEntity={home.entity}
          leftValue={home.padj_def_actions}
          rightLabel={away.name}
          rightEntity={away.entity}
          rightValue={away.padj_def_actions}
          format={(v) => v.toFixed(1)}
        />
      </div>

      <Pitch120x80
        scope="full"
        orientation="horizontal"
        title={
          <>
            <EntityMark id={team.entity} />
            <span>{team.name} · Mapa defensivo y umbral PPDA (x ≥ 48)</span>
          </>
        }
        ariaLabel={`Mapa defensivo de ${team.name} en Camerún 1-1 Guinea`}
        attribution={`${data.source.competition} ${data.source.season} · match_id ${data.source.match_id}`}
        tooltip={
          <ChartTooltip
            visible={activeAction !== null}
            xPct={tooltipPos.xPct}
            yPct={tooltipPos.yPct}
            title={activeAction ? activeAction.player : ''}
            badge={activeAction ? `${activeAction.minute}'` : undefined}
            rows={
              activeAction
                ? [
                    { label: 'Acción', value: activeAction.raw_type },
                    { label: 'Coordenadas', value: `(${activeAction.x}, ${activeAction.y})` },
                    { label: 'Zona PPDA (x ≥ 48)', value: activeAction.in_ppda_zone ? 'Sí (computa)' : 'No' },
                    ...(activeAction.high_turnover
                      ? [{ label: 'Tiro en ≤15 s', value: activeAction.led_to_shot_15s ? 'Sí' : 'No' }]
                      : []),
                  ]
                : []
            }
          />
        }
        overlay={
          <g pointer-events="none" font-family={XT_FONT_FAMILY}>
            <rect
              x={48.8}
              y={1.2}
              width={29.2}
              height={4.6}
              fill={XT_COLORS.canvas}
              fill-opacity="0.88"
              stroke={XT_COLORS.hairline}
              stroke-width="0.7"
              vector-effect="non-scaling-stroke"
            />
            <text x={50} y={4.3} fill={XT_COLORS.amber} font-size="2.1" font-weight="600">
              Umbral PPDA (x = 48)
            </text>

            <rect
              x={80.9}
              y={1.2}
              width={26.5}
              height={4.6}
              fill={XT_COLORS.canvas}
              fill-opacity="0.88"
              stroke={XT_COLORS.hairline}
              stroke-width="0.7"
              vector-effect="non-scaling-stroke"
            />
            <text x={82.1} y={4.3} fill={XT_COLORS.muted} font-size="2.05">
              Recup. altas (x ≥ 80)
            </text>

            <rect
              x={team.avg_defensive_height_x + 1.0}
              y={73.6}
              width={28.5}
              height={4.8}
              fill={XT_COLORS.canvas}
              fill-opacity="0.9"
              stroke={teamColor}
              stroke-width="0.7"
              vector-effect="non-scaling-stroke"
            />
            <text
              x={team.avg_defensive_height_x + 2.2}
              y={76.8}
              fill={teamColor}
              font-size="2.15"
              font-weight="600"
            >
              {team.name} x = {team.avg_defensive_height_x.toFixed(1)}
            </text>

            <rect
              x={Math.max(1.2, opponent.avg_defensive_height_x - 24.5)}
              y={73.6}
              width={23.5}
              height={4.8}
              fill={XT_COLORS.canvas}
              fill-opacity="0.82"
              stroke={XT_COLORS.hairline}
              stroke-width="0.65"
              vector-effect="non-scaling-stroke"
            />
            <text
              x={Math.max(2.2, opponent.avg_defensive_height_x - 23.3)}
              y={76.8}
              fill={XT_COLORS.subtle}
              font-size="1.95"
            >
              {opponent.name} x = {opponent.avg_defensive_height_x.toFixed(1)}
            </text>
          </g>
        }
      >
        {/* Sombreado del dominio PPDA (x >= 48) */}
        <rect
          x={48}
          y={0}
          width={72}
          height={80}
          fill={XT_COLORS.amber}
          fill-opacity="0.045"
          pointer-events="none"
        />
        <line
          x1={48}
          y1={0}
          x2={48}
          y2={80}
          stroke={XT_COLORS.amber}
          stroke-width="1.1"
          stroke-dasharray="5 3"
          opacity="0.82"
          vector-effect="non-scaling-stroke"
          pointer-events="none"
        />
        <line
          x1={80}
          y1={0}
          x2={80}
          y2={80}
          stroke={XT_COLORS.borderStrong}
          stroke-width="0.9"
          stroke-dasharray="3 3"
          opacity="0.7"
          vector-effect="non-scaling-stroke"
          pointer-events="none"
        />

        {/* Línea fantasma comparativa de la altura defensiva del rival */}
        <line
          x1={opponent.avg_defensive_height_x}
          y1={0}
          x2={opponent.avg_defensive_height_x}
          y2={80}
          stroke={XT_COLORS.subtle}
          stroke-width="1"
          stroke-dasharray="2 3"
          opacity="0.65"
          vector-effect="non-scaling-stroke"
          pointer-events="none"
        />

        {/* Línea vertical de altura media defensiva activa */}
        <line
          x1={team.avg_defensive_height_x}
          y1={0}
          x2={team.avg_defensive_height_x}
          y2={80}
          stroke={teamColor}
          stroke-width="1.5"
          opacity="0.92"
          vector-effect="non-scaling-stroke"
          pointer-events="none"
        />

        {visibleActions.map((act, idx) => {
          const isActive = activeIdx === idx;
          if (act.category === 'high_turnover') {
            return (
              <g
                key={`da-${idx}`}
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={() => setActiveIdx(idx)}
                onMouseLeave={() => setActiveIdx(null)}
              >
                {act.led_to_shot_15s && (
                  <circle
                    cx={act.x}
                    cy={act.y}
                    r={2.5}
                    fill="none"
                    stroke={XT_COLORS.heading}
                    stroke-width="1"
                    vector-effect="non-scaling-stroke"
                  />
                )}
                <circle
                  cx={act.x}
                  cy={act.y}
                  r={isActive ? 2.1 : 1.55}
                  fill={XT_COLORS.amber}
                  fill-opacity={isActive ? 1 : 0.88}
                  stroke={XT_COLORS.canvas}
                  stroke-width="0.8"
                  vector-effect="non-scaling-stroke"
                />
              </g>
            );
          }

          if (act.category === 'tackle_int') {
            const sz = isActive ? 2.6 : 1.95;
            return (
              <rect
                key={`da-${idx}`}
                x={act.x - sz / 2}
                y={act.y - sz / 2}
                width={sz}
                height={sz}
                transform={`rotate(45 ${act.x} ${act.y})`}
                fill={teamColor}
                fill-opacity={isActive ? 1 : 0.82}
                stroke={isActive ? XT_COLORS.heading : XT_COLORS.canvas}
                stroke-width="0.8"
                vector-effect="non-scaling-stroke"
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={() => setActiveIdx(idx)}
                onMouseLeave={() => setActiveIdx(null)}
              />
            );
          }

          return (
            <circle
              key={`da-${idx}`}
              cx={act.x}
              cy={act.y}
              r={isActive ? 1.55 : 0.92}
              fill={XT_COLORS.sky}
              fill-opacity={isActive ? 0.95 : 0.34}
              stroke={isActive ? XT_COLORS.heading : XT_COLORS.sky}
              stroke-width={isActive ? '1' : '0.6'}
              vector-effect="non-scaling-stroke"
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => setActiveIdx(idx)}
              onClick={() => setActiveIdx(idx)}
              onMouseLeave={() => setActiveIdx(null)}
            />
          );
        })}
      </Pitch120x80>

      <div class="xt-shot-legend text-sm text-muted">
        <span class="xt-zone-legend__row">
          <span class="xt-swatch" style={{ background: XT_COLORS.sky }} />
          <span>Presión ({team.pressures_count})</span>
        </span>
        <span class="xt-zone-legend__row">
          <span class="xt-swatch" style={{ background: teamColor }} />
          <span>Rombo = entrada / intercepción / falta</span>
        </span>
        <span class="xt-zone-legend__row">
          <span class="xt-swatch" style={{ background: XT_COLORS.amber }} />
          <span>
            Recuperación alta x ≥ 80 ({team.high_turnovers}; aro blanco = tiro ≤15 s: {team.high_turnovers_shot_15s})
          </span>
        </span>
      </div>

      <div class="xt-cap4-pair">
        <VizFrame
          title="Inversión de ranking: Bruto vs. PAdj"
          footerLeft={`Azul = bruto · Verde (CMR ×${home.padj_factor.toFixed(2)}) y Rojo (GUI ×${away.padj_factor.toFixed(2)}) = PAdj`}
          bodyClass="xt-viz-frame__body--chart"
        >
          <EChart
            option={padjOption}
            height={275}
            minHeight={275}
            ariaLabel="Comparación de acciones defensivas brutas versus ajustadas por posesión PAdj"
          />
        </VizFrame>

        <VizFrame
          title="PPDA por tramos de 15 minutos"
          footerLeft="En 15–30' Guinea registró 68 pases rivales y 0 acciones en x ≥ 48 (PPDA indefinido)"
          bodyClass="xt-viz-frame__body--chart"
        >
          <EChart
            option={intervalsOption}
            height={275}
            minHeight={275}
            ariaLabel="Evolución del PPDA por tramos de 15 minutos en Camerún contra Guinea"
          />
        </VizFrame>
      </div>
    </div>
  );
}
