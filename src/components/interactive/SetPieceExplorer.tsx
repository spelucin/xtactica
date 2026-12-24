import { useMemo, useState } from 'preact/hooks';
import { Pitch120x80 } from './Pitch120x80';
import { SegmentedControl } from './SegmentedControl';
import { ChartTooltip } from './ChartTooltip';
import { EntityMark } from './EntityMark';
import { useJsonData } from './useJsonData';
import { VizFrame } from '../charts/VizFrame';
import { EChart } from '../charts/EChart';
import type { ECOption } from '../charts/echartsCore';
import { escapeHtml, XT_COLORS, XT_FONT_FAMILY, xtTooltipBase } from '../charts/xtacticaTheme';
import type { EntityId } from '../../data/entities';

import { withBase } from '../../lib/paths';

interface ChannelStat {
  channel: string;
  shots: number;
  goals: number;
  xg: number;
  xg_per_shot: number;
}

interface CornerProfile {
  profile: string;
  count: number;
  shots: number;
  goals: number;
  xg: number;
  xg_per_100: number;
  shot_rate_pct: number;
}

interface AbpBoxZone {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  deliveries: number;
  shots: number;
  goals: number;
  xg: number;
  xg_per_100_del: number;
}

interface FeaturedTeamSummary {
  name: string;
  entity: EntityId;
  corners: number;
  free_kicks: number;
  throw_ins: number;
  sp_shots: number;
  sp_goals: number;
  sp_xg: number;
}

interface FeaturedSequence {
  id: string;
  team: string;
  minute: number;
  sp_type: 'corner' | 'free_kick' | 'throw_in';
  subtype: string;
  player: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  target_zone: string;
  retained: boolean;
  ended_in_shot: boolean;
  shot_xg: number;
  goal: boolean;
  shot_x: number | null;
  shot_y: number | null;
  shooter: string | null;
}

interface SetPieceDataset {
  source: {
    provider: string;
    competition: string;
    season: string;
    corpus_matches: number;
    match_id: number;
    match_date: string;
    home_team: string;
    away_team: string;
    final_score: string;
  };
  corpus: {
    matches_count: number;
    total_corners: number;
    total_attacking_free_kicks: number;
    total_attacking_throw_ins: number;
    throw_in_retention_pct: number;
    abp_share_of_np_goals_pct: number;
    abp_share_of_np_xg_pct: number;
    raw_play_pattern_abp_goals_pct: number;
    raw_play_pattern_abp_xg_pct: number;
    fk_direct: { shots: number; goals: number; xg: number };
    fk_indirect: { shots: number; goals: number; xg: number };
    channels: ChannelStat[];
    corner_profiles: CornerProfile[];
    box_zones: AbpBoxZone[];
  };
  featured_match: {
    teams_order: string[];
    teams: Record<string, FeaturedTeamSummary>;
    sequences: FeaturedSequence[];
  };
}

type ViewScope = 'corpus' | 'match';
type SpFilter = 'all' | 'corner' | 'free_kick' | 'throw_in';
type TeamScope = 'all' | 'Odisha' | 'Chennaiyin';

const SP_LABEL: Record<FeaturedSequence['sp_type'], string> = {
  corner: 'Córner',
  free_kick: 'Tiro libre',
  throw_in: 'Saque de banda',
};

/**
 * Geometría visual sin solapamientos en último tercio (x: 88..120, y: 0..80):
 * - Área chica: 114..120 × 30..50
 * - Punto de penal: 102..114 × 30..50
 * - Primer palo: 102..120 × 18..30
 * - Segundo palo: 102..120 × 50..62
 * - Frontal / Rechace: 88..102 × 18..62
 * - Flanco / Corto: ambas bandas simétricas (88..120 × 0..18 y 62..80)
 */
const CLEAN_ZONE_RECTS: Record<string, Array<{ x: number; y: number; w: number; h: number }>> = {
  area_chica: [{ x: 114, y: 30, w: 6, h: 20 }],
  punto_penal: [{ x: 102, y: 30, w: 12, h: 20 }],
  primer_palo: [{ x: 102, y: 18, w: 18, h: 12 }],
  segundo_palo: [{ x: 102, y: 50, w: 18, h: 12 }],
  frontal: [{ x: 88, y: 18, w: 14, h: 44 }],
  flanco: [
    { x: 88, y: 0, w: 32, h: 18 },
    { x: 88, y: 62, w: 32, h: 18 },
  ],
};

function arrowHead(x1: number, y1: number, x2: number, y2: number, size = 1.45): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 0.8) return '';
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy;
  const py = ux;
  const bx = x2 - ux * size;
  const by = y2 - uy * size;
  return `${x2.toFixed(2)},${y2.toFixed(2)} ${(bx + px * size * 0.52).toFixed(2)},${(by + py * size * 0.52).toFixed(2)} ${(bx - px * size * 0.52).toFixed(2)},${(by - py * size * 0.52).toFixed(2)}`;
}

export function SetPieceExplorer({
  dataUrl = withBase('/data/cap4-momentos/4-5-balon-parado-abp.json'),
}: {
  dataUrl?: string;
}) {
  const { data, error } = useJsonData<SetPieceDataset>(dataUrl, 'Error cargando datos de balón parado.');
  const [viewScope, setViewScope] = useState<ViewScope>('corpus');
  const [spFilter, setSpFilter] = useState<SpFilter>('all');
  const [teamScope, setTeamScope] = useState<TeamScope>('all');
  const [activeZoneId, setActiveZoneId] = useState<string | null>(null);
  const [activeSeqId, setActiveSeqId] = useState<string | null>(null);

  const visibleSequences = useMemo(() => {
    if (!data) return [];
    return data.featured_match.sequences.filter((seq) => {
      if (spFilter !== 'all' && seq.sp_type !== spFilter) return false;
      if (teamScope !== 'all' && seq.team !== teamScope) return false;
      return true;
    });
  }, [data, spFilter, teamScope]);

  const activeZone = useMemo(
    () => data?.corpus.box_zones.find((z) => z.id === activeZoneId) ?? null,
    [data, activeZoneId]
  );

  const activeSeq = useMemo(
    () => visibleSequences.find((s) => s.id === activeSeqId) ?? null,
    [visibleSequences, activeSeqId]
  );

  const channelsOption = useMemo<ECOption>(() => {
    if (!data) return {};
    const chs = data.corpus.channels;
    const palette = [XT_COLORS.green, XT_COLORS.amber, XT_COLORS.sky, XT_COLORS.teal, XT_COLORS.violet];
    return {
      grid: { top: 18, right: 64, bottom: 32, left: 108 },
      tooltip: {
        ...xtTooltipBase({ trigger: 'axis', axisPointer: { type: 'shadow' } }),
        formatter: (params: unknown) => {
          const items = Array.isArray(params) ? params : [];
          if (!items.length) return '';
          const idx = (items[0] as { dataIndex?: number }).dataIndex ?? 0;
          const row = chs[idx];
          if (!row) return '';
          return (
            `<div style="border-bottom:1px solid ${XT_COLORS.hairline};padding-bottom:4px;margin-bottom:5px;font-weight:600;color:${XT_COLORS.heading}">${escapeHtml(row.channel)}</div>` +
            `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:${XT_COLORS.muted}">xG acumulado</span><strong>${row.xg.toFixed(2)}</strong></div>` +
            `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:${XT_COLORS.muted}">Goles / Remates</span><strong>${row.goals} / ${row.shots}</strong></div>` +
            `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:${XT_COLORS.muted}">xG / remate</span><strong>${row.xg_per_shot.toFixed(3)}</strong></div>`
          );
        },
      },
      xAxis: {
        type: 'value',
        max: 220,
        name: 'xG',
        nameTextStyle: { color: XT_COLORS.subtle, fontFamily: XT_FONT_FAMILY, fontSize: 11 },
        axisLine: { lineStyle: { color: XT_COLORS.hairline } },
        axisTick: { show: false },
        axisLabel: { color: XT_COLORS.muted, fontFamily: XT_FONT_FAMILY, fontSize: 11 },
        splitLine: { lineStyle: { color: XT_COLORS.gridSubtle } },
      },
      yAxis: {
        type: 'category',
        inverse: true,
        data: chs.map((c) => c.channel),
        axisLine: { lineStyle: { color: XT_COLORS.hairline } },
        axisTick: { show: false },
        axisLabel: { color: XT_COLORS.body, fontFamily: XT_FONT_FAMILY, fontSize: 11.5 },
      },
      series: [
        {
          name: 'xG total',
          type: 'bar',
          barMaxWidth: 16,
          animationDuration: 520,
          data: chs.map((c, i) => ({
            value: c.xg,
            itemStyle: { color: palette[i % palette.length] },
          })),
          label: {
            show: true,
            position: 'right',
            distance: 6,
            color: XT_COLORS.muted,
            fontFamily: XT_FONT_FAMILY,
            fontSize: 10.5,
            formatter: (p: unknown) => {
              const idx = (p as { dataIndex?: number }).dataIndex ?? 0;
              const row = chs[idx];
              return row ? `${row.xg.toFixed(1)} (${row.goals}G)` : '';
            },
          },
        },
      ],
    };
  }, [data]);

  const cornerProfileOption = useMemo<ECOption>(() => {
    if (!data) return {};
    const profs = data.corpus.corner_profiles;
    return {
      grid: { top: 26, right: 44, bottom: 32, left: 46 },
      tooltip: {
        ...xtTooltipBase({ trigger: 'axis', axisPointer: { type: 'shadow' } }),
        formatter: (params: unknown) => {
          const items = Array.isArray(params) ? params : [];
          if (!items.length) return '';
          const idx = (items[0] as { dataIndex?: number }).dataIndex ?? 0;
          const p = profs[idx];
          if (!p) return '';
          return (
            `<div style="border-bottom:1px solid ${XT_COLORS.hairline};padding-bottom:4px;margin-bottom:5px;font-weight:600;color:${XT_COLORS.heading}">${escapeHtml(p.profile)} (n = ${p.count})</div>` +
            `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:${XT_COLORS.muted}">xG / 100 córners</span><strong>${p.xg_per_100.toFixed(2)}</strong></div>` +
            `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:${XT_COLORS.muted}">Tasa de remate ≤12 s</span><strong>${p.shot_rate_pct.toFixed(1)}%</strong></div>` +
            `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:${XT_COLORS.muted}">Goles / xG total</span><strong>${p.goals} (${p.xg.toFixed(2)} xG)</strong></div>`
          );
        },
      },
      xAxis: {
        type: 'category',
        data: profs.map((p) => p.profile.replace(' (Inswinger)', '').replace(' (Outswinger)', '')),
        axisLine: { lineStyle: { color: XT_COLORS.hairline } },
        axisTick: { show: false },
        axisLabel: { color: XT_COLORS.body, fontFamily: XT_FONT_FAMILY, fontSize: 11.5 },
      },
      yAxis: [
        {
          type: 'value',
          name: 'xG/100',
          max: 5,
          nameTextStyle: { color: XT_COLORS.subtle, fontFamily: XT_FONT_FAMILY, fontSize: 11 },
          axisLine: { lineStyle: { color: XT_COLORS.hairline } },
          axisTick: { show: false },
          axisLabel: { color: XT_COLORS.muted, fontFamily: XT_FONT_FAMILY, fontSize: 11 },
          splitLine: { lineStyle: { color: XT_COLORS.gridSubtle } },
        },
        {
          type: 'value',
          name: '% remate',
          min: 0,
          max: 60,
          nameTextStyle: { color: XT_COLORS.subtle, fontFamily: XT_FONT_FAMILY, fontSize: 11 },
          axisLine: { lineStyle: { color: XT_COLORS.hairline } },
          axisTick: { show: false },
          axisLabel: { color: XT_COLORS.muted, fontFamily: XT_FONT_FAMILY, fontSize: 11, formatter: '{value}%' },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: 'xG / 100 córners',
          type: 'bar',
          barMaxWidth: 20,
          animationDuration: 520,
          data: profs.map((p) => p.xg_per_100),
          itemStyle: { color: XT_COLORS.amber },
          label: {
            show: true,
            position: 'top',
            color: XT_COLORS.amber,
            fontFamily: XT_FONT_FAMILY,
            fontSize: 10.5,
            formatter: (p: unknown) => Number((p as { value?: number }).value ?? 0).toFixed(2),
          },
        },
        {
          name: 'Tasa de remate %',
          type: 'bar',
          yAxisIndex: 1,
          barMaxWidth: 20,
          animationDuration: 520,
          data: profs.map((p) => p.shot_rate_pct),
          itemStyle: { color: XT_COLORS.sky },
          label: {
            show: true,
            position: 'top',
            color: XT_COLORS.sky,
            fontFamily: XT_FONT_FAMILY,
            fontSize: 10.5,
            formatter: (p: unknown) => `${Number((p as { value?: number }).value ?? 0).toFixed(0)}%`,
          },
        },
      ],
    };
  }, [data]);

  if (error) return <div class="xt-table-empty">{error}</div>;
  if (!data) {
    return <div class="xt-table-empty">Cargando corpus ABP (115 partidos) y secuencias destacadas…</div>;
  }

  const maxZoneXg = Math.max(1, ...data.corpus.box_zones.map((z) => z.xg));
  const odisha = data.featured_match.teams['Odisha'];
  const chennaiyin = data.featured_match.teams['Chennaiyin'];

  // Final-third horizontal viewBox is `76 -2 47 84`
  const toFinalThirdPct = (x: number, y: number) => ({
    xPct: ((x - 76) / 47) * 100,
    yPct: ((y - -2) / 84) * 100,
  });

  const activeZoneAnchor = activeZone
    ? (() => {
        const first = CLEAN_ZONE_RECTS[activeZone.id]?.[0];
        return first
          ? toFinalThirdPct(first.x + first.w / 2, first.y + first.h / 2)
          : toFinalThirdPct(activeZone.x + activeZone.w / 2, activeZone.y + activeZone.h / 2);
      })()
    : { xPct: 50, yPct: 50 };

  const tooltipNode =
    viewScope === 'corpus' && activeZone ? (
      <ChartTooltip
        visible
        xPct={activeZoneAnchor.xPct}
        yPct={activeZoneAnchor.yPct}
        title={activeZone.label}
        badge={`${data.corpus.matches_count} PJ · ISL`}
        rows={[
          { label: 'Envíos (córner + TL)', value: activeZone.deliveries.toLocaleString('es-ES') },
          { label: 'Remates generados ≤12 s', value: String(activeZone.shots) },
          { label: 'Goles convertidos', value: String(activeZone.goals) },
          { label: 'xG acumulado', value: activeZone.xg.toFixed(2) },
          { label: 'Eficiencia (xG / 100 env.)', value: activeZone.xg_per_100_del.toFixed(2) },
        ]}
      />
    ) : viewScope === 'match' && activeSeq ? (
      <ChartTooltip
        visible
        {...toFinalThirdPct(activeSeq.x2, activeSeq.y2)}
        title={`${activeSeq.player} · ${SP_LABEL[activeSeq.sp_type]}`}
        badge={`${activeSeq.minute}' · ${activeSeq.team}`}
        rows={[
          { label: 'Perfil / subtipo', value: activeSeq.subtype },
          { label: 'Zona de recepción', value: activeSeq.target_zone },
          { label: 'Primer contacto retenido', value: activeSeq.retained ? 'Sí' : 'No' },
          ...(activeSeq.ended_in_shot
            ? [
                {
                  label: activeSeq.goal ? 'Gol ABP' : 'Remate generado',
                  value: `${activeSeq.shooter ?? ''} (${activeSeq.shot_xg.toFixed(3)} xG)`,
                },
              ]
            : []),
        ]}
      />
    ) : null;

  return (
    <div class="xt-viz">
      <div class="xt-toolbar">
        <div class="xt-toolbar__row xt-toolbar__row--lined">
          <div class="xt-toolbar__slot">
            <SegmentedControl<ViewScope>
              variant="tabs"
              mode="single"
              label="Nivel de observación ABP"
              options={[
                { value: 'corpus', label: `Corpus ISL (${data.corpus.matches_count} PJ)` },
                { value: 'match', label: 'Partido: Odisha 2–2 Chennaiyin' },
              ]}
              value={viewScope}
              onChange={(v) => {
                setViewScope(v);
                setActiveZoneId(null);
                setActiveSeqId(null);
              }}
            />
          </div>

          <div class="xt-toolbar__slot xt-toolbar__slot--end">
            <SegmentedControl<SpFilter>
              variant="segmented"
              mode="single"
              label="Filtrar acción a balón parado"
              options={[
                { value: 'all', label: viewScope === 'corpus' ? 'Mapa de zonas' : 'Todos ABP' },
                { value: 'corner', label: 'Córners' },
                { value: 'free_kick', label: 'Tiros libres' },
                { value: 'throw_in', label: 'Saques banda' },
              ]}
              value={spFilter}
              onChange={(f) => {
                setSpFilter(f);
                setActiveSeqId(null);
              }}
            />
          </div>
        </div>

        <div class="xt-toolbar__sub">
          {viewScope === 'match' ? (
            <>
              <SegmentedControl<TeamScope>
                variant="segmented"
                mode="single"
                label="Filtrar equipo del partido destacado"
                options={[
                  { value: 'all', label: 'Ambos' },
                  { value: 'Odisha', label: 'Odisha', tone: 'green', entity: 'odisha' },
                  { value: 'Chennaiyin', label: 'Chennaiyin', tone: 'red', entity: 'chennaiyin' },
                ]}
                value={teamScope}
                onChange={(t) => {
                  setTeamScope(t);
                  setActiveSeqId(null);
                }}
              />
              <span class="xt-toolbar__meta tabular">{visibleSequences.length} envíos ABP en tercio final</span>
            </>
          ) : (
            <span class="xt-toolbar__meta tabular">
              {data.corpus.total_corners.toLocaleString('es-ES')} córners ·{' '}
              {data.corpus.total_attacking_free_kicks.toLocaleString('es-ES')} tiros libres ·{' '}
              {data.corpus.total_attacking_throw_ins.toLocaleString('es-ES')} saques ofensivos (
              {data.corpus.throw_in_retention_pct.toFixed(1)}% retención)
            </span>
          )}
        </div>
      </div>

      {/* Cinta de control metodológico en Corpus vs. KPIs del partido destacado */}
      {viewScope === 'corpus' ? (
        <div class="xt-abp-trap-strip tabular">
          <div class="xt-abp-trap-cell">
            <span class="xt-cap4-kpi__label">Atribución directa estricta (≤12 s)</span>
            <div class="xt-abp-trap-bar">
              <div
                class="xt-abp-trap-bar__fill xt-abp-trap-bar__fill--clean"
                style={{ width: `${data.corpus.abp_share_of_np_goals_pct}%` }}
              />
            </div>
            <span class="xt-cap4-kpi__sub">
              <strong>{data.corpus.abp_share_of_np_goals_pct.toFixed(1)}%</strong> goles sin penal ·{' '}
              <strong>{data.corpus.abp_share_of_np_xg_pct.toFixed(1)}%</strong> npxG
            </span>
          </div>
          <div class="xt-abp-trap-cell">
            <span class="xt-cap4-kpi__label">Trampa play_pattern bruto (sin corte temporal)</span>
            <div class="xt-abp-trap-bar">
              <div
                class="xt-abp-trap-bar__fill xt-abp-trap-bar__fill--raw"
                style={{ width: `${data.corpus.raw_play_pattern_abp_goals_pct}%` }}
              />
            </div>
            <span class="xt-cap4-kpi__sub">
              Infla a <strong>{data.corpus.raw_play_pattern_abp_goals_pct.toFixed(1)}%</strong> goles ·{' '}
              <strong>{data.corpus.raw_play_pattern_abp_xg_pct.toFixed(1)}%</strong> npxG (+
              {(data.corpus.raw_play_pattern_abp_goals_pct - data.corpus.abp_share_of_np_goals_pct).toFixed(1)} pp)
            </span>
          </div>
        </div>
      ) : (
        odisha &&
        chennaiyin && (
          <div class="xt-cap4-kpi-grid tabular">
            <div class="xt-cap4-kpi">
              <span class="xt-cap4-kpi__label">
                <EntityMark id="odisha" /> Odisha · Envíos ABP
              </span>
              <strong class="xt-cap4-kpi__val">
                {odisha.corners} C · {odisha.free_kicks} TL · {odisha.throw_ins} SB
              </strong>
              <span class="xt-cap4-kpi__sub">
                {odisha.sp_shots} remates · {odisha.sp_goals} goles · {odisha.sp_xg.toFixed(2)} xG ABP
              </span>
            </div>
            <div class="xt-cap4-kpi">
              <span class="xt-cap4-kpi__label">
                <EntityMark id="chennaiyin" /> Chennaiyin · Envíos ABP
              </span>
              <strong class="xt-cap4-kpi__val">
                {chennaiyin.corners} C · {chennaiyin.free_kicks} TL · {chennaiyin.throw_ins} SB
              </strong>
              <span class="xt-cap4-kpi__sub">
                {chennaiyin.sp_shots} remates · {chennaiyin.sp_goals} gol · {chennaiyin.sp_xg.toFixed(2)} xG ABP
              </span>
            </div>
            <div class="xt-cap4-kpi">
              <span class="xt-cap4-kpi__label">TL directos vs. indirectos (ISL)</span>
              <strong class="xt-cap4-kpi__val">
                {data.corpus.fk_direct.goals} vs. {data.corpus.fk_indirect.goals} goles
              </strong>
              <span class="xt-cap4-kpi__sub">
                {data.corpus.fk_direct.xg.toFixed(1)} vs. {data.corpus.fk_indirect.xg.toFixed(1)} xG en 115 PJ
              </span>
            </div>
            <div class="xt-cap4-kpi">
              <span class="xt-cap4-kpi__label">Retención en saques (x ≥ 70)</span>
              <strong class="xt-cap4-kpi__val">{data.corpus.throw_in_retention_pct.toFixed(1)}%</strong>
              <span class="xt-cap4-kpi__sub">2,538 saques ofensivos en 115 PJ</span>
            </div>
          </div>
        )
      )}

      <Pitch120x80
        scope="final-third"
        orientation="horizontal"
        title={
          viewScope === 'corpus' ? (
            <span>
              Último tercio (x ≥ 80) · Concentración de xG por microzona ABP ({data.corpus.matches_count} PJ · ISL)
            </span>
          ) : (
            <>
              <EntityMark id="odisha" />
              <span>Odisha 2–2</span>
              <EntityMark id="chennaiyin" />
              <span>Chennaiyin · Trayectorias y remates ABP</span>
            </>
          )
        }
        ariaLabel="Explorador de balón parado en el último tercio StatsBomb 120 por 80"
        attribution={
          viewScope === 'corpus'
            ? `${data.source.competition} ${data.source.season} · ${data.corpus.matches_count} partidos`
            : `${data.source.competition} ${data.source.season} · match_id ${data.source.match_id}`
        }
        tooltip={tooltipNode}
      >
        {viewScope === 'corpus' && spFilter === 'throw_in' && (
          <g pointer-events="none">
            <rect
              x={80}
              y={0}
              width={40}
              height={18}
              fill={XT_COLORS.teal}
              fill-opacity="0.22"
              stroke={XT_COLORS.teal}
              stroke-width="1"
              vector-effect="non-scaling-stroke"
            />
            <rect
              x={80}
              y={62}
              width={40}
              height={18}
              fill={XT_COLORS.teal}
              fill-opacity="0.22"
              stroke={XT_COLORS.teal}
              stroke-width="1"
              vector-effect="non-scaling-stroke"
            />
            <text
              x={100}
              y={8.2}
              text-anchor="middle"
              fill={XT_COLORS.heading}
              font-size="2.1"
              font-weight="600"
              font-family={XT_FONT_FAMILY}
            >
              Saques ofensivos (x ≥ 70)
            </text>
            <text
              x={100}
              y={11.5}
              text-anchor="middle"
              fill={XT_COLORS.body}
              font-size="1.95"
              font-family={XT_FONT_FAMILY}
            >
              {data.corpus.throw_in_retention_pct.toFixed(1)}% retención al 1.er contacto
            </text>
            <text
              x={100}
              y={69.8}
              text-anchor="middle"
              fill={XT_COLORS.heading}
              font-size="2.1"
              font-weight="600"
              font-family={XT_FONT_FAMILY}
            >
              2,538 saques · 18 goles directos
            </text>
            <text
              x={100}
              y={73.1}
              text-anchor="middle"
              fill={XT_COLORS.body}
              font-size="1.95"
              font-family={XT_FONT_FAMILY}
            >
              16.12 xG en ventana directa ≤10 s
            </text>
          </g>
        )}

        {viewScope === 'corpus' &&
          spFilter !== 'throw_in' &&
          data.corpus.box_zones.map((z) => {
            const rects = CLEAN_ZONE_RECTS[z.id] ?? [{ x: z.x, y: z.y, w: z.w, h: z.h }];
            const ratio = z.xg / maxZoneXg;
            const isActive = activeZoneId === z.id;
            const tone =
              z.id === 'area_chica'
                ? XT_COLORS.red
                : z.id === 'punto_penal'
                  ? XT_COLORS.amber
                  : z.id === 'primer_palo' || z.id === 'segundo_palo'
                    ? XT_COLORS.sky
                    : XT_COLORS.teal;
            const primary = rects[0];
            const cx = primary.x + primary.w / 2;
            const cy = primary.y + primary.h / 2;

            return (
              <g
                key={z.id}
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => setActiveZoneId(z.id)}
                onClick={() => setActiveZoneId(z.id)}
                onMouseLeave={() => setActiveZoneId(null)}
              >
                {rects.map((r, rIdx) => (
                  <rect
                    key={`${z.id}-r-${rIdx}`}
                    x={r.x}
                    y={r.y}
                    width={r.w}
                    height={r.h}
                    fill={tone}
                    fill-opacity={0.14 + ratio * 0.44}
                    stroke={isActive ? XT_COLORS.heading : tone}
                    stroke-width={isActive ? '1.35' : '0.8'}
                    vector-effect="non-scaling-stroke"
                  />
                ))}

                {z.id === 'area_chica' ? (
                  <g pointer-events="none" font-family={XT_FONT_FAMILY} text-anchor="middle">
                    <text x={cx} y={cy - 3.2} fill={XT_COLORS.heading} font-size="1.75" font-weight="700">
                      6 yd
                    </text>
                    <text x={cx} y={cy + 0.3} fill={XT_COLORS.heading} font-size="1.65" font-weight="600">
                      {z.xg.toFixed(1)}
                    </text>
                    <text x={cx} y={cy + 3.4} fill={XT_COLORS.body} font-size="1.5">
                      {z.goals}G
                    </text>
                  </g>
                ) : (
                  <g pointer-events="none" font-family={XT_FONT_FAMILY} text-anchor="middle">
                    <text x={cx} y={cy - 1.1} fill={XT_COLORS.heading} font-size="1.95" font-weight="600">
                      {z.label}
                    </text>
                    <text x={cx} y={cy + 1.8} fill={XT_COLORS.body} font-size="1.8">
                      {z.xg.toFixed(1)} xG · {z.goals}G
                    </text>
                  </g>
                )}

                {z.id === 'flanco' && rects[1] && (
                  <text
                    x={rects[1].x + rects[1].w / 2}
                    y={rects[1].y + rects[1].h / 2 + 0.6}
                    text-anchor="middle"
                    fill={XT_COLORS.muted}
                    font-size="1.8"
                    font-family={XT_FONT_FAMILY}
                    pointer-events="none"
                  >
                    Flanco / Corto (simétrico)
                  </text>
                )}
              </g>
            );
          })}

        {viewScope === 'match' &&
          visibleSequences.map((seq) => {
            const isHome = seq.team === 'Odisha';
            const col = seq.ended_in_shot ? XT_COLORS.amber : isHome ? XT_COLORS.green : XT_COLORS.red;
            const isActive = activeSeqId === seq.id;
            const dim = activeSeqId !== null && !isActive;
            const x1 = Math.max(77, seq.x1);
            const head = arrowHead(x1, seq.y1, seq.x2, seq.y2, isActive ? 1.85 : 1.35);
            return (
              <g
                key={seq.id}
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => setActiveSeqId(seq.id)}
                onClick={() => setActiveSeqId(seq.id)}
                onMouseLeave={() => setActiveSeqId(null)}
              >
                <line
                  x1={x1}
                  y1={seq.y1}
                  x2={seq.x2}
                  y2={seq.y2}
                  stroke={col}
                  stroke-width={isActive ? '2.15' : seq.ended_in_shot ? '1.55' : '1'}
                  stroke-dasharray={seq.sp_type === 'throw_in' ? '3 2.5' : undefined}
                  opacity={dim ? 0.16 : isActive ? 1 : seq.ended_in_shot ? 0.96 : 0.48}
                  vector-effect="non-scaling-stroke"
                />
                {head && (
                  <polygon points={head} fill={col} opacity={dim ? 0.16 : isActive || seq.ended_in_shot ? 1 : 0.6} />
                )}
                <circle
                  cx={seq.x2}
                  cy={seq.y2}
                  r={isActive ? 1.3 : 0.85}
                  fill={col}
                  opacity={dim ? 0.16 : isActive || seq.ended_in_shot ? 1 : 0.65}
                />
                {seq.ended_in_shot && seq.shot_x !== null && seq.shot_y !== null && (
                  <>
                    <line
                      x1={seq.x2}
                      y1={seq.y2}
                      x2={seq.shot_x}
                      y2={seq.shot_y}
                      stroke={XT_COLORS.heading}
                      stroke-width="0.9"
                      stroke-dasharray="2 2"
                      opacity={dim ? 0.2 : 1}
                      vector-effect="non-scaling-stroke"
                    />
                    <circle
                      cx={seq.shot_x}
                      cy={seq.shot_y}
                      r={1.4 + Math.sqrt(Math.max(seq.shot_xg, 0.02)) * 2.1}
                      fill={seq.goal ? XT_COLORS.amber : col}
                      fill-opacity={dim ? 0.2 : 0.9}
                      stroke={XT_COLORS.heading}
                      stroke-width={seq.goal ? '1.4' : '0.9'}
                      vector-effect="non-scaling-stroke"
                    />
                  </>
                )}
              </g>
            );
          })}
      </Pitch120x80>

      <div class="xt-shot-legend text-sm text-muted">
        {viewScope === 'corpus' ? (
          <span class="xt-zone-legend__row">
            <span>
              Partición limpia sin solapamientos: pasa sobre cada zona para ver envíos, remates ≤12 s, goles y xG/100.
            </span>
          </span>
        ) : (
          <>
            <span class="xt-zone-legend__row">
              <EntityMark id="odisha" />
              <span class="xt-swatch xt-swatch--green" />
              <span>Odisha</span>
            </span>
            <span class="xt-zone-legend__row">
              <EntityMark id="chennaiyin" />
              <span class="xt-swatch xt-swatch--red" />
              <span>Chennaiyin</span>
            </span>
            <span class="xt-zone-legend__row">
              <span class="xt-swatch" style={{ background: XT_COLORS.amber }} />
              <span>Ámbar = derivó en remate ≤12 s · Trazo discontinuo = saque de banda</span>
            </span>
          </>
        )}
      </div>

      <div class="xt-cap4-pair">
        <VizFrame
          title="Distribución de xG por canal (ISL 2021/22 · 115 PJ)"
          footerLeft="Atribución directa estricta (≤12 s tras córner/TL, ≤10 s tras saque)"
          bodyClass="xt-viz-frame__body--chart"
        >
          <EChart
            option={channelsOption}
            height={255}
            minHeight={255}
            ariaLabel="Distribución de xG entre juego abierto, córner, tiro libre, saque de banda y penal en ISL 2021-22"
          />
        </VizFrame>

        <VizFrame
          title={`Perfil de ejecución de córners (n = ${data.corpus.total_corners.toLocaleString('es-ES')})`}
          footerLeft="Ámbar = xG por 100 córners · Azul = tasa de remate ≤12 s (%)"
          bodyClass="xt-viz-frame__body--chart"
        >
          <EChart
            option={cornerProfileOption}
            height={255}
            minHeight={255}
            ariaLabel="Comparación de eficiencia entre córners cerrados, abiertos y en corto en 115 partidos"
          />
        </VizFrame>
      </div>
    </div>
  );
}
