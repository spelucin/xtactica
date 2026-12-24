import { useEffect, useMemo, useState } from 'preact/hooks';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-preact';
import { ChartTooltip } from './ChartTooltip';
import { Pitch120x80 } from './Pitch120x80';
import { SegmentedControl } from './SegmentedControl';
import { useJsonData } from './useJsonData';
import { computeConvexHull, FIVE_LANES_ZONES, pitchToSvgPoint, polygonArea } from './pitchMath';
import type { Cap2Source } from './formationHelpers';

import { withBase } from '../../lib/paths';

interface FixedAvgPlayer {
  jersey: string;
  x: number;
  y: number;
  std_y: number;
  highlight: boolean;
}

interface DynamicRoleNode {
  role: number;
  label: string;
  x: number;
  y: number;
  std_y: number;
  highlight: boolean;
}

interface TrackingFramePlayer {
  jersey: string;
  x: number;
  y: number;
  role: number;
}

interface TrackingFrame {
  frame: number;
  time_s: number;
  ball: { x: number; y: number } | null;
  compactness_x: number;
  spread_y: number;
  hull_area_yd2: number;
  hull_polygon: Array<{ x: number; y: number }>;
  players: TrackingFramePlayer[];
}

interface TrackingDataset {
  source: Cap2Source & { fps_native?: number; fps_exported?: number };
  swap_summary: {
    jerseys: [string, string];
    fixed_gap_y: number;
    fixed_gap_dist: number;
    dynamic_gap_y: number;
    dynamic_gap_dist: number;
    fixed_3: FixedAvgPlayer;
    fixed_5: FixedAvgPlayer;
    role_3: DynamicRoleNode;
    role_5: DynamicRoleNode;
  };
  fixed_averages: FixedAvgPlayer[];
  dynamic_roles: DynamicRoleNode[];
  frames: TrackingFrame[];
}

type TrackingView = 'live' | 'fixed' | 'dynamic';

export interface RoleAssignmentDemoProps {
  dataUrl?: string;
}

export function RoleAssignmentDemo({
  dataUrl = withBase('/data/cap2-formaciones/2-6-metrica-tracking-roles.json'),
}: RoleAssignmentDemoProps) {
  const { data, error } = useJsonData<TrackingDataset>(dataUrl, 'Error cargando tracking.');

  const [view, setView] = useState<TrackingView>('live');
  const [frameIdx, setFrameIdx] = useState<number>(36);
  const [playing, setPlaying] = useState<boolean>(false);
  const [showLanes, setShowLanes] = useState<boolean>(true);
  const [showTrails, setShowTrails] = useState<boolean>(true);
  const [hoveredDot, setHoveredDot] = useState<{
    x: number;
    y: number;
    title: string;
    badge: string;
    rows: Array<{ label: string; value: string }>;
    note?: string;
  } | null>(null);

  useEffect(() => {
    if (data) {
      setFrameIdx(Math.min(36, Math.max(0, data.frames.length - 1)));
    }
  }, [data]);

  useEffect(() => {
    if (!playing || view !== 'live' || !data) return;
    const id = window.setInterval(() => {
      setFrameIdx((prev) => (prev + 1) % data.frames.length);
    }, 200); // 5 Hz playback matches exported cadence cleanly
    return () => window.clearInterval(id);
  }, [playing, view, data]);

  // Pause when leaving live view
  useEffect(() => {
    if (view !== 'live' && playing) setPlaying(false);
  }, [view]);

  const fixedHull = useMemo(() => {
    if (!data) return { pts: '', area: 0 };
    const poly = computeConvexHull(data.fixed_averages.map((p) => ({ x: p.x, y: p.y })));
    return {
      pts: poly.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '),
      area: polygonArea(poly),
    };
  }, [data]);

  const dynamicHull = useMemo(() => {
    if (!data) return { pts: '', area: 0 };
    const poly = computeConvexHull(data.dynamic_roles.map((r) => ({ x: r.x, y: r.y })));
    return {
      pts: poly.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '),
      area: polygonArea(poly),
    };
  }, [data]);

  if (error) return <div class="xt-table-empty">{error}</div>;
  if (!data || data.frames.length === 0) {
    return <div class="xt-table-empty">Cargando secuencia Metrica Sports 25 Hz…</div>;
  }

  const swapPair = new Set(data.swap_summary.jerseys);
  const currentFrame = data.frames[Math.min(frameIdx, data.frames.length - 1)];
  const liveHullPts = currentFrame.hull_polygon
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ');

  // Trailing trajectory (last 22 frames) for the two swapping jerseys (#3 and #5)
  const trailStart = Math.max(0, frameIdx - 22);
  const trail3 = data.frames
    .slice(trailStart, frameIdx + 1)
    .map((f) => f.players.find((p) => p.jersey === data.swap_summary.jerseys[0]))
    .filter((p): p is TrackingFramePlayer => Boolean(p));
  const trail5 = data.frames
    .slice(trailStart, frameIdx + 1)
    .map((f) => f.players.find((p) => p.jersey === data.swap_summary.jerseys[1]))
    .filter((p): p is TrackingFramePlayer => Boolean(p));

  const trailToPath = (pts: TrackingFramePlayer[]) =>
    pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

  const liveP3 = currentFrame.players.find((p) => p.jersey === data.swap_summary.jerseys[0]);
  const liveP5 = currentFrame.players.find((p) => p.jersey === data.swap_summary.jerseys[1]);
  const liveGapY = liveP3 && liveP5 ? Math.abs(liveP3.y - liveP5.y) : 0;

  return (
    <div class="xt-viz">
      <div class="xt-toolbar">
        <div class="xt-toolbar__row xt-toolbar__row--lined">
          <div class="xt-toolbar__slot">
            <SegmentedControl<TrackingView>
              variant="tabs"
              mode="single"
              label="Modo de reconstrucción sobre tracking 25 Hz"
              options={[
                { value: 'live', label: 'Fotograma en vivo (5 Hz de 25 Hz)' },
                { value: 'fixed', label: 'Modo A: Promedio fijo por dorsal', tone: 'red' },
                { value: 'dynamic', label: 'Modo B: Asignación dinámica (húngaro)', tone: 'green' },
              ]}
              value={view}
              onChange={setView}
            />
          </div>

          <div class="xt-toolbar__slot xt-toolbar__slot--end">
            {view === 'live' && (
              <button
                type="button"
                class={`xt-btn xt-btn--toggle${showTrails ? ' is-active' : ''}`}
                aria-pressed={showTrails}
                onClick={() => setShowTrails((v) => !v)}
              >
                Estela #3 y #5
              </button>
            )}
            <button
              type="button"
              class={`xt-btn xt-btn--toggle${showLanes ? ' is-active' : ''}`}
              aria-pressed={showLanes}
              onClick={() => setShowLanes((v) => !v)}
            >
              5 carriles
            </button>
          </div>
        </div>

        {view === 'live' && (
          <div class="xt-playback">
            <div class="xt-toolbar__slot">
              <button
                type="button"
                class={`xt-btn${playing ? ' xt-btn--toggle is-active' : ''}`}
                onClick={() => setPlaying((p) => !p)}
              >
                {playing ? (
                  <Pause size={13} strokeWidth={1.7} aria-hidden="true" />
                ) : (
                  <Play size={13} strokeWidth={1.7} aria-hidden="true" />
                )}
                <span>{playing ? 'Pausar' : 'Reproducir'}</span>
              </button>
              <button
                type="button"
                class="xt-btn"
                aria-label="Fotograma anterior"
                onClick={() => {
                  setPlaying(false);
                  setFrameIdx((i) => Math.max(0, i - 1));
                }}
              >
                <ChevronLeft size={14} strokeWidth={1.7} aria-hidden="true" />
              </button>
              <button
                type="button"
                class="xt-btn"
                aria-label="Fotograma siguiente"
                onClick={() => {
                  setPlaying(false);
                  setFrameIdx((i) => Math.min(data.frames.length - 1, i + 1));
                }}
              >
                <ChevronRight size={14} strokeWidth={1.7} aria-hidden="true" />
              </button>
            </div>

            <label class="xt-playback__scrubber">
              <span class="sr-only">Seleccionar fotograma de tracking</span>
              <input
                type="range"
                class="xt-range"
                min={0}
                max={data.frames.length - 1}
                value={frameIdx}
                onInput={(e) => {
                  setPlaying(false);
                  setFrameIdx(Number((e.target as HTMLInputElement).value));
                }}
              />
            </label>

            <span class="xt-toolbar__meta tabular">
              t = {currentFrame.time_s.toFixed(1)} s · Frame {currentFrame.frame} ({frameIdx + 1}/
              {data.frames.length})
            </span>
          </div>
        )}
      </div>

      <div class="xt-kpi-grid">
        {view === 'live' ? (
          <>
            <div class="xt-kpi-cell">
              <span class="xt-kpi-cell__k">Instante · Fotograma nativo</span>
              <span class="xt-kpi-cell__v tabular">
                {currentFrame.time_s.toFixed(1)} s · #{currentFrame.frame}
              </span>
            </div>
            <div class="xt-kpi-cell">
              <span class="xt-kpi-cell__k">Compacidad instantánea Δx(t)</span>
              <span class="xt-kpi-cell__v tabular">{currentFrame.compactness_x.toFixed(1)} yd</span>
            </div>
            <div class="xt-kpi-cell">
              <span class="xt-kpi-cell__k">Amplitud instantánea Δy(t)</span>
              <span class="xt-kpi-cell__v tabular">{currentFrame.spread_y.toFixed(1)} yd</span>
            </div>
            <div class="xt-kpi-cell">
              <span class="xt-kpi-cell__k">Hull instantáneo · Brecha #3/#5</span>
              <span class="xt-kpi-cell__v tabular">
                {Math.round(currentFrame.hull_area_yd2)} yd² · {liveGapY.toFixed(1)} yd
              </span>
            </div>
          </>
        ) : (
          <>
            <div class="xt-kpi-cell">
              <span class="xt-kpi-cell__k">Método de agregación (80 frames)</span>
              <span class="xt-kpi-cell__v">
                {view === 'fixed' ? 'Promedio fijo por dorsal' : 'EM + Algoritmo húngaro'}
              </span>
            </div>
            <div class="xt-kpi-cell">
              <span class="xt-kpi-cell__k">Separación lateral (Δy) entre #3 y #5</span>
              <span class={`xt-kpi-cell__v tabular${view === 'fixed' ? ' xt-text-red' : ''}`}>
                {view === 'fixed'
                  ? `${data.swap_summary.fixed_gap_y.toFixed(1)} yd (colapso)`
                  : `${data.swap_summary.dynamic_gap_y.toFixed(1)} yd (preservada)`}
              </span>
            </div>
            <div class="xt-kpi-cell">
              <span class="xt-kpi-cell__k">Dispersión lateral σ_y (dorsal #5 vs. R5)</span>
              <span class="xt-kpi-cell__v tabular">
                {view === 'fixed'
                  ? `±${data.swap_summary.fixed_5.std_y.toFixed(1)} yd`
                  : `±${data.swap_summary.role_5.std_y.toFixed(1)} yd`}
              </span>
            </div>
            <div class="xt-kpi-cell">
              <span class="xt-kpi-cell__k">Convex Hull de la plantilla</span>
              <span class="xt-kpi-cell__v tabular">
                {Math.round(view === 'fixed' ? fixedHull.area : dynamicHull.area)} yd²
              </span>
            </div>
          </>
        )}
      </div>

      <div class="xt-zone-panel">
        <div class="xt-zone-panel__stage">
          <Pitch120x80
            orientation="horizontal"
            scope="full"
            lineOpacity={0.75}
            title={
              view === 'live'
                ? `Metrica Sample_Game_2 · Fotograma t = ${currentFrame.time_s.toFixed(1)} s (10 jug. campo)`
                : view === 'fixed'
                  ? 'Modo A · Promedio fijo por dorsal (dorsales #3 y #5 colapsan en y = 35.7)'
                  : 'Modo B · Plantilla móvil EM + Algoritmo húngaro (roles R3 y R5 separados 48.2 yd)'
            }
            ariaLabel="Reconstrucción de formación sobre tracking Metrica Sports 25 Hz en cancha 120 por 80"
            attribution="Sample_Game_2 · 25 Hz → 5 Hz"
            footerLeft="Permuta real de dorsales #3 y #5 · Periodo 1 (07:06–07:22)"
            tooltip={
              <ChartTooltip
                visible={hoveredDot !== null}
                xPct={hoveredDot ? ((hoveredDot.x + 2) / 124) * 100 : 50}
                yPct={hoveredDot ? ((hoveredDot.y + 2) / 84) * 100 : 50}
                title={hoveredDot?.title ?? ''}
                badge={hoveredDot?.badge}
                rows={hoveredDot?.rows ?? []}
                note={hoveredDot?.note}
              />
            }
            overlay={
              <g pointer-events="none">
                {view === 'live' &&
                  currentFrame.players.map((p) => {
                    const { sx, sy } = pitchToSvgPoint(p.x, p.y, 'horizontal');
                    const isSwap = swapPair.has(p.jersey);
                    return (
                      <text
                        key={`lv-${p.jersey}`}
                        x={sx}
                        y={sy + 3.8 > 78.5 ? sy - 2.9 : sy + 3.8}
                        text-anchor="middle"
                        fill={isSwap ? '#EEF2EE' : '#98A59B'}
                        font-family="Golos Text, sans-serif"
                        font-size={isSwap ? '2.2' : '1.85'}
                        font-weight={isSwap ? '700' : '500'}
                        paint-order="stroke"
                        stroke="#0D120F"
                        stroke-width="2.8"
                        stroke-linejoin="round"
                        vector-effect="non-scaling-stroke"
                      >
                        #{p.jersey}→R{p.role + 1}
                      </text>
                    );
                  })}

                {view === 'fixed' &&
                  data.fixed_averages.map((p) => {
                    const { sx, sy } = pitchToSvgPoint(p.x, p.y, 'horizontal');
                    return (
                      <text
                        key={`fx-${p.jersey}`}
                        x={sx}
                        y={sy + 4.0 > 78.5 ? sy - 2.9 : sy + 4.0}
                        text-anchor="middle"
                        fill={p.highlight ? '#E84C3D' : '#C5CFC7'}
                        font-family="Golos Text, sans-serif"
                        font-size={p.highlight ? '2.35' : '1.95'}
                        font-weight={p.highlight ? '700' : '500'}
                        paint-order="stroke"
                        stroke="#0D120F"
                        stroke-width="2.8"
                        stroke-linejoin="round"
                        vector-effect="non-scaling-stroke"
                      >
                        #{p.jersey} (y={p.y.toFixed(1)})
                      </text>
                    );
                  })}

                {view === 'dynamic' &&
                  data.dynamic_roles.map((r) => {
                    const { sx, sy } = pitchToSvgPoint(r.x, r.y, 'horizontal');
                    return (
                      <text
                        key={`dy-${r.role}`}
                        x={sx}
                        y={sy + 4.0 > 78.5 ? sy - 2.9 : sy + 4.0}
                        text-anchor="middle"
                        fill={r.highlight ? '#3B9E62' : '#C5CFC7'}
                        font-family="Golos Text, sans-serif"
                        font-size={r.highlight ? '2.35' : '1.95'}
                        font-weight={r.highlight ? '700' : '500'}
                        paint-order="stroke"
                        stroke="#0D120F"
                        stroke-width="2.8"
                        stroke-linejoin="round"
                        vector-effect="non-scaling-stroke"
                      >
                        {r.label} (y={r.y.toFixed(1)})
                      </text>
                    );
                  })}
              </g>
            }
          >
            {showLanes && (
              <g pointer-events="none">
                {FIVE_LANES_ZONES.map((lane) => (
                  <rect
                    key={lane.id}
                    x={lane.x}
                    y={lane.y}
                    width={lane.w}
                    height={lane.h}
                    fill={lane.tone === 'teal' ? 'rgba(63, 181, 168, 0.045)' : 'none'}
                    stroke="#232E27"
                    stroke-width="0.7"
                    stroke-dasharray="4 4"
                    vector-effect="non-scaling-stroke"
                  />
                ))}
              </g>
            )}

            {/* VISTA LIVE */}
            {view === 'live' && (
              <>
                {liveHullPts && (
                  <polygon
                    points={liveHullPts}
                    fill="rgba(59, 158, 98, 0.1)"
                    stroke="#3B9E62"
                    stroke-width="0.95"
                    vector-effect="non-scaling-stroke"
                    pointer-events="none"
                  />
                )}
                {showTrails && (
                  <g pointer-events="none">
                    {trail3.length > 1 && (
                      <path
                        d={trailToPath(trail3)}
                        fill="none"
                        stroke="#DDA448"
                        stroke-width="1.45"
                        stroke-opacity="0.9"
                        vector-effect="non-scaling-stroke"
                      />
                    )}
                    {trail5.length > 1 && (
                      <path
                        d={trailToPath(trail5)}
                        fill="none"
                        stroke="#56A3D9"
                        stroke-width="1.45"
                        stroke-opacity="0.9"
                        vector-effect="non-scaling-stroke"
                      />
                    )}
                  </g>
                )}
                {currentFrame.ball && (
                  <circle
                    cx={currentFrame.ball.x}
                    cy={currentFrame.ball.y}
                    r={1.15}
                    fill="#EEF2EE"
                    stroke="#0B0F0C"
                    stroke-width="0.8"
                    vector-effect="non-scaling-stroke"
                  />
                )}
                <g>
                  {currentFrame.players.map((p) => {
                    const is3 = p.jersey === data.swap_summary.jerseys[0];
                    const is5 = p.jersey === data.swap_summary.jerseys[1];
                    const stroke = is3 ? '#DDA448' : is5 ? '#56A3D9' : '#98A59B';
                    return (
                      <g
                        key={`p-${p.jersey}`}
                        style={{ cursor: 'pointer' }}
                        onMouseEnter={() =>
                          setHoveredDot({
                            x: p.x,
                            y: p.y,
                            title: `Dorsal #${p.jersey}`,
                            badge: `Rol R${p.role + 1}`,
                            rows: [
                              { label: 'Instante', value: `t = ${currentFrame.time_s.toFixed(1)} s` },
                              { label: 'Coordenadas', value: `(${p.x.toFixed(1)}, ${p.y.toFixed(1)})` },
                            ],
                            note:
                              is3 || is5
                                ? 'Jugador involucrado en la permuta de bandas (#3 ↔ #5).'
                                : undefined,
                          })
                        }
                        onMouseLeave={() => setHoveredDot(null)}
                      >
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r={is3 || is5 ? 2.25 : 1.85}
                          fill="#121814"
                          stroke={stroke}
                          stroke-width={is3 || is5 ? '1.3' : '0.9'}
                          vector-effect="non-scaling-stroke"
                        />
                        <text
                          x={p.x}
                          y={p.y}
                          text-anchor="middle"
                          dominant-baseline="central"
                          fill="#EEF2EE"
                          font-family="Golos Text, sans-serif"
                          font-size="1.75"
                          font-weight="700"
                        >
                          {p.jersey}
                        </text>
                      </g>
                    );
                  })}
                </g>
              </>
            )}

            {/* VISTA MODO A: PROMEDIO FIJO POR DORSAL */}
            {view === 'fixed' && (
              <>
                {fixedHull.pts && (
                  <polygon
                    points={fixedHull.pts}
                    fill="rgba(232, 76, 61, 0.08)"
                    stroke="#E84C3D"
                    stroke-width="0.95"
                    stroke-dasharray="4 3"
                    vector-effect="non-scaling-stroke"
                    pointer-events="none"
                  />
                )}
                {/* Línea horizontal que expone el colapso de #3 y #5 sobre y = 35.7 */}
                <line
                  x1={data.swap_summary.fixed_3.x}
                  y1={data.swap_summary.fixed_3.y}
                  x2={data.swap_summary.fixed_5.x}
                  y2={data.swap_summary.fixed_5.y}
                  stroke="#E84C3D"
                  stroke-width="1.35"
                  vector-effect="non-scaling-stroke"
                />
                {data.fixed_averages.map((p) => (
                  <g
                    key={`fa-${p.jersey}`}
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() =>
                      setHoveredDot({
                        x: p.x,
                        y: p.y,
                        title: `Promedio dorsal #${p.jersey}`,
                        badge: p.highlight ? 'Colapso' : 'Estable',
                        rows: [
                          { label: 'Media (x, y)', value: `(${p.x.toFixed(1)}, ${p.y.toFixed(1)})` },
                          { label: 'Dispersión lateral σy', value: `±${p.std_y.toFixed(1)} yd` },
                        ],
                        note: p.highlight
                          ? 'Al promediar por dorsal fijo tras la permuta, el centroide cae en el centro.'
                          : undefined,
                      })
                    }
                    onMouseLeave={() => setHoveredDot(null)}
                  >
                    {p.highlight && (
                      <ellipse
                        cx={p.x}
                        cy={p.y}
                        rx={4.5}
                        ry={Math.max(2.5, p.std_y * 0.55)}
                        fill="rgba(232, 76, 61, 0.12)"
                        stroke="#E84C3D"
                        stroke-width="0.9"
                        stroke-dasharray="3 2.5"
                        vector-effect="non-scaling-stroke"
                      />
                    )}
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={p.highlight ? 2.3 : 1.9}
                      fill="#121814"
                      stroke={p.highlight ? '#E84C3D' : '#98A59B'}
                      stroke-width={p.highlight ? '1.3' : '0.9'}
                      vector-effect="non-scaling-stroke"
                    />
                    <text
                      x={p.x}
                      y={p.y}
                      text-anchor="middle"
                      dominant-baseline="central"
                      fill="#EEF2EE"
                      font-family="Golos Text, sans-serif"
                      font-size="1.75"
                      font-weight="700"
                    >
                      {p.jersey}
                    </text>
                  </g>
                ))}
              </>
            )}

            {/* VISTA MODO B: ASIGNACIÓN DINÁMICA DE ROLES */}
            {view === 'dynamic' && (
              <>
                {dynamicHull.pts && (
                  <polygon
                    points={dynamicHull.pts}
                    fill="rgba(59, 158, 98, 0.11)"
                    stroke="#3B9E62"
                    stroke-width="1"
                    vector-effect="non-scaling-stroke"
                    pointer-events="none"
                  />
                )}
                {/* Línea que demuestra la separación de 48.2 yd entre R3 y R5 */}
                <line
                  x1={data.swap_summary.role_3.x}
                  y1={data.swap_summary.role_3.y}
                  x2={data.swap_summary.role_5.x}
                  y2={data.swap_summary.role_5.y}
                  stroke="#3B9E62"
                  stroke-width="1.25"
                  stroke-dasharray="4 3"
                  vector-effect="non-scaling-stroke"
                />
                {data.dynamic_roles.map((r) => (
                  <g
                    key={`dr-${r.role}`}
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() =>
                      setHoveredDot({
                        x: r.x,
                        y: r.y,
                        title: `Plantilla ${r.label}`,
                        badge: r.highlight ? 'Rescatado' : 'Rol EM',
                        rows: [
                          { label: 'Centro del rol (x, y)', value: `(${r.x.toFixed(1)}, ${r.y.toFixed(1)})` },
                          { label: 'Dispersión lateral σy', value: `±${r.std_y.toFixed(1)} yd` },
                        ],
                        note: r.highlight
                          ? 'El algoritmo húngaro preserva ambos carriles separados aunque cambien los dorsales.'
                          : undefined,
                      })
                    }
                    onMouseLeave={() => setHoveredDot(null)}
                  >
                    {r.highlight && (
                      <ellipse
                        cx={r.x}
                        cy={r.y}
                        rx={3.8}
                        ry={Math.max(2.2, r.std_y * 0.55)}
                        fill="rgba(59, 158, 98, 0.12)"
                        stroke="#3B9E62"
                        stroke-width="0.9"
                        stroke-dasharray="3 2.5"
                        vector-effect="non-scaling-stroke"
                      />
                    )}
                    <circle
                      cx={r.x}
                      cy={r.y}
                      r={r.highlight ? 2.3 : 1.9}
                      fill="#121814"
                      stroke={r.highlight ? '#3B9E62' : '#98A59B'}
                      stroke-width={r.highlight ? '1.3' : '0.9'}
                      vector-effect="non-scaling-stroke"
                    />
                    <text
                      x={r.x}
                      y={r.y}
                      text-anchor="middle"
                      dominant-baseline="central"
                      fill="#EEF2EE"
                      font-family="Golos Text, sans-serif"
                      font-size="1.65"
                      font-weight="700"
                    >
                      {r.label}
                    </text>
                  </g>
                ))}
              </>
            )}
          </Pitch120x80>
        </div>

        <aside class="xt-zone-panel__aside" aria-live="polite">
          <div class="xt-zone-info">
            <div class="xt-zone-info__k">Diagnóstico de la permuta (#3 ↔ #5)</div>
            <div class="xt-zone-info__title">
              {view === 'live'
                ? 'Tracking 25 Hz → 5 Hz en vivo'
                : view === 'fixed'
                  ? 'Colapso por dorsal fijo'
                  : 'Estructura rescatada (húngaro)'}
            </div>
            <p class="xt-zone-info__desc">
              {view === 'live'
                ? 'Durante 15.8 s de juego real, los dorsales #3 (verde) y #5 (rojo) cruzan carriles. Cada fotograma reasigna los 10 jugadores de campo al rol mínimo sin atarlos a su camiseta.'
                : view === 'fixed'
                  ? 'Promediar por dorsal aplasta ambos futbolistas exactamente en y = 35.7 (brecha lateral 0.0 yd) con σ_y = 18.3 yd en el #5: la amplitud real de las bandas desaparece del mapa.'
                  : 'La optimización EM + algoritmo húngaro (Bialkowski et al., 2014) mantiene la separación real de 48.2 yd entre los roles R3 (y = 59.5) y R5 (y = 11.3, σ_y = 3.3 yd).'}
            </p>
          </div>

          <div class="xt-partner-list tabular">
            <div class="xt-zone-info__k">Comparativa cuantitativa (80 frames)</div>
            <div class="xt-tooltip__row">
              <span class="xt-tooltip__label">Fijo #3 vs. #5 (y)</span>
              <span class="xt-tooltip__val xt-text-red">
                {data.swap_summary.fixed_3.y.toFixed(1)} vs. {data.swap_summary.fixed_5.y.toFixed(1)} (Δy ={' '}
                {data.swap_summary.fixed_gap_y.toFixed(1)})
              </span>
            </div>
            <div class="xt-tooltip__row">
              <span class="xt-tooltip__label">Dinámico R3 vs. R5 (y)</span>
              <span class="xt-tooltip__val">
                {data.swap_summary.role_3.y.toFixed(1)} vs. {data.swap_summary.role_5.y.toFixed(1)} (Δy ={' '}
                {data.swap_summary.dynamic_gap_y.toFixed(1)})
              </span>
            </div>
            <div class="xt-tooltip__row">
              <span class="xt-tooltip__label">Rango Δx(t) real</span>
              <span class="xt-tooltip__val">31.7 – 46.6 yd</span>
            </div>
            <div class="xt-tooltip__row">
              <span class="xt-tooltip__label">Rango Hull real</span>
              <span class="xt-tooltip__val">1,185 – 1,693 yd²</span>
            </div>
          </div>

          <div class="xt-zone-legend">
            <span class="xt-zone-legend__row">
              <span class="xt-swatch xt-swatch--green" />
              Dorsal #3 / Roles dinámicos EM + húngaro
            </span>
            <span class="xt-zone-legend__row">
              <span class="xt-swatch xt-swatch--red" />
              Dorsal #5 / Colapso de promedio por camiseta
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
}
