import { useCallback, useEffect, useMemo, useRef } from 'preact/hooks';
import type { ECharts, ECElementEvent } from 'echarts/core';
import { EChart } from '../charts/EChart';
import { VizFrame } from '../charts/VizFrame';
import type { ECOption } from '../charts/echartsCore';
import { escapeHtml, XT_COLORS, XT_FONT_FAMILY, xtTooltipBase } from '../charts/xtacticaTheme';
import { EntityMark } from './EntityMark';
import { teamNameToEntity } from '../../data/entities';

export interface StepPoint {
  id: string;
  minute: number;
  minuteLabel?: string;
  value: number;
  label: string;
  highlight?: boolean;
  meta?: string;
}

export interface StepSeries {
  name: string;
  tone: 'green' | 'red';
  points: StepPoint[];
}

export interface StepLineChartProps {
  title: string;
  yLabel?: string;
  maxMinute?: number;
  series: StepSeries[];
  attribution?: string;
  activePointId?: string | null;
  onSelectPoint?: (pointId: string | null) => void;
}

interface StepDatum {
  value: [number, number];
  point?: StepPoint;
  seriesName: string;
  symbol?: string;
  symbolSize?: number;
  itemStyle?: {
    color?: string;
    borderColor?: string;
    borderWidth?: number;
  };
}

/**
 * Gráfico acumulado escalonado (xG Race Chart / xT acumulado) estandarizado sobre
 * Apache ECharts (SVGRenderer) con sincronización bidireccional con ShotMap.
 */
export function StepLineChart({
  title,
  yLabel = 'Acumulado',
  maxMinute = 95,
  series,
  attribution,
  activePointId = null,
  onSelectPoint,
}: StepLineChartProps) {
  const chartInstRef = useRef<ECharts | null>(null);

  const handleHoverOrClick = useCallback(
    (params: ECElementEvent) => {
      const datum = params.data as StepDatum | undefined;
      if (datum?.point) {
        onSelectPoint?.(datum.point.id);
      }
    },
    [onSelectPoint]
  );

  const handleMouseOut = useCallback(() => {
    onSelectPoint?.(null);
  }, [onSelectPoint]);

  // Índice rápido pointId -> (seriesIndex, dataIndex) para resaltar vía dispatchAction sin redibujar
  const pointLookup = useMemo(() => {
    const map = new Map<string, { seriesIndex: number; dataIndex: number }>();
    series.forEach((s, sIdx) => {
      const sorted = [...s.points].sort((a, b) => a.minute - b.minute);
      sorted.forEach((pt, idx) => {
        map.set(pt.id, { seriesIndex: sIdx, dataIndex: idx + 1 });
      });
    });
    return map;
  }, [series]);

  useEffect(() => {
    const chart = chartInstRef.current;
    if (!chart || chart.isDisposed()) return;
    chart.dispatchAction({ type: 'downplay' });
    if (activePointId) {
      const hit = pointLookup.get(activePointId);
      if (hit) {
        chart.dispatchAction({
          type: 'highlight',
          seriesIndex: hit.seriesIndex,
          dataIndex: hit.dataIndex,
        });
      }
    }
  }, [activePointId, pointLookup]);

  const option = useMemo<ECOption>(() => {
    const allValues = series.flatMap((s) => s.points.map((p) => p.value));
    const maxVal = Number((Math.max(0.5, ...allValues) * 1.15).toFixed(2));

    const ecSeries = series.map((s, sIdx) => {
      const color = s.tone === 'green' ? XT_COLORS.green : XT_COLORS.red;
      const sorted = [...s.points].sort((a, b) => a.minute - b.minute);
      const lastVal = sorted.length ? sorted[sorted.length - 1].value : 0;

      const dataPoints: StepDatum[] = [
        {
          value: [0, 0],
          seriesName: s.name,
          symbol: 'none',
        },
        ...sorted.map((pt) => ({
          value: [Math.min(pt.minute, maxMinute), pt.value] as [number, number],
          point: pt,
          seriesName: s.name,
          symbol: 'circle',
          symbolSize: pt.highlight ? 8.5 : 5.5,
          itemStyle: {
            color: pt.highlight ? XT_COLORS.heading : color,
            borderColor: color,
            borderWidth: pt.highlight ? 1.8 : 1,
          },
        })),
        {
          value: [maxMinute, lastVal],
          seriesName: s.name,
          symbol: 'none',
        },
      ];

      return {
        id: `step-${s.tone}-${sIdx}`,
        name: s.name,
        type: 'line' as const,
        step: 'end' as const,
        showAllSymbol: true,
        animationDuration: 620,
        lineStyle: { color, width: 1.85 },
        itemStyle: { color },
        emphasis: {
          scale: 1.55,
          itemStyle: {
            color: XT_COLORS.heading,
            borderColor: color,
            borderWidth: 2.2,
          },
        },
        data: dataPoints,
        markLine:
          sIdx === 0
            ? {
                silent: true,
                symbol: ['none', 'none'],
                lineStyle: { color: XT_COLORS.borderStrong, width: 1, type: 'dashed' as const },
                label: {
                  show: true,
                  position: 'insideEndTop' as const,
                  formatter: "{c}'",
                  color: XT_COLORS.subtle,
                  fontFamily: XT_FONT_FAMILY,
                  fontSize: 11,
                },
                data: maxMinute > 95 ? [{ xAxis: 45 }, { xAxis: 90 }] : [{ xAxis: 45 }],
              }
            : undefined,
      };
    });

    return {
      grid: {
        top: 22,
        right: 24,
        bottom: 36,
        left: 48,
      },
      tooltip: {
        ...xtTooltipBase({ trigger: 'item' }),
        formatter: (params: unknown) => {
          const d = (params as { data?: StepDatum }).data;
          if (!d?.point) return '';
          const pt = d.point;
          const minStr = pt.minuteLabel ?? `${Math.round(pt.minute)}'`;
          const metaLine = pt.meta
            ? `<div style="margin-top:4px;color:${XT_COLORS.muted};font-size:12px">${escapeHtml(pt.meta)}</div>`
            : '';
          return (
            `<div style="display:flex;justify-content:space-between;gap:14px;border-bottom:1px solid ${XT_COLORS.hairline};padding-bottom:5px;margin-bottom:5px">` +
            `<strong style="color:${XT_COLORS.heading}">${escapeHtml(pt.label)}</strong>` +
            `<span style="color:${XT_COLORS.muted}">${escapeHtml(minStr)}</span>` +
            `</div>` +
            `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:${XT_COLORS.muted}">${escapeHtml(d.seriesName)}</span><strong>${pt.value.toFixed(2)} ${escapeHtml(yLabel)}</strong></div>` +
            metaLine
          );
        },
      },
      xAxis: {
        type: 'value',
        min: 0,
        max: maxMinute,
        interval: maxMinute > 100 ? 15 : 15,
        axisLine: { lineStyle: { color: XT_COLORS.hairline } },
        axisTick: { show: false },
        axisLabel: {
          color: XT_COLORS.muted,
          fontFamily: XT_FONT_FAMILY,
          fontSize: 12,
          formatter: "{value}'",
        },
        splitLine: { lineStyle: { color: XT_COLORS.gridSubtle, width: 1 } },
      },
      yAxis: {
        type: 'value',
        min: 0,
        max: maxVal,
        splitNumber: 4,
        axisLine: { lineStyle: { color: XT_COLORS.hairline } },
        axisTick: { show: false },
        axisLabel: {
          color: XT_COLORS.muted,
          fontFamily: XT_FONT_FAMILY,
          fontSize: 12,
          formatter: (v: number) => v.toFixed(1),
        },
        splitLine: { lineStyle: { color: XT_COLORS.gridSubtle, width: 1 } },
      },
      series: ecSeries,
    };
  }, [series, maxMinute, yLabel]);

  return (
    <VizFrame
      title={title}
      headerRight={
        <div class="xt-chart-legend">
          {series.map((s) => {
            const entity = teamNameToEntity(s.name);
            return (
              <span class="xt-zone-legend__row" key={s.name}>
                {entity && <EntityMark id={entity} />}
                <span class={`xt-swatch xt-swatch--${s.tone}`} />
                <span>{s.name}</span>
              </span>
            );
          })}
        </div>
      }
      footerLeft={attribution ? 'Eje X: minuto de partido' : undefined}
      footerRight={attribution}
      bodyClass="xt-viz-frame__body--chart"
    >
      <EChart
        option={option}
        height={265}
        minHeight={265}
        ariaLabel={title}
        onHover={handleHoverOrClick}
        onClick={handleHoverOrClick}
        onMouseOut={handleMouseOut}
        onReady={(inst) => {
          chartInstRef.current = inst;
        }}
      />
    </VizFrame>
  );
}
