import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ECharts, ECElementEvent } from 'echarts/core';
import { EChart } from '../charts/EChart';
import { VizFrame } from '../charts/VizFrame';
import type { ECOption } from '../charts/echartsCore';
import { escapeHtml, XT_COLORS, XT_FONT_FAMILY, XT_PALETTE, xtTooltipBase } from '../charts/xtacticaTheme';
import { SegmentedControl } from './SegmentedControl';
import { useJsonData } from './useJsonData';
import type { ScatterDataset, ScatterPoint } from './roleTypes';

import { withBase } from '../../lib/paths';

type ScatterPosKey = 'ST' | 'FB' | 'CB' | 'MF' | 'W';

export interface RoleScatterMapProps {
  dataUrl?: string;
  initialPos?: ScatterPosKey;
}

const POS_TABS: Array<{ value: ScatterPosKey; label: string }> = [
  { value: 'ST', label: 'ST · Delanteros' },
  { value: 'FB', label: 'FB · Laterales' },
  { value: 'CB', label: 'CB · Centrales' },
  { value: 'MF', label: 'MF · Mediocampistas' },
  { value: 'W', label: 'W · Extremos' },
];

interface ScatterDatum {
  value: [number, number, number];
  pt: ScatterPoint;
  symbol?: 'circle' | 'diamond';
  itemStyle?: {
    color?: string;
    borderColor?: string;
    borderWidth?: number;
    opacity?: number;
  };
}

/**
 * Nube real de grupos de pares (Ficha 3.4) estandarizada sobre Apache ECharts (SVGRenderer).
 * - Ejes con fuentes CSS nítidas (12.5px), labelLayout anticolisión y medianas en markLine.
 * - Hover/click sincronizado bidireccionalmente con el panel lateral de inspección.
 */
export function RoleScatterMap({
  dataUrl = withBase('/data/cap3-roles/role_scatter_pool.json'),
  initialPos = 'ST',
}: RoleScatterMapProps) {
  const { data, error } = useJsonData<ScatterDataset>(dataUrl, 'Error cargando scatter.');
  const [pos, setPos] = useState<ScatterPosKey>(initialPos);
  const [selected, setSelected] = useState<ScatterPoint | null>(null);
  const chartInstRef = useRef<ECharts | null>(null);

  const posData = data ? data.positions[pos] : null;

  useEffect(() => {
    if (!posData) return;
    const firstFeat = posData.points.find((p) => p.featured_role_id);
    setSelected(firstFeat ?? posData.points[0] ?? null);
  }, [pos, posData]);

  const featured = useMemo(
    () => (posData ? posData.points.filter((p) => p.featured_role_id) : []),
    [posData]
  );

  const handlePointEvent = useCallback((params: ECElementEvent) => {
    const datum = params.data as ScatterDatum | undefined;
    if (datum?.pt) setSelected(datum.pt);
  }, []);

  const option = useMemo<ECOption>(() => {
    if (!posData || posData.points.length === 0) return {};

    const peers = posData.points.filter((p) => !p.featured_role_id);
    const maxS = Math.max(1, ...posData.points.map((p) => p.size));

    const peerData: ScatterDatum[] = peers.map((pt) => ({
      value: [pt.x, pt.y, pt.size],
      pt,
    }));

    const featuredData: ScatterDatum[] = featured.map((pt, idx) => {
      const isRightWinger = pt.featured_role_id?.startsWith('w-rw-') ?? false;
      const color = XT_PALETTE.archetypes[idx % XT_PALETTE.archetypes.length];
      return {
        value: [pt.x, pt.y, pt.size],
        pt,
        symbol: pos === 'W' && isRightWinger ? 'diamond' : 'circle',
        itemStyle: {
          color,
          borderColor: XT_COLORS.heading,
          borderWidth: 1.4,
          opacity: 0.96,
        },
      };
    });

    return {
      grid: {
        top: 26,
        right: 32,
        bottom: 54,
        left: 62,
      },
      tooltip: {
        ...xtTooltipBase({ trigger: 'item' }),
        formatter: (params: unknown) => {
          const p = params as { data?: ScatterDatum };
          const pt = p.data?.pt;
          if (!pt) return '';
          const roleTag = pt.role_short
            ? `<div style="color:${XT_COLORS.green};font-size:12px;margin-top:2px">${escapeHtml(pt.role_short)}</div>`
            : '';
          return (
            `<div style="border-bottom:1px solid ${XT_COLORS.hairline};padding-bottom:6px;margin-bottom:6px">` +
            `<strong style="color:${XT_COLORS.heading}">${escapeHtml(pt.name)}</strong>` +
            `<div style="color:${XT_COLORS.muted};font-size:12px">${escapeHtml(pt.team)} · ${escapeHtml(pt.competition)} (${Math.round(pt.minutes)}')</div>` +
            roleTag +
            `</div>` +
            `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:${XT_COLORS.muted}">${escapeHtml(posData.x_label)}</span><strong>${pt.x}</strong></div>` +
            `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:${XT_COLORS.muted}">${escapeHtml(posData.y_label)}</span><strong>${pt.y}</strong></div>` +
            `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:${XT_COLORS.muted}">${escapeHtml(posData.size_label)}</span><strong>${pt.size}</strong></div>`
          );
        },
      },
      xAxis: {
        type: 'value',
        name: posData.x_label,
        nameLocation: 'middle',
        nameGap: 34,
        nameTextStyle: {
          color: XT_COLORS.body,
          fontFamily: XT_FONT_FAMILY,
          fontSize: 12.5,
          fontWeight: 600,
        },
        scale: true,
        axisLine: { lineStyle: { color: XT_COLORS.hairline } },
        axisTick: { show: false },
        axisLabel: { color: XT_COLORS.muted, fontFamily: XT_FONT_FAMILY, fontSize: 12 },
        splitLine: { lineStyle: { color: XT_COLORS.gridSubtle, width: 1 } },
      },
      yAxis: {
        type: 'value',
        name: posData.y_label,
        nameLocation: 'middle',
        nameGap: 44,
        nameTextStyle: {
          color: XT_COLORS.body,
          fontFamily: XT_FONT_FAMILY,
          fontSize: 12.5,
          fontWeight: 600,
        },
        scale: true,
        axisLine: { lineStyle: { color: XT_COLORS.hairline } },
        axisTick: { show: false },
        axisLabel: { color: XT_COLORS.muted, fontFamily: XT_FONT_FAMILY, fontSize: 12 },
        splitLine: { lineStyle: { color: XT_COLORS.gridSubtle, width: 1 } },
      },
      series: [
        {
          id: 'scatter-peers',
          name: 'Grupo de pares',
          type: 'scatter',
          z: 2,
          data: peerData,
          animationDelay: (idx: number) => Math.min(idx * 2.2, 220),
          symbolSize: (val: number[]) => 6 + ((val[2] ?? 0) / maxS) * 5.5,
          itemStyle: {
            color: XT_COLORS.peerDot,
            opacity: 0.52,
          },
          emphasis: {
            scale: 1.55,
            itemStyle: {
              color: XT_COLORS.heading,
              borderColor: XT_COLORS.green,
              borderWidth: 1.5,
              opacity: 1,
            },
          },
          markLine: {
            silent: true,
            symbol: ['none', 'none'],
            lineStyle: {
              color: XT_COLORS.borderStrong,
              width: 1,
              type: 'dashed',
            },
            label: { show: false },
            data: [{ xAxis: posData.x_median }, { yAxis: posData.y_median }],
          },
        },
        {
          id: 'scatter-featured',
          name: 'Perfiles del dosier',
          type: 'scatter',
          z: 5,
          data: featuredData,
          animationDelay: (idx: number) => 180 + idx * 75,
          symbolSize: (val: number[]) => 12 + ((val[2] ?? 0) / maxS) * 7,
          label: {
            show: true,
            position: 'top',
            distance: 6,
            formatter: (params: unknown) => {
              const p = params as { data?: ScatterDatum };
              const pt = p.data?.pt;
              return pt ? `${pt.name}\n{sub|${pt.role_short ?? ''}}` : '';
            },
            color: XT_COLORS.heading,
            fontFamily: XT_FONT_FAMILY,
            fontSize: 12,
            fontWeight: 700,
            lineHeight: 15,
            textBorderColor: XT_COLORS.canvas,
            textBorderWidth: 3,
            rich: {
              sub: {
                color: XT_COLORS.muted,
                fontFamily: XT_FONT_FAMILY,
                fontSize: 11,
                fontWeight: 600,
                lineHeight: 14,
              },
            },
          },
          labelLayout: {
            hideOverlap: true,
            moveOverlap: 'shiftY',
          },
          emphasis: {
            scale: 1.32,
            itemStyle: {
              borderWidth: 2.2,
            },
          },
        },
      ],
    };
  }, [posData, featured]);

  if (error) return <div class="xt-table-empty">{error}</div>;
  if (!data || !posData) {
    return <div class="xt-table-empty">Cargando nube real de grupos de pares (StatsBomb Open Data)…</div>;
  }

  return (
    <div class="xt-viz">
      <div class="xt-toolbar">
        <div class="xt-toolbar__row xt-toolbar__row--lined">
          <div class="xt-toolbar__slot">
            <SegmentedControl<ScatterPosKey>
              variant="tabs"
              mode="single"
              label="Seleccionar grupo nominal de pares"
              options={POS_TABS.map((t) => ({
                value: t.value,
                label: `${t.label} (n = ${data.positions[t.value].peer_n})`,
              }))}
              value={pos}
              onChange={setPos}
            />
          </div>
          <span class="xt-toolbar__meta tabular">
            Pool real: {data.peer_group_meta.total_matches} partidos · pares ≥ {data.peer_group_meta.min_minutes}&apos;
          </span>
        </div>
      </div>

      <div class="xt-zone-panel">
        <div class="xt-zone-panel__stage">
          <VizFrame
            title={`Separación real de roles dentro de ${posData.pos_label_es}`}
            headerRight={
              <span class="xt-toolbar__meta tabular">
                Mediana: x = {posData.x_median} · y = {posData.y_median}
              </span>
            }
            footerLeft={`Tamaño de punto proporcional a: ${posData.size_label}`}
            footerRight={`${posData.peer_n} jugadores reales (≥ 270')`}
            bodyClass="xt-viz-frame__body--chart"
          >
            <EChart
              option={option}
              resetKey={pos}
              minHeight={440}
              height={460}
              ariaLabel={`Gráfico de dispersión real de ${posData.peer_n} jugadores en ${posData.pos_label_es}`}
              onHover={handlePointEvent}
              onClick={handlePointEvent}
              onReady={(inst) => {
                chartInstRef.current = inst;
              }}
            />
          </VizFrame>
        </div>

        <aside class="xt-zone-panel__aside" aria-live="polite">
          {selected && (
            <div class="xt-zone-info">
              <div class="xt-zone-info__k">
                {selected.role_short ? `Perfil del dosier · ${selected.role_short}` : 'Jugador del grupo de pares'}
              </div>
              <div class="xt-zone-info__title">{selected.name}</div>
              <div class="xt-zone-info__coords">
                {selected.team} · {selected.competition}
              </div>

              <div class="xt-node-facts tabular">
                <div class="xt-tooltip__row">
                  <span class="xt-tooltip__label">Minutos reales</span>
                  <span class="xt-tooltip__val">{Math.round(selected.minutes)}&apos;</span>
                </div>
                <div class="xt-tooltip__row">
                  <span class="xt-tooltip__label">Eje X</span>
                  <span class="xt-tooltip__val">{selected.x}</span>
                </div>
                <div class="xt-tooltip__row">
                  <span class="xt-tooltip__label">Eje Y</span>
                  <span class="xt-tooltip__val">{selected.y}</span>
                </div>
                <div class="xt-tooltip__row">
                  <span class="xt-tooltip__label">{posData.size_label}</span>
                  <span class="xt-tooltip__val">{selected.size}</span>
                </div>
              </div>
            </div>
          )}

          <div class="xt-partner-list tabular">
            <div class="xt-zone-info__k">Arquetipos destacados en {pos}</div>
            {featured.map((ft, fIdx) => {
              const dotColor = XT_PALETTE.archetypes[fIdx % XT_PALETTE.archetypes.length];
              return (
              <button
                key={ft.featured_role_id}
                type="button"
                class={`xt-list-pick${selected?.player_id === ft.player_id ? ' is-active' : ''}`}
                onClick={() => {
                  setSelected(ft);
                  const chart = chartInstRef.current;
                  if (chart && !chart.isDisposed()) {
                    chart.dispatchAction({ type: 'downplay' });
                    chart.dispatchAction({ type: 'highlight', seriesIndex: 1, dataIndex: fIdx });
                    chart.dispatchAction({ type: 'showTip', seriesIndex: 1, dataIndex: fIdx });
                  }
                }}
              >
                <span class="xt-inline-tag">
                  <span class="xt-swatch" style={{ backgroundColor: dotColor, borderColor: dotColor }} />
                  <span>{ft.name}</span>
                </span>
                <span>{ft.role_short}</span>
              </button>
              );
            })}
          </div>

          <div class="xt-zone-legend">
            {pos === 'W' ? (
              <span class="xt-zone-legend__row">
                <span class="xt-swatch xt-swatch--sky" />
                Círculo = banda izquierda · Rombo = banda derecha
              </span>
            ) : (
              <span class="xt-zone-legend__row">
                <span class="xt-swatch xt-swatch--green" />
                Color único por arquetipo destacado del dosier
              </span>
            )}
            <span class="xt-zone-legend__row">
              <span class="xt-swatch" style="background:#4A554E;border-color:#4A554E" />
              Resto del grupo de pares (n = {posData.peer_n} jugadores ≥ 270&apos;)
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
}
