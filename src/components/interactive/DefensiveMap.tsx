import { useMemo, useState } from 'preact/hooks';
import { Pitch120x80 } from './Pitch120x80';
import { SegmentedControl } from './SegmentedControl';
import { ChartTooltip } from './ChartTooltip';
import { EntityMark } from './EntityMark';
import { useJsonData } from './useJsonData';
import { pitchToSvgPoint } from './pitchMath';

import { withBase } from '../../lib/paths';

interface DefensiveAction {
  minute: number;
  period: number;
  player: string;
  type: string;
  x: number;
  y: number;
  counterpress: boolean;
}

interface TeamDefensiveData {
  ppda: number | null;
  avg_defensive_height_x: number | null;
  total_actions: number;
  actions: DefensiveAction[];
}

interface DefensiveDataset {
  source: {
    provider: string;
    dataset_url: string;
    competition: string;
    match_id: number;
    pitch_standard: string;
  };
  teams: Record<string, TeamDefensiveData>;
}

export interface DefensiveMapProps {
  dataUrl?: string;
}

type TeamKey = 'Argentina' | 'France';
type ActionFilter = 'all' | 'Pressure' | 'Duel' | 'Interception' | 'Foul Committed';

const TYPE_ES: Record<string, string> = {
  Pressure: 'Presión',
  Duel: 'Entrada (Tackle)',
  Interception: 'Intercepción',
  'Foul Committed': 'Falta táctica',
};

const TYPE_COLOR: Record<string, string> = {
  Pressure: '#3B9E62',
  Duel: '#56A3D9',
  Interception: '#DDA448',
  'Foul Committed': '#E84C3D',
};

export function DefensiveMap({
  dataUrl = withBase('/data/arg-fra-2022/defensive_actions.json'),
}: DefensiveMapProps) {
  const { data, error } = useJsonData<DefensiveDataset>(dataUrl, 'Error cargando acciones defensivas.');
  const [team, setTeam] = useState<TeamKey>('Argentina');
  const [actionFilter, setActionFilter] = useState<ActionFilter>('all');
  const [counterpressOnly, setCounterpressOnly] = useState<boolean>(false);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const teamData = data?.teams[team] ?? null;

  const filteredActions = useMemo(() => {
    if (!teamData) return [];
    return teamData.actions
      .filter((a) => (actionFilter === 'all' ? true : a.type === actionFilter))
      .filter((a) => (counterpressOnly ? a.counterpress : true));
  }, [teamData, actionFilter, counterpressOnly]);

  if (error) return <div class="xt-table-empty">{error}</div>;
  if (!data || !teamData) {
    return <div class="xt-table-empty">Cargando acciones defensivas (StatsBomb Open Data)…</div>;
  }

  const accent = team === 'Argentina' ? '#3B9E62' : '#E84C3D';
  const teamLabel = team === 'France' ? 'Francia' : 'Argentina';
  const teamEntity = team === 'France' ? 'france' : 'argentina';
  const counterpressCount = teamData.actions.filter((a) => a.counterpress).length;
  const highZoneCount = teamData.actions.filter((a) => a.x >= 48).length;

  const hovered = hoveredIdx !== null ? (filteredActions[hoveredIdx] ?? null) : null;
  const hoverSvg = hovered ? pitchToSvgPoint(hovered.x, hovered.y, 'horizontal') : null;
  const tooltipPos = hoverSvg
    ? {
        xPct: ((hoverSvg.sx - -3) / 126) * 100,
        yPct: ((hoverSvg.sy - -2) / 84) * 100,
      }
    : { xPct: 50, yPct: 50 };

  const attribution = `match_id ${data.source.match_id} · zona PPDA x ≥ 48`;

  return (
    <div class="xt-viz">
      <div class="xt-toolbar">
        <div class="xt-toolbar__row xt-toolbar__row--lined">
          <div class="xt-toolbar__slot">
            <SegmentedControl<TeamKey>
              variant="tabs"
              mode="single"
              label="Seleccionar equipo defensivo"
              options={[
                { value: 'Argentina', label: 'Argentina', tone: 'green', entity: 'argentina' },
                { value: 'France', label: 'Francia', tone: 'red', entity: 'france' },
              ]}
              value={team}
              onChange={(next) => {
                setTeam(next);
                setHoveredIdx(null);
              }}
            />
          </div>

          <div class="xt-toolbar__slot xt-toolbar__slot--end">
            <button
              type="button"
              class={`xt-btn xt-btn--toggle${counterpressOnly ? ' is-active' : ''}`}
              aria-pressed={counterpressOnly}
              onClick={() => {
                setCounterpressOnly((prev) => !prev);
                setHoveredIdx(null);
              }}
            >
              Solo tras pérdida
            </button>
          </div>
        </div>

        <div class="xt-toolbar__sub">
          <SegmentedControl<ActionFilter>
            variant="segmented"
            mode="single"
            label="Filtrar tipo de acción defensiva"
            options={[
              { value: 'all', label: 'Todas' },
              { value: 'Pressure', label: 'Presiones' },
              { value: 'Duel', label: 'Entradas' },
              { value: 'Interception', label: 'Intercepciones' },
              { value: 'Foul Committed', label: 'Faltas' },
            ]}
            value={actionFilter}
            onChange={(next) => {
              setActionFilter(next);
              setHoveredIdx(null);
            }}
          />
          <span class="xt-toolbar__meta">{filteredActions.length} eventos mostrados</span>
        </div>
      </div>

      <div class="xt-kpi-grid">
        <div class="xt-kpi-cell">
          <span class="xt-kpi-cell__k">PPDA (zona x ≥ 48)</span>
          <span class="xt-kpi-cell__v tabular">{teamData.ppda?.toFixed(2) ?? '—'}</span>
        </div>
        <div class="xt-kpi-cell">
          <span class="xt-kpi-cell__k">Altura defensiva media</span>
          <span class="xt-kpi-cell__v tabular">
            x = {teamData.avg_defensive_height_x?.toFixed(1) ?? '—'}
          </span>
        </div>
        <div class="xt-kpi-cell">
          <span class="xt-kpi-cell__k">Acciones en zona PPDA</span>
          <span class="xt-kpi-cell__v tabular">
            {highZoneCount} / {teamData.total_actions}
          </span>
        </div>
        <div class="xt-kpi-cell">
          <span class="xt-kpi-cell__k">Presión tras pérdida</span>
          <span class="xt-kpi-cell__v tabular">{counterpressCount}</span>
        </div>
      </div>

      <div class="xt-shot-stage">
        <Pitch120x80
          orientation="horizontal"
          scope="full"
          title={
            <>
              <EntityMark id={teamEntity} />
              <span>Acciones defensivas · {teamLabel}</span>
            </>
          }
          ariaLabel={`Acciones defensivas de ${teamLabel} sobre cancha 120 por 80`}
          attribution={attribution}
        >
          {/* PPDA 60% attacking zone shade (x >= 48) */}
          <rect
            x={48}
            y={0}
            width={72}
            height={80}
            fill="rgba(221, 164, 72, 0.045)"
            pointer-events="none"
          />
          <line
            x1={48}
            y1={0}
            x2={48}
            y2={80}
            stroke="#DDA448"
            stroke-width="0.95"
            stroke-dasharray="4 3"
            vector-effect="non-scaling-stroke"
            pointer-events="none"
          />

          {/* Average defensive height line */}
          {teamData.avg_defensive_height_x !== null && (
            <line
              x1={teamData.avg_defensive_height_x}
              y1={0}
              x2={teamData.avg_defensive_height_x}
              y2={80}
              stroke={team === 'Argentina' ? '#3B9E62' : '#56A3D9'}
              stroke-width="1.35"
              vector-effect="non-scaling-stroke"
              pointer-events="none"
            />
          )}

          {/* Action markers coloreados por tipo de acción defensiva */}
          {filteredActions.map((act, idx) => {
            const isHovered = hoveredIdx === idx;
            const dotColor = TYPE_COLOR[act.type] ?? accent;
            return (
              <circle
                key={`${act.period}-${act.minute}-${idx}`}
                cx={act.x}
                cy={act.y}
                r={isHovered ? 1.85 : act.counterpress ? 1.3 : 1.05}
                fill={dotColor}
                fill-opacity={isHovered ? 0.96 : act.counterpress ? 0.82 : 0.56}
                stroke={act.counterpress || isHovered ? '#EEF2EE' : dotColor}
                stroke-width={isHovered ? '1.25' : act.counterpress ? '0.95' : '0.75'}
                vector-effect="non-scaling-stroke"
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              />
            );
          })}
        </Pitch120x80>

        <ChartTooltip
          visible={hovered !== null}
          xPct={tooltipPos.xPct}
          yPct={tooltipPos.yPct}
          title={hovered ? hovered.player : ''}
          badge={hovered ? `${hovered.minute}'` : undefined}
          rows={
            hovered
              ? [
                  { label: 'Acción', value: TYPE_ES[hovered.type] ?? hovered.type },
                  { label: 'Tras pérdida', value: hovered.counterpress ? 'Sí (gegenpressing)' : 'No' },
                  { label: 'Coordenadas', value: `(${hovered.x.toFixed(1)}, ${hovered.y.toFixed(1)})` },
                ]
              : []
          }
        />

        <div class="xt-shot-legend text-sm text-muted">
          <span class="xt-zone-legend__row">
            <span class="xt-swatch xt-swatch--green" />
            <span>Presión</span>
          </span>
          <span class="xt-zone-legend__row">
            <span class="xt-swatch xt-swatch--sky" />
            <span>Entrada</span>
          </span>
          <span class="xt-zone-legend__row">
            <span class="xt-swatch xt-swatch--amber" />
            <span>Intercepción · umbral PPDA (x = 48)</span>
          </span>
          <span class="xt-zone-legend__row">
            <span class="xt-swatch xt-swatch--red" />
            <span>Falta</span>
          </span>
          <span class="xt-zone-legend__row">
            <span class="xt-ring-swatch" aria-hidden="true" />
            <span>Tras pérdida · altura media x = {teamData.avg_defensive_height_x}</span>
          </span>
        </div>
      </div>
    </div>
  );
}
