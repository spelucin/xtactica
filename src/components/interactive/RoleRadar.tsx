import { useMemo } from 'preact/hooks';
import { CircleQuestionMark } from 'lucide-preact';
import { EChart } from '../charts/EChart';
import { VizFrame } from '../charts/VizFrame';
import type { ECOption } from '../charts/echartsCore';
import { escapeHtml, XT_COLORS, XT_FONT_FAMILY, xtTooltipBase } from '../charts/xtacticaTheme';
import { EntityMark } from './EntityMark';
import { formatRawMetric, type RoleEntry } from './roleTypes';

export interface RoleRadarProps {
  roleA: RoleEntry;
  roleB?: RoleEntry | null;
  onExplainMetrics?: () => void;
}

/**
 * Envuelve etiquetas largas de ejes del radar en 2 líneas cortas para evitar
 * recortes en los bordes izquierdo y derecho a cualquier ancho de pantalla.
 */
function wrapAxisLabel(label: string, maxLen = 17): string {
  if (label.length <= maxLen) return label;
  const words = label.split(' ');
  let line1 = '';
  let line2 = '';
  for (const w of words) {
    if (!line1 || (line1.length + 1 + w.length <= maxLen && !line2)) {
      line1 = line1 ? `${line1} ${w}` : w;
    } else {
      line2 = line2 ? `${line2} ${w}` : w;
    }
  }
  return line2 ? `${line1}\n${line2}` : line1;
}

function compactRaw(raw: number, unit: string): string {
  return unit === '%' ? `${raw}%` : String(raw);
}

/**
 * Radar hexagonal de 6 ejes estandarizado sobre Apache ECharts (SVGRenderer).
 * - Fuentes CSS reales (12.5px) que no se encogen con ResizeObserver.
 * - Percentil y magnitud bruta integrados en cada indicador + tooltip mineral completo.
 * - Altura flexible dentro de VizFrame para empatar al píxel con RoleHeatmap.
 */
export function RoleRadar({ roleA, roleB = null, onExplainMetrics }: RoleRadarProps) {
  const option = useMemo<ECOption>(() => {
    const axesA = roleA.radar;
    const axesB = roleB?.radar ?? null;

    const indicators = axesA.map((_ax, idx) => ({
      name: String(idx),
      max: 100,
    }));

    const seriesData: Array<{
      name: string;
      value: number[];
      symbolSize: number;
      lineStyle: { color: string; width: number };
      areaStyle: { color: string };
      itemStyle: { color: string; borderColor: string; borderWidth: number };
    }> = [];

    if (roleB && axesB) {
      seriesData.push({
        name: roleB.player_name,
        value: axesB.map((a) => a.percentile),
        symbolSize: 6,
        lineStyle: { color: XT_COLORS.sky, width: 1.75 },
        areaStyle: { color: XT_COLORS.skyFill },
        itemStyle: {
          color: XT_COLORS.surface,
          borderColor: XT_COLORS.sky,
          borderWidth: 1.5,
        },
      });
    }

    seriesData.push({
      name: roleA.player_name,
      value: axesA.map((a) => a.percentile),
      symbolSize: 6.5,
      lineStyle: { color: XT_COLORS.green, width: 1.85 },
      areaStyle: { color: XT_COLORS.greenFill },
      itemStyle: {
        color: XT_COLORS.surface,
        borderColor: XT_COLORS.green,
        borderWidth: 1.6,
      },
    });

    return {
      tooltip: {
        ...xtTooltipBase({ trigger: 'item' }),
        formatter: () => {
          const headA = `<span style="color:${XT_COLORS.green};font-weight:700">${escapeHtml(roleA.player_name)}</span>`;
          const headB = roleB
            ? ` <span style="color:${XT_COLORS.subtle}">vs.</span> <span style="color:${XT_COLORS.sky};font-weight:700">${escapeHtml(roleB.player_name)}</span>`
            : '';

          const rows = axesA
            .map((axA, i) => {
              const axB = axesB?.[i];
              const aStr = `<strong style="color:${XT_COLORS.green}">P${axA.percentile}</strong> (${escapeHtml(formatRawMetric(axA.raw_p90, axA.unit))})`;
              const bStr = axB
                ? ` · <strong style="color:${XT_COLORS.sky}">P${axB.percentile}</strong> (${escapeHtml(formatRawMetric(axB.raw_p90, axB.unit))})`
                : ` · <span style="color:${XT_COLORS.muted}">med. ${escapeHtml(formatRawMetric(axA.peer_median, axA.unit))}</span>`;
              return `<div style="display:flex;justify-content:space-between;gap:14px;margin-top:4px"><span style="color:${XT_COLORS.muted}">${escapeHtml(axA.label_es)}</span><span>${aStr}${bStr}</span></div>`;
            })
            .join('');

          return `<div style="border-bottom:1px solid ${XT_COLORS.hairline};padding-bottom:6px;margin-bottom:4px">${headA}${headB}</div>${rows}`;
        },
      },
      radar: {
        shape: 'polygon',
        startAngle: 90,
        splitNumber: 4,
        center: ['50%', '51%'],
        radius: '57%',
        axisNameGap: 10,
        indicator: indicators,
        axisName: {
          formatter: (rawIdx?: string) => {
            const idx = Number(rawIdx ?? 0);
            const axA = axesA[idx];
            if (!axA) return '';
            const wrapped = wrapAxisLabel(axA.label_es, 18);
            const axB = axesB?.[idx];
            if (axB) {
              return `{lbl|${wrapped}}\n{g|P${axA.percentile}} {sep|/} {b|P${axB.percentile}}`;
            }
            return `{lbl|${wrapped}}\n{g|P${axA.percentile} · ${compactRaw(axA.raw_p90, axA.unit)}}`;
          },
          rich: {
            lbl: {
              color: XT_COLORS.body,
              fontFamily: XT_FONT_FAMILY,
              fontSize: 12,
              fontWeight: 500,
              lineHeight: 16,
            },
            g: {
              color: XT_COLORS.green,
              fontFamily: XT_FONT_FAMILY,
              fontSize: 11.5,
              fontWeight: 700,
              lineHeight: 17,
            },
            b: {
              color: XT_COLORS.sky,
              fontFamily: XT_FONT_FAMILY,
              fontSize: 11.5,
              fontWeight: 700,
              lineHeight: 17,
            },
            sep: {
              color: XT_COLORS.subtle,
              fontFamily: XT_FONT_FAMILY,
              fontSize: 11,
              lineHeight: 17,
            },
          },
        },
        axisLine: {
          lineStyle: { color: XT_COLORS.hairline, width: 1 },
        },
        splitLine: {
          lineStyle: {
            color: [XT_COLORS.hairline, XT_COLORS.borderStrong, XT_COLORS.hairline, XT_COLORS.hairline],
            width: 1,
          },
        },
        splitArea: { show: false },
      },
      series: [
        {
          id: 'role-radar-series',
          type: 'radar',
          symbol: 'circle',
          emphasis: {
            lineStyle: { width: 2.4 },
            areaStyle: { opacity: 0.34 },
          },
          data: seriesData,
        },
      ],
    };
  }, [roleA, roleB]);

  return (
    <VizFrame
      title={`Radar de percentiles · ${roleA.peer_group_n} pares ${roleA.pos_group}`}
      headerRight={
        <div class="xt-radar-head-right">
          <div class="xt-radar-legend">
            <span class="xt-radar-legend__item">
              <span class="xt-swatch xt-swatch--green" />
              <EntityMark id={roleA.entity} />
              <span>{roleA.player_name}</span>
            </span>
            {roleB && (
              <span class="xt-radar-legend__item">
                <span class="xt-swatch xt-swatch--sky" />
                <EntityMark id={roleB.entity} />
                <span>{roleB.player_name}</span>
              </span>
            )}
          </div>
          {onExplainMetrics && (
            <button
              type="button"
              class="xt-guide-trigger xt-guide-trigger--compact"
              onClick={onExplainMetrics}
              aria-label={`Explicar las 6 métricas del radar de ${roleA.pos_group}`}
            >
              <CircleQuestionMark size={13} strokeWidth={1.8} aria-hidden="true" />
              <span>Métricas</span>
            </button>
          )}
        </div>
      }
      footerLeft="Anillos P25 · P50 (mediana) · P75 · P100 · pasa el cursor para p90"
      footerRight={`Base: n = ${roleA.peer_group_n} ${roleA.pos_group} reales (≥ 270')`}
      bodyClass="xt-viz-frame__body--chart"
    >
      <EChart
        option={option}
        resetKey={roleA.pos_group}
        minHeight={360}
        height="100%"
        ariaLabel={`Radar de 6 ejes de percentiles reales para ${roleA.player_name}${roleB ? ` frente a ${roleB.player_name}` : ''}`}
      />
    </VizFrame>
  );
}
