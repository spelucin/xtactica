import { useMemo, useState } from 'preact/hooks';
import { Pitch120x80 } from './Pitch120x80';
import { SegmentedControl } from './SegmentedControl';
import { ChartTooltip } from './ChartTooltip';
import { SplitMetricBar } from './SplitMetricBar';
import { StepLineChart, type StepSeries } from './StepLineChart';
import { EntityMark } from './EntityMark';
import { useJsonData } from './useJsonData';
import { pitchToSvgPoint, type PitchOrientation } from './pitchMath';

import { withBase } from '../../lib/paths';

export interface ShotRecord {
  id: string;
  team: string;
  player: string;
  minute: number;
  second: number;
  period: number;
  x: number;
  y: number;
  xg: number;
  outcome: string;
  body_part: string;
  play_pattern: string;
  shot_type: string;
}

export interface ShotsDataset {
  source: {
    provider: string;
    dataset_url: string;
    competition: string;
    match_id: number;
    pitch_standard: string;
  };
  match: {
    id: number;
    home_team: string;
    away_team: string;
    score: string;
    date: string;
  };
  shots: ShotRecord[];
}

export interface ShotMapProps {
  dataUrl?: string;
  showRaceChart?: boolean;
  defaultScope?: 'all' | 'non-penalty';
}

type TeamFilter = 'all' | 'home' | 'away';
type ShotScope = 'all' | 'non-penalty';

const SHORT_NAMES: Record<string, string> = {
  'Lionel Andrés Messi Cuccittini': 'L. Messi',
  'Ángel Fabián Di María Hernández': 'Á. Di María',
  'Alexis Mac Allister': 'A. Mac Allister',
  'Rodrigo Javier De Paul': 'R. De Paul',
  'Julián Álvarez': 'J. Álvarez',
  'Enzo Fernandez': 'E. Fernández',
  'Lautaro Javier Martínez': 'L. Martínez',
  'Gonzalo Ariel Montiel': 'G. Montiel',
  'Kylian Mbappé Lottin': 'K. Mbappé',
  'Randal Kolo Muani': 'R. Kolo Muani',
  'Adrien Rabiot': 'A. Rabiot',
  'Youssouf Fofana': 'Y. Fofana',
};

const OUTCOME_ES: Record<string, string> = {
  Goal: 'Gol',
  Saved: 'Atajado',
  Blocked: 'Bloqueado',
  'Off T': 'Desviado',
  Wayward: 'Desviado',
  Post: 'Palo',
};

const BODY_PART_ES: Record<string, string> = {
  'Left Foot': 'Pie izquierdo',
  'Right Foot': 'Pie derecho',
  Head: 'Cabeza',
  Other: 'Otro',
};

const PATTERN_ES: Record<string, string> = {
  'Regular Play': 'Jugada elaborada',
  'From Counter': 'Contraataque',
  'From Corner': 'Desde córner',
  'From Free Kick': 'Desde tiro libre',
  'From Throw In': 'Desde saque de banda',
  'From Goal Kick': 'Desde saque de meta',
  Other: 'Penal / otro',
};

function shortName(full: string): string {
  if (SHORT_NAMES[full]) return SHORT_NAMES[full];
  const parts = full.split(' ');
  if (parts.length <= 2) return full;
  return `${parts[0][0]}. ${parts[parts.length - 1]}`;
}

function formatMinute(shot: ShotRecord): string {
  if (shot.period === 1 && shot.minute >= 45) return `45+${shot.minute - 45}'`;
  if (shot.period === 2 && shot.minute >= 90) return `90+${shot.minute - 90}'`;
  if (shot.period === 4 && shot.minute >= 120) return `120+${shot.minute - 120}'`;
  return `${shot.minute}'`;
}

function timelineMinute(shot: ShotRecord): number {
  const frac = shot.second / 60;
  if (shot.period === 1) return Math.min(45, shot.minute + frac);
  if (shot.period === 2) return Math.min(90, shot.minute + frac);
  if (shot.period === 3) return 90 + Math.min(15, Math.max(0, shot.minute - 90) + frac);
  return 105 + Math.min(20, Math.max(0, shot.minute - 105) + frac);
}

function shotRadius(xg: number): number {
  return 1.05 + Math.sqrt(Math.max(xg, 0.01)) * 3.1;
}

export function ShotMap({
  dataUrl = withBase('/data/arg-fra-2022/shots.json'),
  showRaceChart = true,
  defaultScope = 'all',
}: ShotMapProps) {
  const { data, error } = useJsonData<ShotsDataset>(dataUrl, 'Error cargando datos.');
  const [teamFilter, setTeamFilter] = useState<TeamFilter>('all');
  const [shotScope, setShotScope] = useState<ShotScope>(defaultScope);
  const [orientation, setOrientation] = useState<PitchOrientation>('vertical');
  const [activeShotId, setActiveShotId] = useState<string | null>(null);

  const scopedShots = useMemo(() => {
    if (!data) return [];
    return data.shots
      .filter((s) => s.period < 5)
      .filter((s) => (shotScope === 'non-penalty' ? s.shot_type !== 'Penalty' : true));
  }, [data, shotScope]);

  const visibleShots = useMemo(() => {
    if (!data) return [];
    if (teamFilter === 'home') return scopedShots.filter((s) => s.team === data.match.home_team);
    if (teamFilter === 'away') return scopedShots.filter((s) => s.team === data.match.away_team);
    return scopedShots;
  }, [data, scopedShots, teamFilter]);

  const summary = useMemo(() => {
    if (!data) return null;
    const home = scopedShots.filter((s) => s.team === data.match.home_team);
    const away = scopedShots.filter((s) => s.team === data.match.away_team);
    const sumXg = (arr: ShotRecord[]) => arr.reduce((acc, s) => acc + s.xg, 0);
    const homeXg = sumXg(home);
    const awayXg = sumXg(away);
    return {
      homeCount: home.length,
      awayCount: away.length,
      homeGoals: home.filter((s) => s.outcome === 'Goal').length,
      awayGoals: away.filter((s) => s.outcome === 'Goal').length,
      homeXg,
      awayXg,
      homeXgPerShot: home.length > 0 ? homeXg / home.length : 0,
      awayXgPerShot: away.length > 0 ? awayXg / away.length : 0,
    };
  }, [data, scopedShots]);

  const raceSeries: StepSeries[] = useMemo(() => {
    if (!data) return [];
    const buildTeamSeries = (teamName: string, tone: 'green' | 'red'): StepSeries => {
      const teamShots = scopedShots
        .filter((s) => s.team === teamName)
        .sort((a, b) => a.period - b.period || a.minute - b.minute || a.second - b.second);
      let cumulative = 0;
      return {
        name: teamName === 'France' ? 'Francia' : teamName,
        tone,
        points: teamShots.map((s) => {
          cumulative += s.xg;
          const isGoal = s.outcome === 'Goal';
          const typeTag = s.shot_type === 'Penalty' ? 'Penal' : (PATTERN_ES[s.play_pattern] ?? s.play_pattern);
          return {
            id: s.id,
            minute: timelineMinute(s),
            minuteLabel: formatMinute(s),
            value: cumulative,
            label: `${shortName(s.player)}${isGoal ? ' · Gol' : ''}`,
            highlight: isGoal,
            meta: `+${s.xg.toFixed(2)} xG · ${OUTCOME_ES[s.outcome] ?? s.outcome} (${typeTag})`,
          };
        }),
      };
    };

    const result: StepSeries[] = [];
    if (teamFilter !== 'away') result.push(buildTeamSeries(data.match.home_team, 'green'));
    if (teamFilter !== 'home') result.push(buildTeamSeries(data.match.away_team, 'red'));
    return result;
  }, [data, scopedShots, teamFilter]);

  if (error) {
    return <div class="xt-table-empty">{error}</div>;
  }

  if (!data || !summary) {
    return <div class="xt-table-empty">Cargando remates reales (StatsBomb Open Data)…</div>;
  }

  const activeShot = visibleShots.find((s) => s.id === activeShotId) ?? null;
  const activeSvgPos = activeShot
    ? pitchToSvgPoint(activeShot.x, activeShot.y, orientation)
    : null;

  const tooltipPos = (() => {
    if (!activeSvgPos) return { xPct: 50, yPct: 50 };
    if (orientation === 'vertical') {
      return {
        xPct: ((activeSvgPos.sx - -2) / 84) * 100,
        yPct: ((activeSvgPos.sy - -3) / 65) * 100,
      };
    }
    return {
      xPct: ((activeSvgPos.sx - 58) / 65) * 100,
      yPct: ((activeSvgPos.sy - -2) / 84) * 100,
    };
  })();

  const attribution = `match_id ${data.source.match_id} · ${data.match.score}`;

  return (
    <div class="xt-viz">
      <div class="xt-toolbar">
        <div class="xt-toolbar__row xt-toolbar__row--lined">
          <div class="xt-toolbar__slot">
            <SegmentedControl<TeamFilter>
              variant="tabs"
              mode="single"
              label="Filtrar remates por equipo"
              options={[
                { value: 'all', label: 'Ambos equipos' },
                { value: 'home', label: 'Argentina', tone: 'green', entity: 'argentina' },
                { value: 'away', label: 'Francia', tone: 'red', entity: 'france' },
              ]}
              value={teamFilter}
              onChange={setTeamFilter}
            />
          </div>

          <div class="xt-toolbar__slot xt-toolbar__slot--end">
            <SegmentedControl<PitchOrientation>
              variant="segmented"
              mode="single"
              label="Orientación del mapa de tiros"
              options={[
                { value: 'vertical', label: 'Vertical' },
                { value: 'horizontal', label: 'Horizontal' },
              ]}
              value={orientation}
              onChange={setOrientation}
            />
          </div>
        </div>

        <div class="xt-toolbar__sub">
          <SegmentedControl<ShotScope>
            variant="segmented"
            mode="single"
            label="Filtrar penales"
            options={[
              { value: 'all', label: 'Todos los tiros (xG)' },
              { value: 'non-penalty', label: 'Sin penales (NPxG)' },
            ]}
            value={shotScope}
            onChange={setShotScope}
          />
          <span class="xt-toolbar__meta">{visibleShots.length} remates mostrados</span>
        </div>
      </div>

      <div class="xt-metric-strip">
        <SplitMetricBar
          metric={shotScope === 'non-penalty' ? 'NPxG acumulado' : 'xG acumulado'}
          leftLabel="Argentina"
          leftEntity="argentina"
          leftValue={summary.homeXg}
          rightLabel="Francia"
          rightEntity="france"
          rightValue={summary.awayXg}
        />
        <SplitMetricBar
          metric="Volumen de tiros"
          leftLabel="Argentina"
          leftEntity="argentina"
          leftValue={summary.homeCount}
          rightLabel="Francia"
          rightEntity="france"
          rightValue={summary.awayCount}
          format={(v) => String(Math.round(v))}
        />
        <SplitMetricBar
          metric="Calidad media (xG/tiro)"
          leftLabel="Argentina"
          leftEntity="argentina"
          leftValue={summary.homeXgPerShot}
          rightLabel="Francia"
          rightEntity="france"
          rightValue={summary.awayXgPerShot}
          format={(v) => v.toFixed(3)}
        />
      </div>

      <div class="xt-shot-stage">
        <Pitch120x80
          orientation={orientation}
          scope="attacking-half"
          title={
            <>
              <span>Mapa de tiros ·</span>
              <EntityMark id="argentina" />
              <span>Argentina vs.</span>
              <EntityMark id="france" />
              <span>Francia ({data.match.score})</span>
            </>
          }
          ariaLabel={`Mapa de tiros Argentina vs. Francia (${data.match.score})`}
          attribution={attribution}
        >
          {visibleShots.map((shot) => {
            const isHome = shot.team === data.match.home_team;
            const color = isHome ? '#3B9E62' : '#E84C3D';
            const isGoal = shot.outcome === 'Goal';
            const isActive = activeShotId === shot.id;
            const r = shotRadius(shot.xg);

            return (
              <g
                key={shot.id}
                style={{ cursor: 'pointer' }}
                tabIndex={0}
                role="button"
                aria-label={`${shortName(shot.player)} (${formatMinute(shot)}): ${shot.xg.toFixed(2)} xG, ${OUTCOME_ES[shot.outcome] ?? shot.outcome}`}
                onMouseEnter={() => setActiveShotId(shot.id)}
                onFocus={() => setActiveShotId(shot.id)}
                onClick={() => setActiveShotId(shot.id)}
                onMouseLeave={() => setActiveShotId(null)}
              >
                {isGoal && (
                  <circle
                    cx={shot.x}
                    cy={shot.y}
                    r={r + 1.0}
                    fill="none"
                    stroke="#EEF2EE"
                    stroke-width={isActive ? '1.35' : '1'}
                    vector-effect="non-scaling-stroke"
                  />
                )}
                {isActive && (
                  <circle
                    cx={shot.x}
                    cy={shot.y}
                    r={r + 1.8}
                    fill="none"
                    stroke={color}
                    stroke-width="1"
                    stroke-dasharray="4 3"
                    vector-effect="non-scaling-stroke"
                  />
                )}
                <circle
                  cx={shot.x}
                  cy={shot.y}
                  r={r}
                  fill={color}
                  fill-opacity={isGoal ? 0.92 : isActive ? 0.85 : 0.42}
                  stroke={isGoal ? '#EEF2EE' : color}
                  stroke-width={isGoal ? '1.1' : isActive ? '1.25' : '0.85'}
                  vector-effect="non-scaling-stroke"
                />
              </g>
            );
          })}
        </Pitch120x80>

        <ChartTooltip
          visible={activeShot !== null}
          xPct={tooltipPos.xPct}
          yPct={tooltipPos.yPct}
          title={activeShot ? shortName(activeShot.player) : ''}
          badge={activeShot ? formatMinute(activeShot) : undefined}
          rows={
            activeShot
              ? [
                  { label: 'xG StatsBomb', value: activeShot.xg.toFixed(3) },
                  { label: 'Resultado', value: OUTCOME_ES[activeShot.outcome] ?? activeShot.outcome },
                  {
                    label: 'Tipo',
                    value:
                      activeShot.shot_type === 'Penalty'
                        ? 'Penal'
                        : (PATTERN_ES[activeShot.play_pattern] ?? activeShot.play_pattern),
                  },
                  {
                    label: 'Golpeo',
                    value: BODY_PART_ES[activeShot.body_part] ?? activeShot.body_part,
                  },
                  {
                    label: 'Coordenadas',
                    value: `(${activeShot.x.toFixed(1)}, ${activeShot.y.toFixed(1)})`,
                  },
                ]
              : []
          }
        />

        <div class="xt-shot-legend text-sm text-muted">
          <span class="xt-zone-legend__row">
            <EntityMark id="argentina" />
            <span class="xt-swatch xt-swatch--green" />
            <span>Argentina ({summary.homeGoals} goles · {summary.homeCount} tiros)</span>
          </span>
          <span class="xt-zone-legend__row">
            <EntityMark id="france" />
            <span class="xt-swatch xt-swatch--red" />
            <span>Francia ({summary.awayGoals} goles · {summary.awayCount} tiros)</span>
          </span>
          <span class="xt-zone-legend__row">
            <span class="xt-ring-swatch" aria-hidden="true" />
            <span>Doble contorno = gol · Radio proporcional a √xG</span>
          </span>
        </div>
      </div>

      {showRaceChart && (
        <StepLineChart
          title={
            shotScope === 'non-penalty'
              ? 'Evolución acumulada de NPxG (sin penales · tiempo regular + prórroga)'
              : 'Evolución acumulada de xG (tiempo regular + prórroga)'
          }
          yLabel={shotScope === 'non-penalty' ? 'NPxG' : 'xG'}
          maxMinute={125}
          series={raceSeries}
          activePointId={activeShotId}
          onSelectPoint={setActiveShotId}
        />
      )}
    </div>
  );
}
