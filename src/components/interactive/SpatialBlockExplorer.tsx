import { useMemo, useState } from 'preact/hooks';
import { ChartTooltip } from './ChartTooltip';
import { Pitch120x80 } from './Pitch120x80';
import { SegmentedControl } from './SegmentedControl';
import { EntityMark } from './EntityMark';
import { useJsonData } from './useJsonData';
import { withBase } from '../../lib/paths';

import {
  computeConvexHull,
  computeVoronoiPolygons,
  polygonArea,
  type PitchPoint,
} from './pitchMath';

interface PassNode {
  player_id: number;
  name: string;
  position: string;
  avg_x: number;
  avg_y: number;
  passes_completed: number;
}

interface TeamPassData {
  formation_sheet: string;
  window_minutes: string;
  nodes: PassNode[];
}

interface PassDataset {
  source: {
    provider: string;
    match_id: number;
    pitch_standard: string;
  };
  teams: Record<'Argentina' | 'France', TeamPassData>;
}

type TeamKey = 'Argentina' | 'France';
type SpatialMode = 'hull' | 'voronoi';

function linePaletteForPosition(pos: string): { stroke: string; fill: string } {
  const p = pos.toLowerCase();
  if (p.includes('back')) return { stroke: '#56A3D9', fill: 'rgba(86, 163, 217, 0.08)' };
  if (p.includes('midfield')) return { stroke: '#3FB5A8', fill: 'rgba(63, 181, 168, 0.08)' };
  return { stroke: '#DDA448', fill: 'rgba(221, 164, 72, 0.09)' };
}

function shortName(full: string): string {
  const parts = full.split(' ');
  if (full.includes('Di María')) return 'Di María';
  if (full.includes('Mac Allister')) return 'Mac Allister';
  if (full.includes('De Paul')) return 'De Paul';
  if (full.includes('Messi')) return 'Messi';
  if (full.includes('Mbappé')) return 'Mbappé';
  if (full.includes('Hernández')) return 'T. Hernández';
  return parts[parts.length - 1];
}

export interface SpatialBlockExplorerProps {
  dataUrl?: string;
}

export function SpatialBlockExplorer({
  dataUrl = withBase('/data/arg-fra-2022/pass_network.json'),
}: SpatialBlockExplorerProps) {
  const { data, error } = useJsonData<PassDataset>(dataUrl, 'Error al cargar datos.');
  const [team, setTeam] = useState<TeamKey>('Argentina');
  const [mode, setMode] = useState<SpatialMode>('hull');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [hoveredId, setHoveredId] = useState<number | null>(null);

  const teamData = data?.teams[team] ?? null;

  // Outfield players only (excluding Goalkeeper, per standard Convex Hull methodology)
  const outfield = useMemo(() => {
    if (!teamData) return [];
    return teamData.nodes.filter((n) => n.position !== 'Goalkeeper');
  }, [teamData]);

  const metrics = useMemo(() => {
    if (outfield.length === 0) return null;
    const pts: PitchPoint[] = outfield.map((n) => ({ x: n.avg_x, y: n.avg_y }));
    const hull = computeConvexHull(pts);
    const area = polygonArea(hull);
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const meanX = xs.reduce((a, b) => a + b, 0) / xs.length;
    const meanY = ys.reduce((a, b) => a + b, 0) / ys.length;
    const voronoi = computeVoronoiPolygons(pts);
    return {
      hull,
      area,
      minX,
      maxX,
      minY,
      maxY,
      verticalSpan: maxX - minX,
      horizontalSpan: maxY - minY,
      meanX,
      meanY,
      voronoi,
    };
  }, [outfield]);

  if (error) return <div class="xt-table-empty">{error}</div>;
  if (!data || !teamData || !metrics) {
    return <div class="xt-table-empty">Cargando posiciones del bloque (StatsBomb Open Data)…</div>;
  }

  const accent = team === 'Argentina' ? '#3B9E62' : '#56A3D9';
  const accentFill = team === 'Argentina' ? 'rgba(59, 158, 98, 0.14)' : 'rgba(86, 163, 217, 0.14)';
  const teamLabel = team === 'Argentina' ? 'Argentina' : 'Francia';
  const teamEntity = team === 'Argentina' ? 'argentina' : 'france';
  const hullPath = metrics.hull.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <div class="xt-viz">
      <div class="xt-toolbar">
        <div class="xt-toolbar__row xt-toolbar__row--lined">
          <div class="xt-toolbar__slot">
            <SegmentedControl<TeamKey>
              variant="tabs"
              mode="single"
              label="Seleccionar bloque de equipo"
              options={[
                { value: 'Argentina', label: 'Argentina', tone: 'green', entity: 'argentina' },
                { value: 'France', label: 'Francia', tone: 'red', entity: 'france' },
              ]}
              value={team}
              onChange={(next) => {
                setTeam(next);
                setSelectedId(null);
              }}
            />
          </div>

          <div class="xt-toolbar__slot xt-toolbar__slot--end">
            <SegmentedControl<SpatialMode>
              variant="segmented"
              mode="single"
              label="Cambiar entre Envolvente Convexa y teselación Voronoi"
              options={[
                { value: 'hull', label: 'Convex Hull' },
                { value: 'voronoi', label: 'Voronoi (ilustrativo)' },
              ]}
              value={mode}
              onChange={setMode}
            />
          </div>
        </div>
      </div>

      <div class="xt-kpi-grid">
        <div class="xt-kpi-cell">
          <span class="xt-kpi-cell__k">Área Convex Hull (10 jugadores)</span>
          <span class="xt-kpi-cell__v tabular">{metrics.area.toFixed(0)} yd²</span>
        </div>
        <div class="xt-kpi-cell">
          <span class="xt-kpi-cell__k">Compacidad vertical (Δx)</span>
          <span class="xt-kpi-cell__v tabular">{metrics.verticalSpan.toFixed(1)} yd</span>
        </div>
        <div class="xt-kpi-cell">
          <span class="xt-kpi-cell__k">Amplitud horizontal (Δy)</span>
          <span class="xt-kpi-cell__v tabular">{metrics.horizontalSpan.toFixed(1)} yd</span>
        </div>
        <div class="xt-kpi-cell">
          <span class="xt-kpi-cell__k">Centroide del bloque</span>
          <span class="xt-kpi-cell__v tabular">
            ({metrics.meanX.toFixed(1)}, {metrics.meanY.toFixed(1)})
          </span>
        </div>
      </div>

      <Pitch120x80
        orientation="horizontal"
        scope="full"
        title={
          <>
            <EntityMark id={teamEntity} />
            <span>
              {mode === 'hull'
                ? `Envolvente Convexa · ${teamLabel} (min ${teamData.window_minutes})`
                : `Teselación de Voronoi (ilustrativa) · ${teamLabel} (min ${teamData.window_minutes})`}
            </span>
          </>
        }
        ariaLabel={`${mode === 'hull' ? 'Envolvente Convexa' : 'Voronoi ilustrativo'} de ${teamLabel}`}
        attribution={`match_id ${data.source.match_id} · 10 jugadores de campo`}
        tooltip={(() => {
          if (hoveredId === null) return null;
          const idx = outfield.findIndex((n) => n.player_id === hoveredId);
          if (idx < 0) return null;
          const node = outfield[idx];
          const vorArea = metrics.voronoi[idx] ? polygonArea(metrics.voronoi[idx]) : null;
          return (
            <ChartTooltip
              visible
              xPct={((node.avg_x + 2) / 124) * 100}
              yPct={((node.avg_y + 2) / 84) * 100}
              title={shortName(node.name)}
              badge={`(${node.avg_x.toFixed(1)}, ${node.avg_y.toFixed(1)})`}
              rows={[
                { label: 'Pases completados', value: String(node.passes_completed) },
                ...(mode === 'voronoi' && vorArea !== null
                  ? [{ label: 'Región Voronoi', value: `${vorArea.toFixed(0)} yd²` }]
                  : [{ label: 'Distancia al centroide', value: `${Math.hypot(node.avg_x - metrics.meanX, node.avg_y - metrics.meanY).toFixed(1)} yd` }]),
              ]}
            />
          );
        })()}
        overlay={
          <g pointer-events="none">
            {outfield.map((node) => (
              <text
                key={`lbl-${node.player_id}`}
                x={node.avg_x}
                y={node.avg_y - 2.3}
                text-anchor="middle"
                fill="#EEF2EE"
                font-family="Golos Text, sans-serif"
                font-size="2.15"
                font-weight={selectedId === node.player_id ? '700' : '500'}
              >
                {shortName(node.name)}
              </text>
            ))}
          </g>
        }
      >
        {mode === 'hull' ? (
          <g pointer-events="none">
            {/* Bounding compactness lines */}
            <line
              x1={metrics.minX}
              y1={metrics.minY}
              x2={metrics.minX}
              y2={metrics.maxY}
              stroke="#6D7A71"
              stroke-width="0.85"
              stroke-dasharray="4 3"
              vector-effect="non-scaling-stroke"
            />
            <line
              x1={metrics.maxX}
              y1={metrics.minY}
              x2={metrics.maxX}
              y2={metrics.maxY}
              stroke="#6D7A71"
              stroke-width="0.85"
              stroke-dasharray="4 3"
              vector-effect="non-scaling-stroke"
            />
            {/* Convex Hull polygon */}
            <polygon
              points={hullPath}
              fill={accentFill}
              stroke={accent}
              stroke-width="1.25"
              vector-effect="non-scaling-stroke"
            />
            {/* Centroid marker */}
            <line
              x1={metrics.meanX - 1.5}
              y1={metrics.meanY}
              x2={metrics.meanX + 1.5}
              y2={metrics.meanY}
              stroke="#EEF2EE"
              stroke-width="1"
              vector-effect="non-scaling-stroke"
            />
            <line
              x1={metrics.meanX}
              y1={metrics.meanY - 1.5}
              x2={metrics.meanX}
              y2={metrics.meanY + 1.5}
              stroke="#EEF2EE"
              stroke-width="1"
              vector-effect="non-scaling-stroke"
            />
          </g>
        ) : (
          <g>
            {metrics.voronoi.map((poly, idx) => {
              const node = outfield[idx];
              const isSelected = selectedId === node.player_id;
              const ptsStr = poly.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
              const cellArea = polygonArea(poly);
              const lineColor = linePaletteForPosition(node.position);
              return (
                <polygon
                  key={`vor-${node.player_id}`}
                  points={ptsStr}
                  fill={isSelected ? accentFill : lineColor.fill}
                  stroke={isSelected ? accent : lineColor.stroke}
                  stroke-opacity={isSelected ? 1 : 0.45}
                  stroke-width={isSelected ? '1.25' : '0.8'}
                  vector-effect="non-scaling-stroke"
                  style={{ cursor: 'pointer' }}
                  onClick={() => setSelectedId(node.player_id)}
                  onMouseEnter={() => {
                    setSelectedId(node.player_id);
                    setHoveredId(node.player_id);
                  }}
                  onMouseLeave={() => setHoveredId(null)}
                >
                  <title>{`${node.name}: región euclidiana de ${cellArea.toFixed(0)} yd²`}</title>
                </polygon>
              );
            })}
          </g>
        )}

        {/* Outfield player nodes */}
        {outfield.map((node) => {
          const isSelected = selectedId === node.player_id;
          const nodeFill = mode === 'voronoi' ? linePaletteForPosition(node.position).stroke : accent;
          return (
            <circle
              key={`pt-${node.player_id}`}
              cx={node.avg_x}
              cy={node.avg_y}
              r={isSelected ? 1.8 : 1.3}
              fill={nodeFill}
              stroke="#EEF2EE"
              stroke-width={isSelected ? '1.2' : '0.85'}
              vector-effect="non-scaling-stroke"
              style={{ cursor: 'pointer' }}
              onClick={() => setSelectedId(node.player_id)}
              onMouseEnter={() => {
                setSelectedId(node.player_id);
                setHoveredId(node.player_id);
              }}
              onMouseLeave={() => setHoveredId(null)}
            />
          );
        })}
      </Pitch120x80>

      <p class="xt-coord-note text-sm">
        {mode === 'hull'
          ? `Bloque real de ${teamLabel} (sin arquero): compacidad vertical de ${metrics.verticalSpan.toFixed(1)} yd (de x = ${metrics.minX.toFixed(1)} a x = ${metrics.maxX.toFixed(1)}) y amplitud horizontal de ${metrics.horizontalSpan.toFixed(1)} yd.`
          : 'Diagrama ilustrativo de Voronoi euclidiano sobre posiciones medias de event data (10 jugadores de campo). Las regiones dominantes y el Pitch Control reales exigen datos de tracking a 25 Hz con velocidad y dirección de los 22 futbolistas.'}
      </p>
    </div>
  );
}
