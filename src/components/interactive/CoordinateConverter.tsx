import { useRef, useState } from 'preact/hooks';
import { ChartTooltip } from './ChartTooltip';
import { Pitch120x80 } from './Pitch120x80';
import { SegmentedControl } from './SegmentedControl';
import {
  PITCH,
  clientToPitchCoords,
  statsBombToProviders,
  type PitchPoint,
} from './pitchMath';

interface Landmark {
  id: string;
  label: string;
  point: PitchPoint;
  note: string;
}

const LANDMARKS: Landmark[] = [
  {
    id: 'center',
    label: 'Centro',
    point: { x: 60, y: 40 },
    note: 'Centro del campo (60, 40): origen exacto (0, 0) en proveedores de tracking óptico (Tracab, SkillCorner).',
  },
  {
    id: 'penalty',
    label: 'Punto penal',
    point: { x: 108, y: 40 },
    note: 'Punto de penal rival (108, 40): a 12 yardas exactas de la línea de meta (x = 120).',
  },
  {
    id: 'box-corner',
    label: 'Vértice área',
    point: { x: 102, y: 18 },
    note: 'Vértice superior del área grande (102, 18): a 18 yardas de fondo y 18 desde la banda; define el borde del half-space izquierdo.',
  },
  {
    id: 'z14',
    label: 'Zona 14',
    point: { x: 90, y: 40 },
    note: 'Centro exacto de Zona 14 (90, 40): rectángulo x: 80–100, y: 26.7–53.3 frente a la medialuna rival.',
  },
  {
    id: 'post',
    label: 'Poste arco',
    point: { x: 120, y: 36 },
    note: 'Poste izquierdo mirando al arco rival (120, 36); el poste derecho está en (120, 44) (8 yardas de boca).',
  },
];

export function CoordinateConverter() {
  const [selected, setSelected] = useState<PitchPoint>({ x: 108, y: 40 });
  const [landmarkId, setLandmarkId] = useState<string>('penalty');
  const [hoveredLm, setHoveredLm] = useState<Landmark | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const activeLandmark = LANDMARKS.find((l) => l.id === landmarkId) ?? null;
  const rows = statsBombToProviders(selected.x, selected.y);

  const handleStageClick = (e: MouseEvent) => {
    const svg = stageRef.current?.querySelector('svg');
    if (!svg) return;
    const pt = clientToPitchCoords(svg, e.clientX, e.clientY, 'horizontal');
    if (!pt) return;
    setSelected(pt);
    setLandmarkId('custom');
  };

  const handleLandmarkChange = (id: string) => {
    const lm = LANDMARKS.find((l) => l.id === id);
    if (!lm) return;
    setLandmarkId(id);
    setSelected(lm.point);
  };

  return (
    <div class="xt-viz">
      <div class="xt-toolbar">
        <div class="xt-toolbar__row xt-toolbar__row--lined">
          <div class="xt-toolbar__slot">
            <SegmentedControl<string>
              variant="tabs"
              mode="single"
              label="Seleccionar punto reglamentario sobre 120×80"
              options={LANDMARKS.map((l) => ({ value: l.id, label: l.label }))}
              value={landmarkId}
              onChange={handleLandmarkChange}
            />
          </div>
          <span class="xt-toolbar__meta" style={{ paddingBottom: '0.5rem' }}>
            Punto fijado: ({selected.x.toFixed(1)}, {selected.y.toFixed(1)})
          </span>
        </div>
      </div>

      <div ref={stageRef} onClick={handleStageClick} style={{ cursor: 'crosshair' }}>
        <Pitch120x80
          orientation="horizontal"
          scope="full"
          title="Plano 120×80 — haz clic en cualquier punto para convertir"
          attribution="StatsBomb v4.0 · mplsoccer"
          tooltip={
            <ChartTooltip
              visible={hoveredLm !== null}
              xPct={hoveredLm ? ((hoveredLm.point.x + 2) / 124) * 100 : 50}
              yPct={hoveredLm ? ((hoveredLm.point.y + 2) / 84) * 100 : 50}
              title={hoveredLm?.label ?? ''}
              badge={hoveredLm ? `(${hoveredLm.point.x}, ${hoveredLm.point.y})` : undefined}
              note={hoveredLm?.note}
            />
          }
        >
          {/* Landmark reference ticks */}
          {LANDMARKS.map((lm) => {
            const isCurrent = landmarkId === lm.id;
            return (
              <circle
                key={lm.id}
                cx={lm.point.x}
                cy={lm.point.y}
                r={isCurrent ? 1.55 : 1.15}
                fill={isCurrent ? '#3B9E62' : 'rgba(238, 242, 238, 0.28)'}
                stroke={isCurrent ? '#EEF2EE' : '#545454'}
                stroke-width="0.9"
                vector-effect="non-scaling-stroke"
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => setHoveredLm(lm)}
                onMouseLeave={() => setHoveredLm(null)}
              />
            );
          })}

          {/* Selected coordinate crosshair */}
          <g pointer-events="none">
            <line
              x1={selected.x}
              y1={0}
              x2={selected.x}
              y2={PITCH.WIDTH}
              stroke="#3B9E62"
              stroke-width="0.95"
              stroke-dasharray="4 3"
              vector-effect="non-scaling-stroke"
            />
            <line
              x1={0}
              y1={selected.y}
              x2={PITCH.LENGTH}
              y2={selected.y}
              stroke="#3B9E62"
              stroke-width="0.95"
              stroke-dasharray="4 3"
              vector-effect="non-scaling-stroke"
            />
            <circle
              cx={selected.x}
              cy={selected.y}
              r={1.6}
              fill="#3B9E62"
              stroke="#EEF2EE"
              stroke-width="1.15"
              vector-effect="non-scaling-stroke"
            />
          </g>
        </Pitch120x80>
      </div>

      <p class="xt-coord-note text-sm">
        {activeLandmark
          ? activeLandmark.note
          : `Punto libre seleccionado en (${selected.x.toFixed(1)}, ${selected.y.toFixed(1)}) sobre el plano StatsBomb 120×80.`}
      </p>

      <div class="xt-table-scroll">
        <table>
          <thead>
            <tr>
              <th>Proveedor / estándar</th>
              <th>Grilla</th>
              <th>Origen y eje y</th>
              <th>x equivalente</th>
              <th>y equivalente</th>
              <th>Normalización a 120×80</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.provider} class={row.provider.startsWith('StatsBomb') ? 'xt-row-highlight' : undefined}>
                <td>{row.provider}</td>
                <td>{row.grid}</td>
                <td>{row.origin}</td>
                <td>
                  <strong>{row.xLabel}</strong>
                </td>
                <td>
                  <strong>{row.yLabel}</strong>
                </td>
                <td class="text-muted">{row.formulaToSB}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
