import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ECharts, ECElementEvent } from 'echarts/core';
import { EChart } from '../charts/EChart';
import { VizFrame } from '../charts/VizFrame';
import type { ECOption } from '../charts/echartsCore';
import { escapeHtml, XT_COLORS, XT_FONT_FAMILY, XT_PALETTE, xtTooltipBase } from '../charts/xtacticaTheme';
import { ChartTooltip } from './ChartTooltip';
import { EntityMark } from './EntityMark';
import { PhaseLayerToggle } from './PhaseLayerToggle';
import { PlayerPortrait } from './PlayerPortrait';
import { LineGlyph, RoleGlyph } from '../icons/TacticalIcons';
import { PITCH } from './pitchMath';
import { useJsonData } from './useJsonData';
import { formatRawMetric, kdeCellColor, type PosGroup, type RoleEntry, type RolesDossierDataset } from './roleTypes';

import { withBase } from '../../lib/paths';

export interface RoleTaxonomyStageProps {
  dataUrl?: string;
}

interface LineBlueprint {
  pos: PosGroup;
  title: string;
  labelShort: string;
  /** Rango longitudinal representativo (0..100%) para la micro-barra de línea en la cinta superior */
  bandStartPct: number;
  bandWidthPct: number;
  spatialAxis: string;
  functionalAxis: string;
  signatureMetric: (r: RoleEntry) => string;
}

const LINE_BLUEPRINTS: LineBlueprint[] = [
  {
    pos: 'GK',
    title: 'Arqueros',
    labelShort: 'Arqueros',
    bandStartPct: 2,
    bandWidthPct: 16,
    spatialAxis: 'Altura de acción (mediana x) y salidas fuera del área (x > 18)',
    functionalAxis: 'Distribución corta (<25 yd) frente a atajada sobre línea de gol',
    signatureMetric: (r) => `${r.metrics_p90.sweeper_actions_p90.toFixed(2)} fuera área`,
  },
  {
    pos: 'CB',
    title: 'Defensas centrales',
    labelShort: 'Centrales',
    bandStartPct: 18,
    bandWidthPct: 18,
    spatialAxis: 'Altura con balón y eje central frente a half-space exterior',
    functionalAxis: 'Pases progresivos vs. conducciones vs. despejes y duelos aéreos',
    signatureMetric: (r) =>
      r.role_id === 'cb-stopper'
        ? `${r.metrics_p90.clearances_blocks_p90.toFixed(2)} desp./bloq.`
        : r.role_id === 'cb-wide-carrying'
          ? `${r.metrics_p90.progressive_carries_p90.toFixed(2)} cond. prog.`
          : `${r.metrics_p90.progressive_passes_p90.toFixed(2)} pases prog.`,
  },
  {
    pos: 'FB',
    title: 'Laterales y carrileros',
    labelShort: 'Laterales',
    bandStartPct: 28,
    bandWidthPct: 28,
    spatialAxis: '% Toques interiores vs. banda exterior y toques en último tercio',
    functionalAxis: 'Centros / entradas al área frente a vigilancia defensiva',
    signatureMetric: (r) =>
      r.role_id === 'fb-stay-at-home'
        ? `${r.metrics_p90.defensive_actions_p90.toFixed(1)} acc. def.`
        : `${r.metrics_p90.interior_touch_pct.toFixed(1)}% interior`,
  },
  {
    pos: 'MF',
    title: 'Mediocampistas',
    labelShort: 'Medios',
    bandStartPct: 40,
    bandWidthPct: 26,
    spatialAxis: 'Altura longitudinal y volumen de toques en Zona 14 + área',
    functionalAxis: 'Pases progresivos, conducciones, xA y trabajo defensivo p90',
    signatureMetric: (r) =>
      r.role_id === 'mf-classic-10'
        ? `${r.metrics_p90.xa_p90.toFixed(3)} xA p90`
        : r.role_id === 'mf-mezzala'
          ? `${r.metrics_p90.zone14_box_touches_p90.toFixed(1)} Z14+área`
          : r.role_id === 'mf-regista'
            ? `${r.metrics_p90.progressive_passes_p90.toFixed(2)} pases prog.`
            : `med. x = ${r.spatial_summary.on_ball.median_x.toFixed(1)}`,
  },
  {
    pos: 'W',
    title: 'Extremos (izq. y der.)',
    labelShort: 'Extremos',
    bandStartPct: 60,
    bandWidthPct: 28,
    spatialAxis: 'Amplitud |y − 40| y costado (banda izq. y < 18, der. y > 62, half-spaces)',
    functionalAxis: 'Regates 1v1 y amplitud frente a npxG, xA y creación interior',
    signatureMetric: (r) => {
      const y = r.spatial_summary.on_ball.median_y.toFixed(0);
      if (r.role_id === 'w-rw-playmaker') {
        return `y=${y} · ${r.metrics_p90.npxg_p90.toFixed(2)} npxG · ${r.metrics_p90.xa_p90.toFixed(2)} xA`;
      }
      if (r.role_id === 'w-rw-inverted') {
        return `y=${y} · ${r.metrics_p90.xa_p90.toFixed(2)} xA · ${r.metrics_p90.non_pen_shots_p90.toFixed(1)} tiros`;
      }
      if (r.role_id === 'w-rw-touchline') {
        return `y=${y} · ${r.metrics_p90.avg_width_from_center.toFixed(1)} yd · ${r.metrics_p90.xa_p90.toFixed(2)} xA`;
      }
      return `y=${y} · ${r.metrics_p90.avg_width_from_center.toFixed(1)} yd · ${r.metrics_p90.dribbles_attempted_p90.toFixed(2)} reg.`;
    },
  },
  {
    pos: 'ST',
    title: 'Delanteros centro',
    labelShort: 'Delanteros',
    bandStartPct: 74,
    bandWidthPct: 24,
    spatialAxis: '% Toques dentro del área rival frente a toques en tercio medio',
    functionalAxis: 'npxG / tiro frente a juego aéreo y creación (pases prog. + xA)',
    signatureMetric: (r) =>
      r.role_id === 'st-target-man'
        ? `${r.metrics_p90.aerial_duels_p90.toFixed(2)} aéreos p90`
        : r.role_id === 'st-false-9'
          ? `${r.metrics_p90.middle_third_touches_p90.toFixed(1)} 1/3 medio`
          : `${r.metrics_p90.box_touch_share_pct.toFixed(1)}% en área`,
  },
];

/** Paleta mineral táctica oficial de 5 tonos (BRAND.md) para distinguir hasta 5 arquetipos */
const SERIES_COLORS = XT_PALETTE.archetypes;

interface DotDatum {
  value: [number, number];
  roleId: string;
  playerName: string;
  roleShort: string;
  axisLabel: string;
  percentile: number;
  rawStr: string;
  medianStr: string;
  color: string;
}

function CompactKdeStrip({
  role,
  phase,
  accentColor,
  signature,
  isFocused,
  isDimmed,
  onEnter,
  onLeave,
  onClick,
}: {
  role: RoleEntry;
  phase: 'on_ball' | 'off_ball';
  accentColor: string;
  signature: string;
  isFocused: boolean;
  isDimmed: boolean;
  onEnter: () => void;
  onLeave: () => void;
  onClick: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const spatial = phase === 'on_ball' ? role.spatial_summary.on_ball : role.spatial_summary.off_ball;
  const tone: 'green' | 'red' = phase === 'on_ball' ? 'green' : 'red';
  const grid = spatial.kde_grid;
  const rows = grid.length || 20;
  const cols = grid[0]?.length || 30;
  const cellW = 120 / cols;
  const cellH = 80 / rows;

  return (
    <button
      type="button"
      class={`xt-tax-row${isFocused ? ' is-focused' : ''}${isDimmed ? ' is-dimmed' : ''}`}
      style={{ '--row-accent': accentColor } as Record<string, string>}
      onMouseEnter={() => {
        setHovered(true);
        onEnter();
      }}
      onMouseLeave={() => {
        setHovered(false);
        onLeave();
      }}
      onFocus={() => {
        setHovered(true);
        onEnter();
      }}
      onBlur={() => {
        setHovered(false);
        onLeave();
      }}
      onClick={onClick}
    >
      <div class="xt-tax-row__info">
        <div class="xt-tax-row__top">
          <PlayerPortrait roleId={role.role_id} name={role.player_name} posGroup={role.pos_group} size="sm" />
          <div class="xt-tax-row__id">
            <span class="xt-tax-row__role">
              <span class="xt-tax-row__dot" style={{ backgroundColor: accentColor }} aria-hidden="true" />
              <RoleGlyph roleId={role.role_id} size={14} />
              <span>{role.role_short}</span>
            </span>
            <span class="xt-tax-row__player">
              <EntityMark id={role.entity} />
              <span>{role.player_name}</span>
            </span>
          </div>
        </div>
        <div class="xt-tax-row__meta tabular">
          <span>Med. ({spatial.median_x.toFixed(0)}, {spatial.median_y.toFixed(0)})</span>
          <strong style={{ color: accentColor }}>{signature}</strong>
        </div>
      </div>

      <div class="xt-tax-row__pitch">
        <svg
          viewBox="-1 -1 122 82"
          class="xt-tax-row__svg"
          role="img"
          aria-label={`Silueta KDE 120 por 80 de ${role.player_name} (${role.role_short})`}
        >
          <rect x={0} y={0} width={PITCH.LENGTH} height={PITCH.WIDTH} fill="#0D120F" />
          <g pointer-events="none">
            {grid.map((rowVals, rIdx) =>
              rowVals.map((val, cIdx) => {
                const fill = kdeCellColor(val, tone);
                if (fill === 'transparent') return null;
                return (
                  <rect
                    key={`${rIdx}-${cIdx}`}
                    x={cIdx * cellW}
                    y={rIdx * cellH}
                    width={cellW + 0.14}
                    height={cellH + 0.14}
                    fill={fill}
                  />
                );
              })
            )}
          </g>
          <g stroke="#4A584F" stroke-width="0.7" fill="none" opacity="0.8" pointer-events="none">
            <rect x={0} y={0} width={120} height={80} stroke="#6D7A71" vector-effect="non-scaling-stroke" />
            <line x1={60} y1={0} x2={60} y2={80} vector-effect="non-scaling-stroke" />
            <circle cx={60} cy={40} r={10} vector-effect="non-scaling-stroke" />
            <rect x={0} y={18} width={18} height={44} vector-effect="non-scaling-stroke" />
            <rect x={102} y={18} width={18} height={44} vector-effect="non-scaling-stroke" />
          </g>
          <circle
            cx={spatial.median_x}
            cy={spatial.median_y}
            r={2.2}
            fill={accentColor}
            stroke="#EEF2EE"
            stroke-width="0.95"
            vector-effect="non-scaling-stroke"
          />
        </svg>
      </div>

      <ChartTooltip
        visible={hovered}
        xPct={36}
        yPct={50}
        title={role.player_name}
        badge={role.role_short}
        rows={[
          { label: 'Equipo', value: `${role.team} · ${Math.round(role.minutes_played)}'` },
          { label: 'Competición', value: role.competition },
          {
            label: 'Mediana / Dispersión',
            value: `(${spatial.median_x.toFixed(1)}, ${spatial.median_y.toFixed(1)}) · ±${spatial.std_x.toFixed(0)}, ±${spatial.std_y.toFixed(0)}`,
          },
          { label: 'Rasgo clave', value: signature },
        ]}
      />
    </button>
  );
}

/**
 * Interfaz 2 (Ficha 3.2): Banco de clasificación por líneas.
 * - Cinta superior táctica (GK → ST) ordenada de arco propio a arco rival.
 * - Izquierda: gráfico Cleveland Dot-Plot en ECharts mostrando la separación real
 *   entre arquetipos en los 6 ejes clasificatorios (con mediana P50 y rango).
 * - Derecha: siluetas espaciales KDE 120×80 con retrato, sincronizadas bidireccionalmente.
 */
export function RoleTaxonomyStage({
  dataUrl = withBase('/data/cap3-roles/roles_dossier.json'),
}: RoleTaxonomyStageProps) {
  const { data, error } = useJsonData<RolesDossierDataset>(dataUrl, 'Error cargando taxonomía.');
  const [selectedPos, setSelectedPos] = useState<PosGroup>('MF');
  const [phase, setPhase] = useState<'on_ball' | 'off_ball'>('on_ball');
  const [focusedRoleId, setFocusedRoleId] = useState<string | null>(null);
  const chartInstRef = useRef<ECharts | null>(null);

  const activeBlueprint = useMemo(
    () => LINE_BLUEPRINTS.find((b) => b.pos === selectedPos) ?? LINE_BLUEPRINTS[0],
    [selectedPos]
  );

  const roles = useMemo(
    () => (data ? data.roles.filter((r) => r.pos_group === selectedPos) : []),
    [data, selectedPos]
  );

  const handleDotHover = useCallback((params: ECElementEvent) => {
    const datum = params.data as DotDatum | undefined;
    if (datum?.roleId) setFocusedRoleId(datum.roleId);
  }, []);

  const handleDotOut = useCallback(() => {
    setFocusedRoleId(null);
  }, []);

  // Sincroniza el resaltado de filas derechas hacia ECharts vía dispatchAction (cero redibujado)
  useEffect(() => {
    const chart = chartInstRef.current;
    if (!chart || chart.isDisposed()) return;
    chart.dispatchAction({ type: 'downplay' });
    if (focusedRoleId) {
      const target = roles.find((r) => r.role_id === focusedRoleId);
      if (target) {
        chart.dispatchAction({ type: 'highlight', seriesName: target.player_name });
      }
    }
  }, [focusedRoleId, roles]);

  const dotPlotOption = useMemo<ECOption>(() => {
    if (roles.length === 0) return {};

    const axisLabels = roles[0].radar.map((a) => a.label_es);

    // Barras de rango [minP, maxP] por cada eje para mostrar la amplitud de separación
    const spanSeriesData = axisLabels.map((_, axIdx) => {
      const vals = roles.map((r) => r.radar[axIdx]?.percentile ?? 0);
      const minV = Math.min(...vals);
      const maxV = Math.max(...vals);
      return { minV, maxV, span: maxV - minV };
    });

    const roleSeries = roles.map((role, rIdx) => {
      const color = SERIES_COLORS[rIdx % SERIES_COLORS.length];

      const points: DotDatum[] = role.radar.map((ax, axIdx) => ({
        value: [ax.percentile, axIdx],
        roleId: role.role_id,
        playerName: role.player_name,
        roleShort: role.role_short,
        axisLabel: ax.label_es,
        percentile: ax.percentile,
        rawStr: formatRawMetric(ax.raw_p90, ax.unit),
        medianStr: formatRawMetric(ax.peer_median, ax.unit),
        color,
      }));

      return {
        id: `tax-${role.role_id}`,
        name: role.player_name,
        type: 'scatter' as const,
        z: 5 + rIdx,
        symbolSize: 11,
        animationDelay: (idx: number) => rIdx * 55 + idx * 32,
        itemStyle: {
          color,
          borderColor: XT_COLORS.canvas,
          borderWidth: 1.5,
          opacity: 0.96,
        },
        emphasis: {
          focus: 'series' as const,
          scale: 1.38,
          itemStyle: {
            borderColor: XT_COLORS.heading,
            borderWidth: 1.8,
          },
        },
        blur: {
          itemStyle: {
            opacity: 0.22,
          },
        },
        data: points,
        markLine:
          rIdx === 0
            ? {
                silent: true,
                symbol: ['none', 'none'],
                lineStyle: { color: XT_COLORS.borderStrong, width: 1, type: 'dashed' as const },
                label: {
                  show: true,
                  position: 'insideEndTop' as const,
                  formatter: 'Mediana P50',
                  color: XT_COLORS.subtle,
                  fontFamily: XT_FONT_FAMILY,
                  fontSize: 11,
                },
                data: [{ xAxis: 50 }],
              }
            : undefined,
      };
    });

    // Conectores de rango (min → max por eje) usando 2 barras apiladas (base transparente + tramo)
    const rangeBaseSeries = {
      id: '_range_base',
      name: '_range_base',
      type: 'bar' as const,
      stack: 'span',
      silent: true,
      barWidth: 2,
      itemStyle: { color: 'transparent' },
      data: spanSeriesData.map((s) => s.minV),
      tooltip: { show: false },
    };

    const rangeSpanSeries = {
      id: '_range_span',
      name: '_range_span',
      type: 'bar' as const,
      stack: 'span',
      silent: true,
      barWidth: 2,
      animationDelay: (idx: number) => idx * 35,
      itemStyle: { color: XT_COLORS.borderStrong },
      data: spanSeriesData.map((s) => Math.max(1, s.span)),
      label: {
        show: true,
        position: 'right' as const,
        distance: 10,
        color: XT_COLORS.subtle,
        fontFamily: XT_FONT_FAMILY,
        fontSize: 11,
        formatter: (params: unknown) => {
          const idx = (params as { dataIndex?: number }).dataIndex ?? 0;
          const sp = spanSeriesData[idx]?.span ?? 0;
          return `Δ${sp}`;
        },
      },
      tooltip: { show: false },
    };

    return {
      grid: {
        top: 26,
        right: 46,
        bottom: 34,
        left: 196,
      },
      tooltip: {
        ...xtTooltipBase({ trigger: 'item' }),
        formatter: (params: unknown) => {
          const d = (params as { data?: DotDatum }).data;
          if (!d?.playerName) return '';
          return (
            `<div style="border-bottom:1px solid ${XT_COLORS.hairline};padding-bottom:5px;margin-bottom:5px">` +
            `<strong style="color:${d.color}">${escapeHtml(d.playerName)}</strong> ` +
            `<span style="color:${XT_COLORS.muted};font-size:12px">· ${escapeHtml(d.roleShort)}</span>` +
            `</div>` +
            `<div style="color:${XT_COLORS.body};margin-bottom:4px">${escapeHtml(d.axisLabel)}</div>` +
            `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:${XT_COLORS.muted}">Percentil real</span><strong>P${d.percentile}</strong></div>` +
            `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:${XT_COLORS.muted}">Magnitud p90</span><strong>${escapeHtml(d.rawStr)}</strong></div>` +
            `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:${XT_COLORS.muted}">Mediana ${selectedPos}</span><span>${escapeHtml(d.medianStr)}</span></div>`
          );
        },
      },
      xAxis: {
        type: 'value',
        min: 0,
        max: 100,
        interval: 25,
        axisLine: { lineStyle: { color: XT_COLORS.hairline } },
        axisTick: { show: false },
        axisLabel: {
          color: XT_COLORS.muted,
          fontFamily: XT_FONT_FAMILY,
          fontSize: 12,
          formatter: 'P{value}',
        },
        splitLine: { lineStyle: { color: XT_COLORS.gridSubtle, width: 1 } },
      },
      yAxis: {
        type: 'category',
        inverse: true,
        data: axisLabels,
        axisLine: { lineStyle: { color: XT_COLORS.hairline } },
        axisTick: { show: false },
        axisLabel: {
          color: XT_COLORS.body,
          fontFamily: XT_FONT_FAMILY,
          fontSize: 12.5,
          fontWeight: 500,
          margin: 12,
          width: 180,
          overflow: 'truncate',
        },
      },
      series: [rangeBaseSeries, rangeSpanSeries, ...roleSeries],
    };
  }, [roles, selectedPos]);

  if (error) return <div class="xt-table-empty">{error}</div>;
  if (!data) return <div class="xt-table-empty">Cargando verificación de clasificación por líneas…</div>;

  const peerN = data.peer_group_meta.counts_by_position[selectedPos];

  return (
    <div class="xt-tax-workbench">
      {/* Cinta superior táctica (GK → ST): ordenada de arco propio a arco rival */}
      <div class="xt-line-ribbon" role="tablist" aria-label="Seleccionar línea táctica de arco propio a arco rival">
        {LINE_BLUEPRINTS.map((bp) => {
          const isAct = bp.pos === selectedPos;
          const count = data.peer_group_meta.counts_by_position[bp.pos];
          return (
            <button
              key={bp.pos}
              type="button"
              role="tab"
              aria-selected={isAct}
              class={`xt-line-ribbon__item${isAct ? ' is-active' : ''}`}
              onClick={() => {
                setSelectedPos(bp.pos);
                setFocusedRoleId(null);
              }}
            >
              <span class="xt-line-ribbon__top">
                <span class="xt-line-ribbon__head">
                  <LineGlyph pos={bp.pos} size={14} />
                  <strong class="xt-line-ribbon__code">{bp.pos}</strong>
                </span>
                <abbr
                  class="xt-abbr xt-line-ribbon__n tabular"
                  title={`Grupo de pares: ${count} futbolistas reales en ${bp.title} con ≥ 270 min en 424 partidos`}
                >
                  n={count}
                </abbr>
              </span>
              <span class="xt-line-ribbon__label">{bp.labelShort}</span>
              <span class="xt-line-ribbon__bar" aria-hidden="true">
                <span
                  class="xt-line-ribbon__band"
                  style={{ left: `${bp.bandStartPct}%`, width: `${bp.bandWidthPct}%` }}
                />
              </span>
            </button>
          );
        })}
      </div>

      {/* Franja de ejes clasificatorios de la línea activa */}
      <div class="xt-tax-criteria-bar">
        <div class="xt-tax-criteria-bar__item">
          <span class="xt-tax-criteria-bar__k">Eje espacial:</span>
          <span>{activeBlueprint.spatialAxis}</span>
        </div>
        <div class="xt-tax-criteria-bar__item">
          <span class="xt-tax-criteria-bar__k">Eje funcional:</span>
          <span>{activeBlueprint.functionalAxis}</span>
        </div>
      </div>

      {/* Escenario principal de igual altura: Cleveland Dot-Plot (ECharts) + Siluetas KDE sincronizadas */}
      <div class="xt-tax-stage" aria-live="polite">
        <VizFrame
          title={`Separación en percentiles reales · ${activeBlueprint.title} (${selectedPos})`}
          headerRight={
            <abbr
              class="xt-abbr xt-toolbar__meta tabular"
              title={`Percentiles calculados sobre ${peerN} futbolistas reales de ${activeBlueprint.title} con ≥ 270 min`}
            >
              {roles.length} arquetipos · n = {peerN} pares
            </abbr>
          }
          footerLeft="Punto = percentil real (P0–P99) · Δ = brecha máxima en puntos de percentil"
          footerRight="Pasa el cursor para sincronizar"
          bodyClass="xt-viz-frame__body--chart"
        >
          <EChart
            option={dotPlotOption}
            resetKey={selectedPos}
            minHeight={roles.length >= 4 ? 410 : 340}
            height="100%"
            ariaLabel={`Gráfico de separación de percentiles entre los arquetipos de ${activeBlueprint.title}`}
            onHover={handleDotHover}
            onClick={handleDotHover}
            onMouseOut={handleDotOut}
            onReady={(inst) => {
              chartInstRef.current = inst;
            }}
          />
        </VizFrame>

        <VizFrame
          title={`Huella espacial 120×80 (${phase === 'on_ball' ? 'Con balón' : 'Sin balón'})`}
          headerRight={<PhaseLayerToggle phase={phase} onPhaseChange={setPhase} />}
          footerLeft="Ataque: izquierda → derecha · punto = mediana"
          footerRight="Color vinculado al gráfico"
          bodyClass="xt-tax-rows-body"
        >
          <div class="xt-tax-rows">
            {roles.map((r, rIdx) => {
              const color = SERIES_COLORS[rIdx % SERIES_COLORS.length];
              return (
                <CompactKdeStrip
                  key={r.role_id}
                  role={r}
                  phase={phase}
                  accentColor={color}
                  signature={activeBlueprint.signatureMetric(r)}
                  isFocused={focusedRoleId === r.role_id}
                  isDimmed={focusedRoleId !== null && focusedRoleId !== r.role_id}
                  onEnter={() => setFocusedRoleId(r.role_id)}
                  onLeave={() => setFocusedRoleId(null)}
                  onClick={() =>
                    setFocusedRoleId((prev) => (prev === r.role_id ? null : r.role_id))
                  }
                />
              );
            })}
          </div>
        </VizFrame>
      </div>
    </div>
  );
}
