import { useMemo, useState } from 'preact/hooks';
import { Pitch120x80 } from './Pitch120x80';
import { SegmentedControl } from './SegmentedControl';
import { ChartTooltip } from './ChartTooltip';
import { SplitMetricBar } from './SplitMetricBar';
import { StepLineChart, type StepSeries } from './StepLineChart';
import { EntityMark } from './EntityMark';
import { useJsonData } from './useJsonData';
import { VizFrame } from '../charts/VizFrame';
import { XT_COLORS, XT_FONT_FAMILY } from '../charts/xtacticaTheme';
import { pitchToSvgPoint, type PitchOrientation } from './pitchMath';
import type { EntityId } from '../../data/entities';

import { withBase } from '../../lib/paths';

interface Cap4Shot {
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
  is_penalty: boolean;
  is_set_piece: boolean;
  is_cutback: boolean;
  zone: string;
  assist_player: string | null;
}

interface TeamShotSummary {
  name: string;
  entity: EntityId;
  goals: number;
  shots: number;
  non_pen_shots: number;
  on_target: number;
  xg: number;
  npxg: number;
  npxg_per_shot: number;
  open_play_xg: number;
  set_piece_xg: number;
  penalties: number;
  cutback_shots: number;
  cutback_xg: number;
  xa_total: number;
}

interface ShotUpsetDataset {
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
  teams: Record<string, TeamShotSummary>;
  monte_carlo: {
    trials: number;
    home_win_pct: number;
    draw_pct: number;
    away_win_pct: number;
    exact_score_pct: number;
    expected_pts_home: number;
    expected_pts_away: number;
  };
  shots: Cap4Shot[];
}

type TeamFilter = 'all' | 'home' | 'away';
type ScopeFilter = 'all' | 'open_play' | 'set_piece';

const OUTCOME_ES: Record<string, string> = {
  Goal: 'Gol',
  Saved: 'Atajado',
  'Saved to Post': 'Atajado al palo',
  Blocked: 'Bloqueado',
  'Off T': 'Desviado',
  Wayward: 'Desviado',
  Post: 'Palo',
};

const BODY_ES: Record<string, string> = {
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
  'From Keeper': 'Desde arquero',
  Other: 'Penal / otro',
};

function formatMinute(s: Cap4Shot): string {
  if (s.period === 1 && s.minute >= 45) return `45+${s.minute - 45}'`;
  if (s.period === 2 && s.minute >= 90) return `90+${s.minute - 90}'`;
  return `${s.minute}'`;
}

function timelineMin(s: Cap4Shot): number {
  const frac = s.second / 60;
  if (s.period === 1) return Math.min(45, s.minute + frac);
  return Math.min(97, s.minute + frac);
}

function shotRadius(xg: number): number {
  return 1.15 + Math.sqrt(Math.max(xg, 0.01)) * 3.05;
}

export function ShotCreationExplorer({
  dataUrl = withBase('/data/cap4-momentos/4-2-finalizacion-xg-upset.json'),
}: {
  dataUrl?: string;
}) {
  const { data, error } = useJsonData<ShotUpsetDataset>(dataUrl, 'Error cargando mapa de remates.');
  const [teamFilter, setTeamFilter] = useState<TeamFilter>('all');
  const [scope, setScope] = useState<ScopeFilter>('all');
  const [orientation, setOrientation] = useState<PitchOrientation>('vertical');
  const [activeShotId, setActiveShotId] = useState<string | null>(null);

  const homeName = data?.teams_order[0] ?? 'Venezuela';
  const awayName = data?.teams_order[1] ?? 'México';
  const home = data ? data.teams[homeName] : null;
  const away = data ? data.teams[awayName] : null;

  const scopedShots = useMemo(() => {
    if (!data) return [];
    return data.shots.filter((s) => {
      if (scope === 'open_play') return !s.is_set_piece;
      if (scope === 'set_piece') return s.is_set_piece;
      return true;
    });
  }, [data, scope]);

  const visibleShots = useMemo(() => {
    if (teamFilter === 'home') return scopedShots.filter((s) => s.team === homeName);
    if (teamFilter === 'away') return scopedShots.filter((s) => s.team === awayName);
    return scopedShots;
  }, [scopedShots, teamFilter, homeName, awayName]);

  const liveStats = useMemo(() => {
    const hShots = scopedShots.filter((s) => s.team === homeName);
    const aShots = scopedShots.filter((s) => s.team === awayName);
    const sum = (arr: Cap4Shot[]) => arr.reduce((acc, s) => acc + s.xg, 0);
    const hXg = sum(hShots);
    const aXg = sum(aShots);
    const hNp = hShots.filter((s) => !s.is_penalty);
    const aNp = aShots.filter((s) => !s.is_penalty);
    return {
      homeXg: hXg,
      awayXg: aXg,
      homeShots: hShots.length,
      awayShots: aShots.length,
      homeNpPerShot: hNp.length ? sum(hNp) / hNp.length : 0,
      awayNpPerShot: aNp.length ? sum(aNp) / aNp.length : 0,
    };
  }, [scopedShots, homeName, awayName]);

  const raceSeries: StepSeries[] = useMemo(() => {
    if (!data) return [];
    const build = (tName: string, tone: 'green' | 'red'): StepSeries => {
      const tShots = scopedShots
        .filter((s) => s.team === tName)
        .sort((a, b) => a.period - b.period || a.minute - b.minute || a.second - b.second);
      let cum = 0;
      return {
        name: tName,
        tone,
        points: tShots.map((s) => {
          cum += s.xg;
          const isGoal = s.outcome === 'Goal';
          const tag = s.is_penalty ? 'Penal' : (PATTERN_ES[s.play_pattern] ?? s.play_pattern);
          return {
            id: s.id,
            minute: timelineMin(s),
            minuteLabel: formatMinute(s),
            value: cum,
            label: `${s.player}${isGoal ? ' · Gol' : ''}`,
            highlight: isGoal,
            meta: `+${s.xg.toFixed(2)} xG · ${OUTCOME_ES[s.outcome] ?? s.outcome} (${tag})`,
          };
        }),
      };
    };
    const out: StepSeries[] = [];
    if (teamFilter !== 'away') out.push(build(homeName, 'green'));
    if (teamFilter !== 'home') out.push(build(awayName, 'red'));
    return out;
  }, [data, scopedShots, teamFilter, homeName, awayName]);

  if (error) return <div class="xt-table-empty">{error}</div>;
  if (!data || !home || !away) {
    return <div class="xt-table-empty">Cargando remates y simulación Monte Carlo…</div>;
  }

  const activeShot = visibleShots.find((s) => s.id === activeShotId) ?? null;
  const activeSvgPos = activeShot ? pitchToSvgPoint(activeShot.x, activeShot.y, orientation) : null;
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

  const mc = data.monte_carlo;
  const gzLabelPos = pitchToSvgPoint(108, 28.5, orientation);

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
                { value: 'home', label: `${home.name} (${home.goals})`, tone: 'green', entity: home.entity },
                { value: 'away', label: `${away.name} (${away.goals})`, tone: 'red', entity: away.entity },
              ]}
              value={teamFilter}
              onChange={(v) => {
                setTeamFilter(v);
                setActiveShotId(null);
              }}
            />
          </div>

          <div class="xt-toolbar__slot xt-toolbar__slot--end">
            <SegmentedControl<ScopeFilter>
              variant="segmented"
              mode="single"
              label="Filtrar origen de remate"
              options={[
                { value: 'all', label: 'Todos' },
                { value: 'open_play', label: 'Juego abierto' },
                { value: 'set_piece', label: 'ABP y penales' },
              ]}
              value={scope}
              onChange={(v) => {
                setScope(v);
                setActiveShotId(null);
              }}
            />
          </div>
        </div>

        <div class="xt-toolbar__sub">
          <SegmentedControl<PitchOrientation>
            variant="segmented"
            mode="single"
            label="Orientación del mapa"
            options={[
              { value: 'vertical', label: 'Vertical (paralelo)' },
              { value: 'horizontal', label: 'Horizontal (ancho)' },
            ]}
            value={orientation}
            onChange={setOrientation}
          />
          <span class="xt-toolbar__meta tabular">
            {visibleShots.length} remates · {visibleShots.reduce((a, s) => a + s.xg, 0).toFixed(2)} xG mostrados
          </span>
        </div>
      </div>

      <div class="xt-metric-strip">
        <SplitMetricBar
          metric={
            scope === 'open_play'
              ? 'xG en juego abierto'
              : scope === 'set_piece'
                ? 'xG en ABP y penales'
                : 'xG total acumulado'
          }
          leftLabel={home.name}
          leftEntity={home.entity}
          leftValue={liveStats.homeXg}
          rightLabel={away.name}
          rightEntity={away.entity}
          rightValue={liveStats.awayXg}
        />
        <SplitMetricBar
          metric="Calidad media sin penal (npxG/tiro)"
          leftLabel={home.name}
          leftEntity={home.entity}
          leftValue={liveStats.homeNpPerShot}
          rightLabel={away.name}
          rightEntity={away.entity}
          rightValue={liveStats.awayNpPerShot}
          format={(v) => v.toFixed(3)}
        />
        <SplitMetricBar
          metric="Volumen de remates"
          leftLabel={home.name}
          leftEntity={home.entity}
          leftValue={liveStats.homeShots}
          rightLabel={away.name}
          rightEntity={away.entity}
          rightValue={liveStats.awayShots}
          format={(v) => String(Math.round(v))}
        />
      </div>

      <VizFrame
        title={`Simulación Monte Carlo (${mc.trials.toLocaleString('es-ES')} repeticiones desde el xG real)`}
        headerRight={
          <span class="xt-toolbar__meta tabular">
            Marcador 1–0 exacto: <strong>{mc.exact_score_pct.toFixed(1)}%</strong> · xPts{' '}
            <strong>{mc.expected_pts_home.toFixed(2)}</strong> vs.{' '}
            <strong>{mc.expected_pts_away.toFixed(2)}</strong>
          </span>
        }
      >
        <div class="xt-mc-wrap tabular">
          <div
            class="xt-mc-bar"
            role="img"
            aria-label={`Probabilidades Monte Carlo: Venezuela ${mc.home_win_pct}%, empate ${mc.draw_pct}%, México ${mc.away_win_pct}%`}
          >
            <div class="xt-mc-seg xt-mc-seg--home" style={{ width: `${mc.home_win_pct}%` }}>
              <span>{mc.home_win_pct.toFixed(1)}%</span>
            </div>
            <div class="xt-mc-seg xt-mc-seg--draw" style={{ width: `${mc.draw_pct}%` }}>
              <span>{mc.draw_pct.toFixed(1)}%</span>
            </div>
            <div class="xt-mc-seg xt-mc-seg--away" style={{ width: `${mc.away_win_pct}%` }}>
              <span>{mc.away_win_pct.toFixed(1)}%</span>
            </div>
          </div>
          <div class="xt-mc-legend">
            <span class="xt-zone-legend__row">
              <EntityMark id={home.entity} />
              <span class="xt-swatch xt-swatch--green" />
              <span>
                Triunfo {home.name}: {mc.home_win_pct.toFixed(1)}% ({mc.expected_pts_home.toFixed(2)} xPts)
              </span>
            </span>
            <span class="xt-zone-legend__row">
              <span class="xt-swatch" style={{ background: XT_COLORS.amber }} />
              <span>Empate: {mc.draw_pct.toFixed(1)}%</span>
            </span>
            <span class="xt-zone-legend__row">
              <EntityMark id={away.entity} />
              <span class="xt-swatch xt-swatch--red" />
              <span>
                Triunfo {away.name}: {mc.away_win_pct.toFixed(1)}% ({mc.expected_pts_away.toFixed(2)} xPts)
              </span>
            </span>
          </div>
        </div>
      </VizFrame>

      <div class={`xt-cap4-shot-grid${orientation === 'vertical' ? ' xt-cap4-shot-grid--side' : ''}`}>
        <Pitch120x80
          orientation={orientation}
          scope="attacking-half"
          title={
            <>
              <EntityMark id={home.entity} />
              <span>{home.name} 1–0</span>
              <EntityMark id={away.entity} />
              <span>{away.name} · Mapa de tiros</span>
            </>
          }
          ariaLabel="Mapa de tiros de Venezuela 1-0 México en Copa América 2024"
          attribution={`${data.source.competition} ${data.source.season} · match_id ${data.source.match_id}`}
          overlay={
            <g pointer-events="none" font-family={XT_FONT_FAMILY}>
              <text
                x={gzLabelPos.sx}
                y={gzLabelPos.sy}
                text-anchor="middle"
                fill={XT_COLORS.amber}
                font-size="2.1"
                opacity="0.72"
              >
                Zona Dorada
              </text>
            </g>
          }
          tooltip={
            <ChartTooltip
              visible={activeShot !== null}
              xPct={tooltipPos.xPct}
              yPct={tooltipPos.yPct}
              title={activeShot ? activeShot.player : ''}
              badge={activeShot ? `${formatMinute(activeShot)} · ${activeShot.team}` : undefined}
              rows={
                activeShot
                  ? [
                      { label: 'xG StatsBomb', value: activeShot.xg.toFixed(3) },
                      { label: 'Resultado', value: OUTCOME_ES[activeShot.outcome] ?? activeShot.outcome },
                      {
                        label: 'Origen',
                        value: activeShot.is_penalty
                          ? 'Penal'
                          : activeShot.is_cutback
                            ? 'Cutback (pase atrás)'
                            : (PATTERN_ES[activeShot.play_pattern] ?? activeShot.play_pattern),
                      },
                      { label: 'Zona', value: activeShot.zone },
                      { label: 'Golpeo', value: BODY_ES[activeShot.body_part] ?? activeShot.body_part },
                      ...(activeShot.assist_player
                        ? [{ label: 'Asistencia', value: activeShot.assist_player }]
                        : []),
                    ]
                  : []
              }
            />
          }
        >
          {/* Contorno sutil de Zona Dorada (102–114, 30–50) */}
          <rect
            x={102}
            y={30}
            width={12}
            height={20}
            fill={XT_COLORS.amber}
            fill-opacity="0.06"
            stroke={XT_COLORS.amber}
            stroke-width="0.75"
            stroke-dasharray="3 3"
            opacity="0.65"
            vector-effect="non-scaling-stroke"
            pointer-events="none"
          />

          {visibleShots.map((shot) => {
            const isHome = shot.team === homeName;
            const color = isHome ? XT_COLORS.green : XT_COLORS.red;
            const isGoal = shot.outcome === 'Goal';
            const isActive = activeShotId === shot.id;
            const r = shotRadius(shot.xg);

            return (
              <g
                key={shot.id}
                style={{ cursor: 'pointer' }}
                tabIndex={0}
                role="button"
                aria-label={`${shot.player} (${formatMinute(shot)}): ${shot.xg.toFixed(2)} xG, ${OUTCOME_ES[shot.outcome] ?? shot.outcome}`}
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
                    stroke={XT_COLORS.heading}
                    stroke-width={isActive ? '1.4' : '1.05'}
                    vector-effect="non-scaling-stroke"
                  />
                )}
                {shot.is_cutback && !isGoal && (
                  <circle
                    cx={shot.x}
                    cy={shot.y}
                    r={r + 0.9}
                    fill="none"
                    stroke={XT_COLORS.amber}
                    stroke-width="1"
                    vector-effect="non-scaling-stroke"
                  />
                )}
                {isActive && (
                  <circle
                    cx={shot.x}
                    cy={shot.y}
                    r={r + 1.9}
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
                  fill-opacity={isGoal ? 0.92 : isActive ? 0.88 : 0.45}
                  stroke={isGoal ? XT_COLORS.heading : color}
                  stroke-width={isGoal ? '1.15' : isActive ? '1.3' : '0.85'}
                  vector-effect="non-scaling-stroke"
                />
              </g>
            );
          })}
        </Pitch120x80>

        <StepLineChart
          title={
            scope === 'open_play'
              ? 'Carrera de xG en juego abierto'
              : scope === 'set_piece'
                ? 'Carrera de xG en ABP y penales'
                : 'Carrera de xG acumulado (xG Race Chart)'
          }
          yLabel="xG"
          maxMinute={98}
          series={raceSeries}
          attribution="Sincronizado: pasa sobre un remate o escalón"
          activePointId={activeShotId}
          onSelectPoint={setActiveShotId}
        />
      </div>

      <div class="xt-shot-legend text-sm text-muted">
        <span class="xt-zone-legend__row">
          <EntityMark id={home.entity} />
          <span class="xt-swatch xt-swatch--green" />
          <span>
            {home.name} ({home.goals} gol · {home.shots} tiros · {home.xg.toFixed(2)} xG)
          </span>
        </span>
        <span class="xt-zone-legend__row">
          <EntityMark id={away.entity} />
          <span class="xt-swatch xt-swatch--red" />
          <span>
            {away.name} ({away.goals} goles · {away.shots} tiros · {away.xg.toFixed(2)} xG)
          </span>
        </span>
        <span class="xt-zone-legend__row">
          <span class="xt-ring-swatch" aria-hidden="true" />
          <span>Doble aro blanco = gol · Aro ámbar = cutback · Radio ∝ √xG</span>
        </span>
      </div>
    </div>
  );
}
