import { useEffect, useMemo, useState } from 'preact/hooks';
import { ChartTooltip } from './ChartTooltip';
import { Pitch120x80 } from './Pitch120x80';
import { SegmentedControl } from './SegmentedControl';
import { EntityMark } from './EntityMark';
import { useJsonData } from './useJsonData';
import { computeConvexHull, pitchToSvgPoint, polygonArea } from './pitchMath';
import { teamNameToEntity } from '../../data/entities';
import { withBase } from '../../lib/paths';

import {
  formatAttribution,
  LINE_ES,
  positionLabelEs,
  shortPlayer,
  teamLabelEs,
  type Cap2Node,
  type Cap2Source,
  type Cap2TeamNetwork,
} from './formationHelpers';

interface CompactnessDataset {
  source: Cap2Source;
  default_team?: string;
  teams: Record<string, Cap2TeamNetwork>;
}

type PhaseTab = 'possession' | 'defense';

export interface CompactnessExplorerProps {
  dataUrl?: string;
}

export function CompactnessExplorer({
  dataUrl = withBase('/data/cap2-formaciones/2-4-isl-compacidad.json'),
}: CompactnessExplorerProps) {
  const { data, error } = useJsonData<CompactnessDataset>(dataUrl, 'Error cargando compacidad.');

  const [team, setTeam] = useState<string>('Chennaiyin');
  const [phase, setPhase] = useState<PhaseTab>('possession');
  const [trimOutlier, setTrimOutlier] = useState<boolean>(true);
  const [showLines, setShowLines] = useState<boolean>(true);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [hoveredId, setHoveredId] = useState<number | null>(null);

  useEffect(() => {
    if (!data) return;
    const keys = Object.keys(data.teams);
    // Default to Chennaiyin to showcase the dramatic 13.2 yd trimmed-compactness drop immediately
    setTeam(data.teams['Chennaiyin'] ? 'Chennaiyin' : (keys[0] ?? ''));
  }, [data]);

  const teamKeys = useMemo(() => (data ? Object.keys(data.teams) : []), [data]);
  const currentTeam = data && data.teams[team] ? data.teams[team] : null;
  const otherTeamKey = teamKeys.find((k) => k !== team) ?? null;
  const otherTeam = data && otherTeamKey ? data.teams[otherTeamKey] : null;

  useEffect(() => {
    if (!currentTeam) return;
    const outlier = currentTeam.nodes.find((n) => n.is_forward_outlier);
    setSelectedId(outlier?.player_id ?? currentTeam.nodes[0]?.player_id ?? null);
  }, [team, currentTeam]);

  const liveGeometry = useMemo(() => {
    if (!currentTeam) return null;
    const outfield = currentTeam.nodes.filter((n) => {
      if (n.position === 'Goalkeeper') return false;
      if (trimOutlier && n.is_forward_outlier) return false;
      if (phase === 'defense' && (n.def_avg_x === null || n.def_avg_y === null)) return false;
      return true;
    });
    const pts = outfield.map((n) =>
      phase === 'defense'
        ? { x: n.def_avg_x as number, y: n.def_avg_y as number }
        : { x: n.avg_x, y: n.avg_y }
    );
    if (pts.length < 3) return null;
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    const hull = computeConvexHull(pts);
    const area = polygonArea(hull);
    return {
      dx: Math.max(...xs) - Math.min(...xs),
      dy: Math.max(...ys) - Math.min(...ys),
      minX: Math.min(...xs),
      maxX: Math.max(...xs),
      hull,
      area,
      count: pts.length,
    };
  }, [currentTeam, phase, trimOutlier]);

  if (error) return <div class="xt-table-empty">{error}</div>;
  if (!data || !currentTeam || !liveGeometry) {
    return <div class="xt-table-empty">Cargando líneas y compacidad (Indian Super League 2021/22)…</div>;
  }

  const isFirst = team === teamKeys[0];
  const accent = isFirst ? '#3B9E62' : '#E84C3D';
  const accentFill = isFirst ? 'rgba(59, 158, 98, 0.12)' : 'rgba(232, 76, 61, 0.12)';
  const entityId = teamNameToEntity(team);

  const nodeMap = new Map<number, Cap2Node>();
  for (const n of currentTeam.nodes) nodeMap.set(n.player_id, n);
  const selectedNode = selectedId !== null ? (nodeMap.get(selectedId) ?? null) : null;
  const outlierNode = currentTeam.nodes.find((n) => n.is_forward_outlier) ?? null;

  const fullDx =
    phase === 'defense' ? currentTeam.vertical_compactness_def_x : currentTeam.vertical_compactness_x;
  const fullArea =
    phase === 'defense'
      ? currentTeam.convex_hull_defense.area_yd2
      : currentTeam.convex_hull_possession.area_yd2;

  const activeHullPts = liveGeometry.hull
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ');
  const fullHullPts = (
    phase === 'defense'
      ? currentTeam.convex_hull_defense.polygon
      : currentTeam.convex_hull_possession.polygon
  )
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ');

  const getCoords = (n: Cap2Node) => {
    if (phase === 'defense' && n.def_avg_x !== null && n.def_avg_y !== null) {
      return { x: n.def_avg_x, y: n.def_avg_y };
    }
    return { x: n.avg_x, y: n.avg_y };
  };

  return (
    <div class="xt-viz">
      <div class="xt-toolbar">
        <div class="xt-toolbar__row xt-toolbar__row--lined">
          <div class="xt-toolbar__slot">
            <SegmentedControl<string>
              variant="tabs"
              mode="single"
              label="Seleccionar equipo para medir compacidad"
              options={teamKeys.map((k, idx) => ({
                value: k,
                label: `${teamLabelEs(k)} (${data.teams[k].formation_sheet})`,
                tone: idx === 0 ? 'green' : 'red',
                entity: teamNameToEntity(k),
              }))}
              value={team}
              onChange={setTeam}
            />
          </div>

          <div class="xt-toolbar__slot xt-toolbar__slot--end">
            <SegmentedControl<PhaseTab>
              variant="segmented"
              mode="single"
              label="Seleccionar fase para calcular la envolvente"
              options={[
                { value: 'possession', label: 'Con balón' },
                { value: 'defense', label: 'Sin balón' },
              ]}
              value={phase}
              onChange={setPhase}
            />
          </div>
        </div>
      </div>

      <div class="xt-kpi-grid">
        <div class="xt-kpi-cell">
          <span class="xt-kpi-cell__k">
            {trimOutlier ? 'Compacidad recortada (Δx)' : 'Compacidad completa (Δx)'}
          </span>
          <span class="xt-kpi-cell__v tabular">
            {liveGeometry.dx.toFixed(1)} yd
            {trimOutlier && (
              <span class="text-muted" style="font-size:0.82rem; font-weight:400;">
                {' '}
                (vs. {fullDx.toFixed(1)})
              </span>
            )}
          </span>
        </div>
        <div class="xt-kpi-cell">
          <span class="xt-kpi-cell__k">Amplitud horizontal (Δy)</span>
          <span class="xt-kpi-cell__v tabular">{liveGeometry.dy.toFixed(1)} yd</span>
        </div>
        <div class="xt-kpi-cell">
          <span class="xt-kpi-cell__k">Altura defensiva · Línea def.</span>
          <span class="xt-kpi-cell__v tabular">
            x = {currentTeam.avg_defensive_height_x.toFixed(1)} · {currentTeam.defensive_line_x.toFixed(1)}
          </span>
        </div>
        <div class="xt-kpi-cell">
          <span class="xt-kpi-cell__k">Convex Hull ({liveGeometry.count} jug. campo)</span>
          <span class="xt-kpi-cell__v tabular">
            {Math.round(liveGeometry.area)} yd²
            {trimOutlier && (
              <span class="text-muted" style="font-size:0.82rem; font-weight:400;">
                {' '}
                (vs. {Math.round(fullArea)})
              </span>
            )}
          </span>
        </div>
      </div>

      <div class="xt-zone-panel">
        <div class="xt-zone-panel__stage">
          <Pitch120x80
            orientation="horizontal"
            scope="full"
            lineOpacity={0.75}
            title={
              <>
                {entityId && <EntityMark id={entityId} />}
                <span>
                  {teamLabelEs(team)} ({currentTeam.formation_sheet}) · {currentTeam.window_minutes}&apos; ({currentTeam.score_in_window})
                </span>
              </>
            }
            headerRight={
              <div class="xt-pitch-layers">
                <button
                  type="button"
                  class={`xt-layer-link${trimOutlier ? ' is-active' : ''}`}
                  aria-pressed={trimOutlier}
                  onClick={() => setTrimOutlier((v) => !v)}
                >
                  Recortar punta
                </button>
                <span class="xt-layer-sep" aria-hidden="true">·</span>
                <button
                  type="button"
                  class={`xt-layer-link${showLines ? ' is-active' : ''}`}
                  aria-pressed={showLines}
                  onClick={() => setShowLines((v) => !v)}
                >
                  Líneas DEF/MED/ATA
                </button>
              </div>
            }
            ariaLabel={`Compacidad y Convex Hull de ${teamLabelEs(team)} en cancha 120 por 80`}
            attribution={formatAttribution(data.source)}
            tooltip={(() => {
              const hn =
                hoveredId !== null
                  ? currentTeam.nodes.find((n) => n.player_id === hoveredId) ?? null
                  : null;
              if (!hn) return null;
              const pos = getCoords(hn);
              return (
                <ChartTooltip
                  visible
                  xPct={((pos.x + 2) / 124) * 100}
                  yPct={((pos.y + 2) / 84) * 100}
                  title={shortPlayer(hn.name)}
                  badge={LINE_ES[hn.line]}
                  rows={[
                    { label: 'Posición', value: `${positionLabelEs(hn.position)} · (${pos.x.toFixed(1)}, ${pos.y.toFixed(1)})` },
                    {
                      label: phase === 'defense' ? 'Acciones defensivas' : 'Pases completados',
                      value: String(phase === 'defense' ? hn.def_actions : hn.passes_completed),
                    },
                  ]}
                  note={
                    hn.is_forward_outlier
                      ? 'Punta descolgado: recortarlo revela la compacidad real del bloque de 9.'
                      : undefined
                  }
                />
              );
            })()}
            footerLeft="Envolvente de posiciones medias en ventana limpia (arquero excluido)"
            overlay={
              <g pointer-events="none">
                {showLines && phase === 'possession' && (
                  <>
                    <text
                      x={currentTeam.defensive_line_x}
                      y={4.2}
                      text-anchor="middle"
                      fill="#56A3D9"
                      font-family="Golos Text, sans-serif"
                      font-size="1.95"
                      font-weight="700"
                      paint-order="stroke"
                      stroke="#0D120F"
                      stroke-width="2.8"
                      stroke-linejoin="round"
                      vector-effect="non-scaling-stroke"
                    >
                      DEF {currentTeam.defensive_line_x.toFixed(0)}
                    </text>
                    <text
                      x={currentTeam.midfield_line_x}
                      y={4.2}
                      text-anchor="middle"
                      fill="#3FB5A8"
                      font-family="Golos Text, sans-serif"
                      font-size="1.95"
                      font-weight="700"
                      paint-order="stroke"
                      stroke="#0D120F"
                      stroke-width="2.8"
                      stroke-linejoin="round"
                      vector-effect="non-scaling-stroke"
                    >
                      MED {currentTeam.midfield_line_x.toFixed(0)}
                    </text>
                    <text
                      x={currentTeam.attack_line_x}
                      y={4.2}
                      text-anchor="middle"
                      fill="#DDA448"
                      font-family="Golos Text, sans-serif"
                      font-size="1.95"
                      font-weight="700"
                      paint-order="stroke"
                      stroke="#0D120F"
                      stroke-width="2.8"
                      stroke-linejoin="round"
                      vector-effect="non-scaling-stroke"
                    >
                      ATA {currentTeam.attack_line_x.toFixed(0)}
                    </text>
                    {currentTeam.gap_def_mid > 2 && (
                      <text
                        x={(currentTeam.defensive_line_x + currentTeam.midfield_line_x) / 2}
                        y={76.8}
                        text-anchor="middle"
                        fill="#E84C3D"
                        font-family="Golos Text, sans-serif"
                        font-size="1.95"
                        font-weight="700"
                        paint-order="stroke"
                        stroke="#0D120F"
                        stroke-width="2.8"
                        stroke-linejoin="round"
                        vector-effect="non-scaling-stroke"
                      >
                        Entre líneas: {currentTeam.gap_def_mid.toFixed(1)} yd
                      </text>
                    )}
                  </>
                )}

                {currentTeam.nodes.map((node) => {
                  if (phase === 'defense' && node.def_avg_x === null) return null;
                  const pos = getCoords(node);
                  const { sx, sy } = pitchToSvgPoint(pos.x, pos.y, 'horizontal');
                  const isSel = selectedId === node.player_id;
                  const isExcluded =
                    node.position === 'Goalkeeper' || (trimOutlier && node.is_forward_outlier);
                  const labelY = sy + 4.1 > 78.5 ? sy - 2.9 : sy + 4.1;
                  return (
                    <text
                      key={`lbl-${node.player_id}`}
                      x={sx}
                      y={labelY}
                      text-anchor="middle"
                      fill={isSel ? '#EEF2EE' : isExcluded ? '#6D7A71' : '#C5CFC7'}
                      font-family="Golos Text, sans-serif"
                      font-size={isSel ? '2.35' : '2.05'}
                      font-weight={isSel ? '700' : '500'}
                      paint-order="stroke"
                      stroke="#0D120F"
                      stroke-width="2.8"
                      stroke-linejoin="round"
                      vector-effect="non-scaling-stroke"
                    >
                      {shortPlayer(node.name)}
                    </text>
                  );
                })}
              </g>
            }
          >
            {/* Banda sombreada Zwischenlinienraum (entre defensa y mediocampo) + líneas funcionales */}
            {showLines && phase === 'possession' && (
              <g pointer-events="none">
                {currentTeam.midfield_line_x > currentTeam.defensive_line_x && (
                  <rect
                    x={currentTeam.defensive_line_x}
                    y={0}
                    width={currentTeam.midfield_line_x - currentTeam.defensive_line_x}
                    height={80}
                    fill="rgba(232, 76, 61, 0.08)"
                  />
                )}
                {[currentTeam.defensive_line_x, currentTeam.midfield_line_x, currentTeam.attack_line_x].map(
                  (lx, i) => (
                    <line
                      key={`line-${i}`}
                      x1={lx}
                      y1={0}
                      x2={lx}
                      y2={80}
                      stroke={i === 0 ? '#56A3D9' : i === 1 ? '#3FB5A8' : '#DDA448'}
                      stroke-width="1"
                      stroke-dasharray="4 4"
                      opacity="0.85"
                      vector-effect="non-scaling-stroke"
                    />
                  )
                )}
              </g>
            )}

            {/* Referencia del polígono completo cuando el recorte está activo */}
            {trimOutlier && fullHullPts && (
              <polygon
                points={fullHullPts}
                fill="none"
                stroke="#6D7A71"
                stroke-width="0.85"
                stroke-dasharray="3 3"
                opacity="0.7"
                vector-effect="non-scaling-stroke"
                pointer-events="none"
              />
            )}

            {/* Polígono activo (completo o recortado sin punta descolgado) */}
            {activeHullPts && (
              <polygon
                points={activeHullPts}
                fill={accentFill}
                stroke={accent}
                stroke-width="1.05"
                vector-effect="non-scaling-stroke"
                pointer-events="none"
              />
            )}

            {/* Cota visual horizontal de Δx abajo */}
            <g pointer-events="none">
              <line
                x1={liveGeometry.minX}
                y1={72}
                x2={liveGeometry.maxX}
                y2={72}
                stroke={accent}
                stroke-width="1"
                vector-effect="non-scaling-stroke"
              />
              <line
                x1={liveGeometry.minX}
                y1={70.5}
                x2={liveGeometry.minX}
                y2={73.5}
                stroke={accent}
                stroke-width="1"
                vector-effect="non-scaling-stroke"
              />
              <line
                x1={liveGeometry.maxX}
                y1={70.5}
                x2={liveGeometry.maxX}
                y2={73.5}
                stroke={accent}
                stroke-width="1"
                vector-effect="non-scaling-stroke"
              />
            </g>

            {/* Nodos */}
            <g>
              {currentTeam.nodes.map((node) => {
                if (phase === 'defense' && node.def_avg_x === null) return null;
                const pos = getCoords(node);
                const isSel = selectedId === node.player_id;
                const isGK = node.position === 'Goalkeeper';
                const isTrimmedOut = trimOutlier && node.is_forward_outlier;
                const r = 2.05;

                return (
                  <g
                    key={node.player_id}
                    style={{ cursor: 'pointer' }}
                    tabIndex={0}
                    role="button"
                    aria-label={`${node.name}, ${LINE_ES[node.line]}`}
                    onMouseEnter={() => {
                      setSelectedId(node.player_id);
                      setHoveredId(node.player_id);
                    }}
                    onMouseLeave={() => setHoveredId(null)}
                    onFocus={() => {
                      setSelectedId(node.player_id);
                      setHoveredId(node.player_id);
                    }}
                    onBlur={() => setHoveredId(null)}
                    onClick={() => setSelectedId(node.player_id)}
                  >
                    {isSel && (
                      <circle
                        cx={pos.x}
                        cy={pos.y}
                        r={r + 1.05}
                        fill="none"
                        stroke="rgba(238, 242, 238, 0.85)"
                        stroke-width="0.9"
                        vector-effect="non-scaling-stroke"
                      />
                    )}
                    {isGK ? (
                      <rect
                        x={pos.x - 1.6}
                        y={pos.y - 1.6}
                        width={3.2}
                        height={3.2}
                        fill="#121814"
                        stroke="#6D7A71"
                        stroke-width="0.9"
                        stroke-dasharray="2 2"
                        vector-effect="non-scaling-stroke"
                      />
                    ) : (
                      <circle
                        cx={pos.x}
                        cy={pos.y}
                        r={r}
                        fill="#121814"
                        fill-opacity={isTrimmedOut ? 0.45 : 0.96}
                        stroke={isTrimmedOut ? '#E84C3D' : accent}
                        stroke-width={isSel ? '1.25' : '0.95'}
                        stroke-dasharray={isTrimmedOut ? '2.5 2' : undefined}
                        vector-effect="non-scaling-stroke"
                      />
                    )}
                    <text
                      x={pos.x}
                      y={pos.y}
                      text-anchor="middle"
                      dominant-baseline="central"
                      fill={isGK || isTrimmedOut ? '#98A59B' : '#EEF2EE'}
                      font-family="Golos Text, sans-serif"
                      font-size="1.75"
                      font-weight="700"
                      pointer-events="none"
                    >
                      {node.jersey ?? ''}
                    </text>
                  </g>
                );
              })}
            </g>
          </Pitch120x80>
        </div>

        <aside class="xt-zone-panel__aside" aria-live="polite">
          {selectedNode && (
            <div class="xt-zone-info">
              <div class="xt-zone-info__k">{LINE_ES[selectedNode.line]}</div>
              <div class="xt-zone-info__title">{shortPlayer(selectedNode.name)}</div>
              <div class={`xt-zone-info__coords${!isFirst ? ' xt-zone-info__coords--red' : ''}`}>
                {positionLabelEs(selectedNode.position)}
              </div>

              <div class="xt-node-facts tabular">
                <div class="xt-tooltip__row">
                  <span class="xt-tooltip__label">Centroide posesión</span>
                  <span class="xt-tooltip__val">
                    ({selectedNode.avg_x.toFixed(1)}, {selectedNode.avg_y.toFixed(1)})
                  </span>
                </div>
                <div class="xt-tooltip__row">
                  <span class="xt-tooltip__label">Centroide defensa</span>
                  <span class="xt-tooltip__val">
                    {selectedNode.def_avg_x !== null && selectedNode.def_avg_y !== null
                      ? `(${selectedNode.def_avg_x.toFixed(1)}, ${selectedNode.def_avg_y.toFixed(1)})`
                      : '—'}
                  </span>
                </div>
                <div class="xt-tooltip__row">
                  <span class="xt-tooltip__label">Estado en envolvente</span>
                  <span class="xt-tooltip__val">
                    {selectedNode.position === 'Goalkeeper'
                      ? 'Excluido (arquero)'
                      : selectedNode.is_forward_outlier && trimOutlier
                        ? 'Recortado (punta outlier)'
                        : 'Incluido en bloque'}
                  </span>
                </div>
              </div>

              {outlierNode && (
                <p class="xt-alert-note">
                  Efecto punta descolgado ({shortPlayer(outlierNode.name)}, x ={' '}
                  {outlierNode.avg_x.toFixed(1)}): recortarlo reduce Δx de{' '}
                  <strong>{currentTeam.vertical_compactness_x.toFixed(1)}</strong> a{' '}
                  <strong>{currentTeam.vertical_compactness_trimmed_x.toFixed(1)} yd</strong> (−
                  {(
                    currentTeam.vertical_compactness_x - currentTeam.vertical_compactness_trimmed_x
                  ).toFixed(1)}{' '}
                  yd).
                </p>
              )}
            </div>
          )}

          {otherTeam && otherTeamKey && (
            <div class="xt-partner-list tabular">
              <div class="xt-zone-info__k">
                Comparativa directa (0–45&apos; · 0-0) vs. {teamLabelEs(otherTeamKey)}
              </div>
              <div class="xt-tooltip__row">
                <span class="xt-tooltip__label">Altura defensiva</span>
                <span class="xt-tooltip__val">
                  {currentTeam.avg_defensive_height_x.toFixed(1)} vs.{' '}
                  {otherTeam.avg_defensive_height_x.toFixed(1)}
                </span>
              </div>
              <div class="xt-tooltip__row">
                <span class="xt-tooltip__label">Gap Defensa–Medio</span>
                <span class="xt-tooltip__val">
                  {currentTeam.gap_def_mid.toFixed(1)} vs. {otherTeam.gap_def_mid.toFixed(1)} yd
                </span>
              </div>
              <div class="xt-tooltip__row">
                <span class="xt-tooltip__label">Δx recortada</span>
                <span class="xt-tooltip__val">
                  {currentTeam.vertical_compactness_trimmed_x.toFixed(1)} vs.{' '}
                  {otherTeam.vertical_compactness_trimmed_x.toFixed(1)} yd
                </span>
              </div>
              <div class="xt-tooltip__row">
                <span class="xt-tooltip__label">Hull pos. / def.</span>
                <span class="xt-tooltip__val">
                  {Math.round(currentTeam.convex_hull_possession.area_yd2)} /{' '}
                  {Math.round(currentTeam.convex_hull_defense.area_yd2)} yd²
                </span>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
