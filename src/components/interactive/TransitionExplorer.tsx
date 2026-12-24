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

interface GoalEvent {
  minute: number;
  second: number;
  sec_abs: number;
  team: string;
  player: string;
  score: string;
  home_score: number;
  away_score: number;
}

interface StateStats {
  minutes: number;
  losses: number;
  recoveries: number;
  avg_loss_x: number;
  avg_recovery_x: number;
  counterpress: number;
  counterpress_per_10m: number;
  tactical_fouls: number;
  fast_transitions: number;
  shots_15s: number;
  xg_for_15s: number;
  xg_against_15s: number;
  avg_direct_speed_yd_s: number;
}

interface TeamTransitionData {
  name: string;
  entity: EntityId;
  by_state: Record<'all' | 'tied' | 'leading' | 'trailing', StateStats>;
}

interface TransitionSeq {
  id: string;
  minute: number;
  winner: string;
  loser: string;
  winner_state: 'tied' | 'leading' | 'trailing';
  loser_state: 'tied' | 'leading' | 'trailing';
  rec_x: number;
  rec_y: number;
  end_x: number;
  end_y: number;
  loss_x: number;
  loss_y: number;
  duration_s: number;
  distance_x: number;
  direct_speed_yd_s: number;
  has_counterpress: boolean;
  has_tactical_foul: boolean;
  ended_in_shot: boolean;
  shot_xg: number;
  is_goal: boolean;
  winner_player: string;
  loser_player: string;
}

interface TransitionDataset {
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
  goal_timeline: GoalEvent[];
  teams: Record<string, TeamTransitionData>;
  transitions: TransitionSeq[];
}

type MomentMode = 'def_to_att' | 'att_to_def';
type GameStateFilter = 'all' | 'tied' | 'leading' | 'trailing';

const STATE_LABEL: Record<GameStateFilter, string> = {
  all: 'Todo el partido',
  tied: 'Empate',
  leading: 'Ventaja',
  trailing: 'Desventaja',
};

function arrowHead(x1: number, y1: number, x2: number, y2: number, size = 1.7): string {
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
  return `${x2.toFixed(2)},${y2.toFixed(2)} ${(bx + px * size * 0.5).toFixed(2)},${(by + py * size * 0.5).toFixed(2)} ${(bx - px * size * 0.5).toFixed(2)},${(by - py * size * 0.5).toFixed(2)}`;
}

export function TransitionExplorer({
  dataUrl = withBase('/data/cap4-momentos/4-4-transiciones-game-state.json'),
}: {
  dataUrl?: string;
}) {
  const { data, error } = useJsonData<TransitionDataset>(dataUrl, 'Error cargando transiciones.');
  const [selectedTeam, setSelectedTeam] = useState<string>('');
  const [moment, setMoment] = useState<MomentMode>('def_to_att');
  const [gameState, setGameState] = useState<GameStateFilter>('all');
  const [activeId, setActiveId] = useState<string | null>(null);

  const activeTeamName = useMemo(() => {
    if (!data) return '';
    return selectedTeam && data.teams[selectedTeam] ? selectedTeam : data.teams_order[0];
  }, [data, selectedTeam]);

  const home = data ? data.teams[data.teams_order[0]] : null;
  const away = data ? data.teams[data.teams_order[1]] : null;
  const team = data && activeTeamName ? data.teams[activeTeamName] : null;
  const isHome = data ? activeTeamName === data.teams_order[0] : true;
  const teamColor = isHome ? XT_COLORS.green : XT_COLORS.red;

  const stateStats = team ? team.by_state[gameState] : null;
  const allStats = team ? team.by_state.all : null;

  const visibleTransitions = useMemo(() => {
    if (!data || !activeTeamName) return [];
    return data.transitions.filter((tr) => {
      if (moment === 'def_to_att') {
        if (tr.winner !== activeTeamName) return false;
        return gameState === 'all' || tr.winner_state === gameState;
      }
      if (tr.loser !== activeTeamName) return false;
      return gameState === 'all' || tr.loser_state === gameState;
    });
  }, [data, activeTeamName, moment, gameState]);

  const keySequences = useMemo(() => {
    return [...visibleTransitions]
      .sort((a, b) => {
        const score = (x: TransitionSeq) =>
          (x.is_goal ? 100 : 0) +
          (x.ended_in_shot ? 50 + x.shot_xg * 20 : 0) +
          (x.has_tactical_foul ? 25 : 0) +
          x.distance_x * 0.25;
        return score(b) - score(a);
      })
      .slice(0, 6);
  }, [visibleTransitions]);

  const activeTr = visibleTransitions.find((t) => t.id === activeId) ?? null;

  const stateChartOption = useMemo<ECOption>(() => {
    if (!team) return {};
    const states: Array<'tied' | 'leading' | 'trailing'> = ['tied', 'leading', 'trailing'];
    const labels = states.map((s) => `${STATE_LABEL[s]}\n(${team.by_state[s].minutes.toFixed(1)}')`);
    return {
      grid: { top: 26, right: 44, bottom: 42, left: 46 },
      tooltip: {
        ...xtTooltipBase({ trigger: 'axis', axisPointer: { type: 'shadow' } }),
        formatter: (params: unknown) => {
          const items = Array.isArray(params) ? params : [];
          if (!items.length) return '';
          const idx = (items[0] as { dataIndex?: number }).dataIndex ?? 0;
          const stKey = states[idx];
          const b = team.by_state[stKey];
          return (
            `<div style="border-bottom:1px solid ${XT_COLORS.hairline};padding-bottom:4px;margin-bottom:5px;font-weight:600;color:${XT_COLORS.heading}">${escapeHtml(team.name)} · ${escapeHtml(STATE_LABEL[stKey])} (${b.minutes.toFixed(1)}')</div>` +
            `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:${XT_COLORS.muted}">Contrapresión / 10 min</span><strong>${b.counterpress_per_10m.toFixed(1)} (${b.counterpress})</strong></div>` +
            `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:${XT_COLORS.muted}">Altura media recuperación</span><strong>x = ${b.avg_recovery_x.toFixed(1)}</strong></div>` +
            `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:${XT_COLORS.muted}">Velocidad directa</span><strong>${b.avg_direct_speed_yd_s > 0 ? `${b.avg_direct_speed_yd_s.toFixed(2)} yd/s` : '—'}</strong></div>` +
            `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:${XT_COLORS.muted}">xG a favor / contra ≤15 s</span><strong>${b.xg_for_15s.toFixed(2)} / ${b.xg_against_15s.toFixed(2)}</strong></div>`
          );
        },
      },
      xAxis: {
        type: 'category',
        data: labels,
        axisLine: { lineStyle: { color: XT_COLORS.hairline } },
        axisTick: { show: false },
        axisLabel: { color: XT_COLORS.body, fontFamily: XT_FONT_FAMILY, fontSize: 11, lineHeight: 15 },
      },
      yAxis: [
        {
          type: 'value',
          name: "Contrapr./10'",
          nameTextStyle: { color: XT_COLORS.subtle, fontFamily: XT_FONT_FAMILY, fontSize: 10.5 },
          axisLine: { lineStyle: { color: XT_COLORS.hairline } },
          axisTick: { show: false },
          axisLabel: { color: XT_COLORS.muted, fontFamily: XT_FONT_FAMILY, fontSize: 11 },
          splitLine: { lineStyle: { color: XT_COLORS.gridSubtle } },
        },
        {
          type: 'value',
          name: 'Recup. x',
          min: 0,
          max: 60,
          nameTextStyle: { color: XT_COLORS.subtle, fontFamily: XT_FONT_FAMILY, fontSize: 10.5 },
          axisLine: { lineStyle: { color: XT_COLORS.hairline } },
          axisTick: { show: false },
          axisLabel: { color: XT_COLORS.muted, fontFamily: XT_FONT_FAMILY, fontSize: 11 },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: 'Contrapresiones / 10 min',
          type: 'bar',
          barMaxWidth: 22,
          animationDuration: 520,
          data: states.map((s) => team.by_state[s].counterpress_per_10m),
          itemStyle: { color: teamColor },
          label: {
            show: true,
            position: 'top',
            color: XT_COLORS.heading,
            fontFamily: XT_FONT_FAMILY,
            fontSize: 10.5,
            formatter: (p: unknown) => Number((p as { value?: number }).value ?? 0).toFixed(1),
          },
        },
        {
          name: 'Altura media recuperación (x)',
          type: 'bar',
          yAxisIndex: 1,
          barMaxWidth: 22,
          animationDuration: 520,
          data: states.map((s) => team.by_state[s].avg_recovery_x),
          itemStyle: { color: XT_COLORS.sky },
          label: {
            show: true,
            position: 'top',
            color: XT_COLORS.sky,
            fontFamily: XT_FONT_FAMILY,
            fontSize: 10.5,
            formatter: (p: unknown) => Number((p as { value?: number }).value ?? 0).toFixed(1),
          },
        },
      ],
    };
  }, [team, teamColor]);

  if (error) return <div class="xt-table-empty">{error}</div>;
  if (!data || !home || !away || !team || !stateStats || !allStats) {
    return <div class="xt-table-empty">Cargando transiciones y segmentación por Game State…</div>;
  }

  const tooltipPos = activeTr
    ? moment === 'def_to_att'
      ? {
          xPct: (((activeTr.rec_x + activeTr.end_x) / 2 - -3) / 126) * 100,
          yPct: (((activeTr.rec_y + activeTr.end_y) / 2 - -2) / 84) * 100,
        }
      : {
          xPct: ((activeTr.loss_x - -3) / 126) * 100,
          yPct: ((activeTr.loss_y - -2) / 84) * 100,
        }
    : { xPct: 50, yPct: 50 };

  const refLineX = moment === 'def_to_att' ? stateStats.avg_recovery_x : stateStats.avg_loss_x;
  const allRefLineX = moment === 'def_to_att' ? allStats.avg_recovery_x : allStats.avg_loss_x;
  const shiftDelta = refLineX - allRefLineX;

  const stateAfterGoal = (g: GoalEvent): 'tied' | 'leading' | 'trailing' => {
    const diff = isHome ? g.home_score - g.away_score : g.away_score - g.home_score;
    if (diff === 0) return 'tied';
    return diff > 0 ? 'leading' : 'trailing';
  };

  return (
    <div class="xt-viz">
      <div class="xt-toolbar">
        <div class="xt-toolbar__row xt-toolbar__row--lined">
          <div class="xt-toolbar__slot">
            <SegmentedControl<string>
              variant="tabs"
              mode="single"
              label="Seleccionar equipo"
              options={[
                { value: home.name, label: home.name, tone: 'green', entity: home.entity },
                { value: away.name, label: away.name, tone: 'red', entity: away.entity },
              ]}
              value={activeTeamName}
              onChange={(v) => {
                setSelectedTeam(v);
                setActiveId(null);
              }}
            />
          </div>

          <div class="xt-toolbar__slot xt-toolbar__slot--end">
            <SegmentedControl<MomentMode>
              variant="segmented"
              mode="single"
              label="Sentido de transición"
              options={[
                { value: 'def_to_att', label: 'Defensa → Ataque' },
                { value: 'att_to_def', label: 'Ataque → Defensa' },
              ]}
              value={moment}
              onChange={(m) => {
                setMoment(m);
                setActiveId(null);
              }}
            />
          </div>
        </div>

        <div class="xt-toolbar__sub">
          <SegmentedControl<GameStateFilter>
            variant="segmented"
            mode="single"
            label="Filtrar por estado del marcador (Game State)"
            options={[
              { value: 'all', label: `Todos (${team.by_state.all.minutes.toFixed(0)}')` },
              { value: 'tied', label: `Empate (${team.by_state.tied.minutes.toFixed(0)}')` },
              { value: 'leading', label: `Ventaja (${team.by_state.leading.minutes.toFixed(0)}')` },
              { value: 'trailing', label: `Desventaja (${team.by_state.trailing.minutes.toFixed(0)}')` },
            ]}
            value={gameState}
            onChange={(gs) => {
              setGameState(gs);
              setActiveId(null);
            }}
          />
          <span class="xt-toolbar__meta tabular">{visibleTransitions.length} secuencias visibles</span>
        </div>
      </div>

      {/* Cronología interactiva de los 6 goles: clicar salta al Game State resultante */}
      <div class="xt-goal-strip tabular" role="group" aria-label="Cronología de goles: haz clic para filtrar el Game State resultante">
        {data.goal_timeline.map((g, i) => {
          const gHome = g.team === home.name;
          const resultingState = stateAfterGoal(g);
          const isMatchState = gameState === resultingState;
          return (
            <button
              type="button"
              class={`xt-goal-chip ${gHome ? 'is-home' : 'is-away'}${isMatchState ? ' is-selected' : ''}`}
              key={`${g.minute}-${i}`}
              onClick={() => {
                setGameState((prev) => (prev === resultingState ? 'all' : resultingState));
                setActiveId(null);
              }}
              title={`Filtrar estado «${STATE_LABEL[resultingState]}» para ${team.name} tras el ${g.score}`}
            >
              <span class="xt-goal-chip__min">{g.minute}'</span>
              <EntityMark id={gHome ? home.entity : away.entity} />
              <span class="xt-goal-chip__score">{g.score}</span>
              <span class="xt-goal-chip__who">{g.player}</span>
            </button>
          );
        })}
      </div>

      {/* Cinta de KPIs del Game State activo */}
      <div class="xt-cap4-kpi-grid tabular">
        <div class="xt-cap4-kpi">
          <span class="xt-cap4-kpi__label">Contrapresión / 10'</span>
          <strong class="xt-cap4-kpi__val">{stateStats.counterpress_per_10m.toFixed(1)}</strong>
          <span class="xt-cap4-kpi__sub">
            {stateStats.counterpress} acciones ({stateStats.minutes.toFixed(1)}')
          </span>
        </div>
        <div class="xt-cap4-kpi">
          <span class="xt-cap4-kpi__label">
            Altura media {moment === 'def_to_att' ? 'recuperación' : 'pérdida'}
          </span>
          <strong class="xt-cap4-kpi__val">x = {refLineX.toFixed(1)}</strong>
          <span class="xt-cap4-kpi__sub">
            {gameState !== 'all' && Math.abs(shiftDelta) >= 0.5
              ? `${shiftDelta > 0 ? '+' : ''}${shiftDelta.toFixed(1)} yd vs. media partido`
              : moment === 'def_to_att'
                ? `${stateStats.recoveries} recuperaciones`
                : `${stateStats.losses} pérdidas`}
          </span>
        </div>
        <div class="xt-cap4-kpi">
          <span class="xt-cap4-kpi__label">Velocidad directa</span>
          <strong class="xt-cap4-kpi__val">
            {stateStats.avg_direct_speed_yd_s > 0 ? `${stateStats.avg_direct_speed_yd_s.toFixed(2)} yd/s` : '—'}
          </strong>
          <span class="xt-cap4-kpi__sub">{stateStats.fast_transitions} salidas rápidas</span>
        </div>
        <div class="xt-cap4-kpi">
          <span class="xt-cap4-kpi__label">xG ≤15 s (favor / contra)</span>
          <strong class="xt-cap4-kpi__val">
            {stateStats.xg_for_15s.toFixed(2)} / {stateStats.xg_against_15s.toFixed(2)}
          </strong>
          <span class="xt-cap4-kpi__sub">{stateStats.tactical_fouls} faltas tácticas</span>
        </div>
      </div>

      <Pitch120x80
        scope="full"
        orientation="horizontal"
        title={
          <>
            <EntityMark id={team.entity} />
            <span>
              {team.name} ·{' '}
              {moment === 'def_to_att' ? 'Defensa → Ataque (recuperaciones)' : 'Ataque → Defensa (pérdidas)'} ·{' '}
              {STATE_LABEL[gameState]}
            </span>
          </>
        }
        ariaLabel={`Transiciones de ${team.name} en Olympique de Marseille 3-3 AS Monaco`}
        attribution={`${data.source.competition} ${data.source.season} · match_id ${data.source.match_id}`}
        tooltip={
          <ChartTooltip
            visible={activeTr !== null}
            xPct={tooltipPos.xPct}
            yPct={tooltipPos.yPct}
            title={
              activeTr
                ? moment === 'def_to_att'
                  ? `Recuperación → ${activeTr.winner_player}`
                  : `Pérdida (${activeTr.loser_player})`
                : ''
            }
            badge={activeTr ? `${activeTr.minute}'` : undefined}
            rows={
              activeTr
                ? [
                    {
                      label: 'Game State',
                      value: STATE_LABEL[moment === 'def_to_att' ? activeTr.winner_state : activeTr.loser_state],
                    },
                    {
                      label: 'Avance vertical',
                      value: `${activeTr.distance_x.toFixed(1)} yd en ${activeTr.duration_s.toFixed(1)} s`,
                    },
                    {
                      label: 'Velocidad directa',
                      value: activeTr.direct_speed_yd_s > 0 ? `${activeTr.direct_speed_yd_s.toFixed(2)} yd/s` : '—',
                    },
                    {
                      label: 'Respuesta rival',
                      value: activeTr.has_tactical_foul
                        ? 'Falta táctica'
                        : activeTr.has_counterpress
                          ? 'Contrapresión inmediata'
                          : 'Sin presión inmediata',
                    },
                    ...(activeTr.ended_in_shot
                      ? [
                          {
                            label: activeTr.is_goal ? 'Gol tras transición' : 'Remate ≤15 s',
                            value: `${activeTr.shot_xg.toFixed(3)} xG`,
                          },
                        ]
                      : []),
                  ]
                : []
            }
          />
        }
        overlay={
          refLineX > 0 ? (
            <g pointer-events="none" font-family={XT_FONT_FAMILY}>
              <rect
                x={Math.min(84, refLineX + 1.0)}
                y={1.2}
                width={34.5}
                height={4.8}
                fill={XT_COLORS.canvas}
                fill-opacity="0.9"
                stroke={teamColor}
                stroke-width="0.7"
                vector-effect="non-scaling-stroke"
              />
              <text
                x={Math.min(85.2, refLineX + 2.2)}
                y={4.4}
                fill={teamColor}
                font-size="2.1"
                font-weight="600"
              >
                {STATE_LABEL[gameState]} x = {refLineX.toFixed(1)}
              </text>
              {gameState !== 'all' && Math.abs(shiftDelta) >= 1.5 && (
                <>
                  <rect
                    x={Math.min(88, allRefLineX + 1.0)}
                    y={73.8}
                    width={29}
                    height={4.6}
                    fill={XT_COLORS.canvas}
                    fill-opacity="0.82"
                    stroke={XT_COLORS.hairline}
                    stroke-width="0.65"
                    vector-effect="non-scaling-stroke"
                  />
                  <text
                    x={Math.min(89.2, allRefLineX + 2.1)}
                    y={76.9}
                    fill={XT_COLORS.subtle}
                    font-size="1.95"
                  >
                    Media 90' x = {allRefLineX.toFixed(1)}
                  </text>
                </>
              )}
            </g>
          ) : null
        }
      >
        {/* Línea fantasma de la media de todo el partido al filtrar un Game State */}
        {gameState !== 'all' && allRefLineX > 0 && (
          <line
            x1={allRefLineX}
            y1={0}
            x2={allRefLineX}
            y2={80}
            stroke={XT_COLORS.subtle}
            stroke-width="1"
            stroke-dasharray="2 3"
            opacity="0.65"
            vector-effect="non-scaling-stroke"
            pointer-events="none"
          />
        )}

        {refLineX > 0 && (
          <line
            x1={refLineX}
            y1={0}
            x2={refLineX}
            y2={80}
            stroke={teamColor}
            stroke-width="1.4"
            stroke-dasharray="5 3"
            opacity="0.9"
            vector-effect="non-scaling-stroke"
            pointer-events="none"
          />
        )}

        {moment === 'def_to_att' &&
          visibleTransitions.map((tr) => {
            const isActive = activeId === tr.id;
            const col = tr.ended_in_shot ? XT_COLORS.amber : teamColor;
            const head = arrowHead(tr.rec_x, tr.rec_y, tr.end_x, tr.end_y, isActive ? 2.25 : 1.65);
            const dim = activeId !== null && !isActive;
            return (
              <g
                key={tr.id}
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => setActiveId(tr.id)}
                onClick={() => setActiveId(tr.id)}
                onMouseLeave={() => setActiveId(null)}
              >
                <line
                  x1={tr.rec_x}
                  y1={tr.rec_y}
                  x2={tr.end_x}
                  y2={tr.end_y}
                  stroke={col}
                  stroke-width={isActive ? '2.35' : tr.ended_in_shot ? '1.8' : '1.15'}
                  opacity={dim ? 0.16 : isActive ? 1 : tr.ended_in_shot ? 0.96 : 0.64}
                  vector-effect="non-scaling-stroke"
                />
                {head && (
                  <polygon points={head} fill={col} opacity={dim ? 0.16 : isActive || tr.ended_in_shot ? 1 : 0.72} />
                )}
                <circle
                  cx={tr.rec_x}
                  cy={tr.rec_y}
                  r={isActive ? 1.45 : 0.95}
                  fill={col}
                  opacity={dim ? 0.2 : 1}
                  stroke={XT_COLORS.canvas}
                  stroke-width="0.7"
                  vector-effect="non-scaling-stroke"
                />
                {tr.is_goal && (
                  <circle
                    cx={tr.end_x}
                    cy={tr.end_y}
                    r={2.25}
                    fill="none"
                    stroke={XT_COLORS.heading}
                    stroke-width="1.2"
                    vector-effect="non-scaling-stroke"
                  />
                )}
              </g>
            );
          })}

        {moment === 'att_to_def' &&
          visibleTransitions.map((tr) => {
            const isActive = activeId === tr.id;
            const dim = activeId !== null && !isActive;
            const col = tr.ended_in_shot
              ? XT_COLORS.red
              : tr.has_tactical_foul
                ? XT_COLORS.amber
                : tr.has_counterpress
                  ? XT_COLORS.teal
                  : XT_COLORS.muted;

            if (tr.has_tactical_foul) {
              const sz = isActive ? 3.2 : 2.35;
              return (
                <rect
                  key={tr.id}
                  x={tr.loss_x - sz / 2}
                  y={tr.loss_y - sz / 2}
                  width={sz}
                  height={sz}
                  fill={col}
                  fill-opacity={dim ? 0.2 : isActive ? 1 : 0.9}
                  stroke={XT_COLORS.heading}
                  stroke-width="0.9"
                  vector-effect="non-scaling-stroke"
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={() => setActiveId(tr.id)}
                  onClick={() => setActiveId(tr.id)}
                  onMouseLeave={() => setActiveId(null)}
                />
              );
            }

            return (
              <g
                key={tr.id}
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => setActiveId(tr.id)}
                onClick={() => setActiveId(tr.id)}
                onMouseLeave={() => setActiveId(null)}
              >
                {tr.ended_in_shot && (
                  <circle
                    cx={tr.loss_x}
                    cy={tr.loss_y}
                    r={2.8}
                    fill="none"
                    stroke={XT_COLORS.heading}
                    stroke-width="1"
                    opacity={dim ? 0.2 : 1}
                    vector-effect="non-scaling-stroke"
                  />
                )}
                <circle
                  cx={tr.loss_x}
                  cy={tr.loss_y}
                  r={isActive ? 2.15 : tr.ended_in_shot ? 1.8 : 1.35}
                  fill={col}
                  fill-opacity={dim ? 0.2 : isActive ? 1 : 0.82}
                  stroke={XT_COLORS.canvas}
                  stroke-width="0.75"
                  vector-effect="non-scaling-stroke"
                />
              </g>
            );
          })}
      </Pitch120x80>

      <div class="xt-shot-legend text-sm text-muted">
        {moment === 'def_to_att' ? (
          <>
            <span class="xt-zone-legend__row">
              <span class="xt-swatch" style={{ background: teamColor }} />
              <span>Transición ofensiva (recuperación → punto más adelantado ≤15 s)</span>
            </span>
            <span class="xt-zone-legend__row">
              <span class="xt-swatch" style={{ background: XT_COLORS.amber }} />
              <span>Ámbar = culminó en remate ≤15 s (aro blanco = gol)</span>
            </span>
          </>
        ) : (
          <>
            <span class="xt-zone-legend__row">
              <span class="xt-swatch" style={{ background: XT_COLORS.teal }} />
              <span>Pérdida con contrapresión inmediata</span>
            </span>
            <span class="xt-zone-legend__row">
              <span class="xt-swatch" style={{ background: XT_COLORS.amber }} />
              <span>Cuadro ámbar = falta táctica</span>
            </span>
            <span class="xt-zone-legend__row">
              <span class="xt-swatch xt-swatch--red" />
              <span>Aro rojo/blanco = pérdida que concedió tiro ≤15 s</span>
            </span>
          </>
        )}
      </div>

      <div class="xt-cap4-pair">
        <VizFrame
          title={
            <>
              <EntityMark id={team.entity} />
              <span>Efecto del Game State · {team.name}</span>
            </>
          }
          footerLeft="Contrapresiones / 10 min vs. altura media de recuperación (eje x)"
          bodyClass="xt-viz-frame__body--chart"
        >
          <EChart
            option={stateChartOption}
            height={260}
            minHeight={260}
            ariaLabel={`Comparación por estado del marcador para ${team.name}`}
          />
        </VizFrame>

        <VizFrame
          title="Secuencias decisivas en este filtro"
          footerLeft="Pasa el cursor sobre una fila para iluminarla en la cancha"
        >
          <div class="xt-cap4-table-wrap">
            {keySequences.length === 0 ? (
              <div class="xt-table-empty">Sin transiciones destacadas en este tramo.</div>
            ) : (
              <table class="xt-cap4-table tabular">
                <thead>
                  <tr>
                    <th>Min</th>
                    <th>Protagonista</th>
                    <th class="is-num">Avance</th>
                    <th class="is-num">Vel.</th>
                    <th class="is-num">Desenlace</th>
                  </tr>
                </thead>
                <tbody>
                  {keySequences.map((tr) => {
                    const isActive = activeId === tr.id;
                    const who = moment === 'def_to_att' ? tr.winner_player : tr.loser_player;
                    const outcome = tr.is_goal
                      ? `Gol (${tr.shot_xg.toFixed(2)} xG)`
                      : tr.ended_in_shot
                        ? `Tiro (${tr.shot_xg.toFixed(2)} xG)`
                        : tr.has_tactical_foul
                          ? 'Falta táctica'
                          : tr.has_counterpress
                            ? 'Contrapresión'
                            : 'Salida viva';
                    return (
                      <tr
                        key={tr.id}
                        class={`xt-cap4-row-clickable${isActive ? ' is-selected' : ''}`}
                        onMouseEnter={() => setActiveId(tr.id)}
                        onClick={() => setActiveId(tr.id)}
                        onMouseLeave={() => setActiveId(null)}
                      >
                        <td>{tr.minute}'</td>
                        <td class="xt-cap4-table__name">{who}</td>
                        <td class="is-num">{tr.distance_x.toFixed(0)} yd</td>
                        <td class="is-num">
                          {tr.direct_speed_yd_s > 0 ? `${tr.direct_speed_yd_s.toFixed(1)}` : '—'}
                        </td>
                        <td class={`is-num${tr.is_goal ? ' xt-cap4-table__em' : ''}`}>{outcome}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </VizFrame>
      </div>
    </div>
  );
}
