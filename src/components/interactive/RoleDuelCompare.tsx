import { useMemo, useState } from 'preact/hooks';
import { EChart } from '../charts/EChart';
import { VizFrame } from '../charts/VizFrame';
import type { ECOption } from '../charts/echartsCore';
import { escapeHtml, XT_COLORS, XT_FONT_FAMILY, xtTooltipBase } from '../charts/xtacticaTheme';
import { EntityMark } from './EntityMark';
import { PhaseLayerToggle } from './PhaseLayerToggle';
import { PlayerPortrait } from './PlayerPortrait';
import { RoleHeatmap } from './RoleHeatmap';
import { RoleGlyph } from '../icons/TacticalIcons';
import { useJsonData } from './useJsonData';
import type { RoleEntry, RolesDossierDataset } from './roleTypes';

import { withBase } from '../../lib/paths';

export interface RoleDuelCompareProps {
  dataUrl?: string;
}

const MIRROR_METRICS: Array<{
  key: string;
  label: string;
  unit: string;
  maxScale: number;
}> = [
  { key: 'interior_touch_pct', label: '% Toques carriles interiores', unit: '%', maxScale: 45 },
  { key: 'final_third_touches_p90', label: 'Toques último tercio p90', unit: 'p90', maxScale: 30 },
  { key: 'box_entries_crosses_p90', label: 'Entradas al área / centros p90', unit: 'p90', maxScale: 3.5 },
  { key: 'defensive_actions_p90', label: 'Acciones defensivas p90', unit: 'p90', maxScale: 36 },
];

function fmtVal(val: number, unit: string): string {
  return unit === '%' ? `${val.toFixed(1)}%` : val.toFixed(2);
}

/**
 * Interfaz 1 (Ficha 3.1): Duelo visual directo de dos laterales derechos reales
 * (mismo costado, misma etiqueta Right Back) con barras divergentes espejo en ECharts.
 */
export function RoleDuelCompare({
  dataUrl = withBase('/data/cap3-roles/roles_dossier.json'),
}: RoleDuelCompareProps) {
  const { data, error } = useJsonData<RolesDossierDataset>(dataUrl, 'Error cargando duelo.');
  const [rivalId, setRivalId] = useState<string>('fb-inverted');
  const [phase, setPhase] = useState<'on_ball' | 'off_ball'>('on_ball');
  const [showGuides, setShowGuides] = useState<boolean>(true);

  const fbRoles = useMemo(
    () => (data ? data.roles.filter((r) => r.pos_group === 'FB') : []),
    [data]
  );
  const roleA: RoleEntry | undefined =
    fbRoles.find((r) => r.role_id === 'fb-overlapping') ?? fbRoles[0];
  const roleB: RoleEntry | undefined =
    fbRoles.find((r) => r.role_id === rivalId) ?? fbRoles[1];

  const mirrorOption = useMemo<ECOption>(() => {
    if (!roleA || !roleB) return {};

    const rows = MIRROR_METRICS.map((m) => {
      const valA = roleA.metrics_p90[m.key] ?? 0;
      const valB = roleB.metrics_p90[m.key] ?? 0;
      const axA = roleA.radar.find((a) => a.key === m.key);
      const axB = roleB.radar.find((a) => a.key === m.key);
      const pctA = Math.min(100, (valA / m.maxScale) * 100);
      const pctB = Math.min(100, (valB / m.maxScale) * 100);
      return {
        ...m,
        valA,
        valB,
        pA: axA?.percentile ?? null,
        pB: axB?.percentile ?? null,
        median: axA?.peer_median ?? null,
        pctA,
        pctB,
      };
    });

    return {
      grid: {
        top: 16,
        bottom: 18,
        left: 220,
        right: 96,
      },
      tooltip: {
        ...xtTooltipBase({ trigger: 'axis', axisPointer: { type: 'shadow' } }),
        formatter: (params: unknown) => {
          const arr = Array.isArray(params) ? params : [params];
          const idx = (arr[0] as { dataIndex?: number } | undefined)?.dataIndex ?? 0;
          const r = rows[idx];
          if (!r) return '';
          const medLine =
            r.median !== null
              ? `<div style="margin-top:6px;padding-top:5px;border-top:1px solid ${XT_COLORS.hairline};color:${XT_COLORS.muted};font-size:12px">Mediana FB: ${escapeHtml(fmtVal(r.median, r.unit))}</div>`
              : '';
          return (
            `<div style="font-weight:700;color:${XT_COLORS.heading};margin-bottom:6px">${escapeHtml(r.label)}</div>` +
            `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:${XT_COLORS.green}">${escapeHtml(roleA.player_name)}</span><strong>${escapeHtml(fmtVal(r.valA, r.unit))}${r.pA !== null ? ` (P${r.pA})` : ''}</strong></div>` +
            `<div style="display:flex;justify-content:space-between;gap:16px;margin-top:3px"><span style="color:${XT_COLORS.sky}">${escapeHtml(roleB.player_name)}</span><strong>${escapeHtml(fmtVal(r.valB, r.unit))}${r.pB !== null ? ` (P${r.pB})` : ''}</strong></div>` +
            medLine
          );
        },
      },
      xAxis: {
        type: 'value',
        min: -130,
        max: 130,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { show: false },
        splitLine: { show: false },
      },
      yAxis: {
        type: 'category',
        inverse: true,
        data: rows.map((r) => r.label),
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: {
          color: XT_COLORS.body,
          fontFamily: XT_FONT_FAMILY,
          fontSize: 13,
          fontWeight: 500,
          margin: 14,
        },
      },
      series: [
        {
          id: 'duel-role-a',
          name: roleA.player_name,
          type: 'bar',
          stack: 'duel',
          barWidth: 14,
          animationDelay: (idx: number) => idx * 45,
          data: rows.map((r) => ({
            value: -Number(r.pctA.toFixed(1)),
            labelText: `${fmtVal(r.valA, r.unit)}${r.pA !== null ? ` · P${r.pA}` : ''}`,
          })),
          itemStyle: { color: XT_COLORS.green },
          label: {
            show: true,
            position: 'left',
            distance: 8,
            color: XT_COLORS.heading,
            fontFamily: XT_FONT_FAMILY,
            fontSize: 12,
            fontWeight: 600,
            formatter: (params: unknown) => {
              const d = (params as { data?: { labelText?: string } }).data;
              return d?.labelText ?? '';
            },
          },
          markLine: {
            silent: true,
            symbol: ['none', 'none'],
            lineStyle: { color: XT_COLORS.borderStrong, width: 1 },
            label: { show: false },
            data: [{ xAxis: 0 }],
          },
        },
        {
          id: 'duel-role-b',
          name: roleB.player_name,
          type: 'bar',
          stack: 'duel',
          barWidth: 14,
          animationDelay: (idx: number) => idx * 45 + 60,
          data: rows.map((r) => ({
            value: Number(r.pctB.toFixed(1)),
            labelText: `${fmtVal(r.valB, r.unit)}${r.pB !== null ? ` · P${r.pB}` : ''}`,
          })),
          itemStyle: { color: XT_COLORS.sky },
          label: {
            show: true,
            position: 'right',
            distance: 8,
            color: XT_COLORS.sky,
            fontFamily: XT_FONT_FAMILY,
            fontSize: 12,
            fontWeight: 600,
            formatter: (params: unknown) => {
              const d = (params as { data?: { labelText?: string } }).data;
              return d?.labelText ?? '';
            },
          },
        },
      ],
    };
  }, [roleA, roleB]);

  if (error) return <div class="xt-table-empty">{error}</div>;
  if (!data || !roleA || !roleB) {
    return <div class="xt-table-empty">Cargando duelo de laterales derechos…</div>;
  }

  const rivals = fbRoles.filter((r) => r.role_id !== roleA.role_id);

  return (
    <div class="xt-viz">
      {/* Una sola barra editorial limpia */}
      <div class="xt-duel-bar">
        <div class="xt-duel-bar__matchup">
          <span class="xt-duel-side xt-duel-side--green">
            <PlayerPortrait roleId={roleA.role_id} name={roleA.player_name} posGroup={roleA.pos_group} size="xs" tone="green" />
            <EntityMark id={roleA.entity} />
            <strong>{roleA.player_name}</strong>
            <span class="xt-inline-tag text-muted">
              <RoleGlyph roleId={roleA.role_id} size={13} />
              <span>{roleA.role_short}</span>
            </span>
          </span>
          <span class="text-muted">vs.</span>
          <label class="xt-inline-select">
            <span class="sr-only">Elegir segundo lateral derecho para comparar</span>
            <PlayerPortrait roleId={roleB.role_id} name={roleB.player_name} posGroup={roleB.pos_group} size="xs" tone="sky" />
            <RoleGlyph roleId={roleB.role_id} size={14} className="xt-text-sky" />
            <EntityMark id={roleB.entity} />
            <select
              class="xt-select xt-select--sky"
              value={roleB.role_id}
              onChange={(e) => setRivalId((e.target as HTMLSelectElement).value)}
            >
              {rivals.map((r) => (
                <option key={r.role_id} value={r.role_id}>
                  {r.player_name} · {r.role_short}
                </option>
              ))}
            </select>
          </label>
        </div>

        <PhaseLayerToggle
          phase={phase}
          onPhaseChange={setPhase}
          showGuides={showGuides}
          onToggleGuides={() => setShowGuides((v) => !v)}
          guidesLabel="Carriles + Z14"
        />
      </div>

      {/* Dos canchas KDE 120×80 frente a frente con altura igualada */}
      <div class="xt-dossier-compare__pitches">
        <RoleHeatmap role={roleA} phase={phase} tone="green" showGuides={showGuides} compact />
        <RoleHeatmap role={roleB} phase={phase} tone="sky" showGuides={showGuides} compact />
      </div>

      {/* Barras divergentes espejo en Apache ECharts */}
      <VizFrame
        title={
          <>
            Misma etiqueta (<code>Right Back</code>), perfil estadístico opuesto
          </>
        }
        headerRight={
          <div class="xt-radar-legend tabular">
            <span class="xt-radar-legend__item">
              <span class="xt-swatch xt-swatch--green" />
              <span>← {roleA.player_name}</span>
            </span>
            <span class="xt-radar-legend__item">
              <span class="xt-swatch xt-swatch--sky" />
              <span>{roleB.player_name} →</span>
            </span>
            <abbr
              class="xt-abbr text-muted"
              title={`Grupo de pares: ${roleA.peer_group_n} laterales reales con ≥ 270 min en 424 partidos`}
            >
              · n = {roleA.peer_group_n} pares FB
            </abbr>
          </div>
        }
        footerLeft={`${roleA.player_name}: mediana (${roleA.spatial_summary.on_ball.median_x.toFixed(1)}, ${roleA.spatial_summary.on_ball.median_y.toFixed(1)}) · ${roleB.player_name}: (${roleB.spatial_summary.on_ball.median_x.toFixed(1)}, ${roleB.spatial_summary.on_ball.median_y.toFixed(1)})`}
        footerRight="Misma posición nominal · roles opuestos"
        bodyClass="xt-viz-frame__body--chart"
      >
        <EChart
          option={mirrorOption}
          height={235}
          minHeight={235}
          ariaLabel={`Barras espejo comparando ${roleA.player_name} frente a ${roleB.player_name} en cuatro métricas de lateral`}
        />
      </VizFrame>
    </div>
  );
}
