import { useState } from 'preact/hooks';
import { ArrowLeftRight, RotateCcw } from 'lucide-preact';
import { ChartTooltip } from './ChartTooltip';
import { Pitch120x80 } from './Pitch120x80';
import { SegmentedControl } from './SegmentedControl';
import { OPEN_XT_12X8_V1 } from './pitchMath';

interface CellPos {
  col: number; // 0..11 (x: col*10 .. (col+1)*10)
  row: number; // 0..7  (y: row*10 .. (row+1)*10)
}

interface PresetAction {
  id: string;
  label: string;
  from: CellPos;
  to: CellPos;
  note: string;
}

const PRESETS: PresetAction[] = [
  {
    id: 'z14-to-golden',
    label: 'Zona 14 → Dorada',
    from: { col: 8, row: 3 },
    to: { col: 10, row: 3 },
    note: 'Pase filtrado vertical desde la frontal (x: 80–90) al corazón del área (x: 100–110): salto directo en amenaza esperada.',
  },
  {
    id: 'cutback',
    label: 'Cutback → Área chica',
    from: { col: 11, row: 1 },
    to: { col: 11, row: 3 },
    note: 'Descarga rasa atrás desde línea de fondo hacia el corredor central frente al arco: máximo ΔxT en un pase corto.',
  },
  {
    id: 'wide-to-hs',
    label: 'Banda → Half-space',
    from: { col: 6, row: 0 },
    to: { col: 9, row: 2 },
    note: 'Diagonal progresiva desde la banda hacia el pasillo interior rival (x: 90–100): valor positivo sin necesidad de rematar aún.',
  },
  {
    id: 'sideways',
    label: 'Salida lateral',
    from: { col: 2, row: 2 },
    to: { col: 2, row: 5 },
    note: 'Circulación entre centrales en tercio defensivo (x: 20–30): el balón recorre 30 yardas pero ΔxT = 0.0000.',
  },
];

const MAX_XT = 0.25745362;

function cellCenter(c: CellPos) {
  return { x: c.col * 10 + 5, y: c.row * 10 + 5 };
}

function cellRangeLabel(c: CellPos): string {
  return `x ${c.col * 10}–${(c.col + 1) * 10} · y ${c.row * 10}–${(c.row + 1) * 10}`;
}

function cellZoneHint(c: CellPos): string {
  const xMid = c.col * 10 + 5;
  const yMid = c.row * 10 + 5;
  if (xMid >= 110 && yMid >= 30 && yMid <= 50) return 'Área chica';
  if (xMid >= 100 && xMid < 110 && yMid >= 30 && yMid <= 50) return 'Zona Dorada';
  if (xMid >= 110 && (yMid < 30 || yMid > 50)) return 'Línea de fondo';
  if (xMid >= 80 && xMid < 100 && yMid >= 30 && yMid <= 50) return 'Zona 14';
  if (xMid >= 80 && ((yMid >= 20 && yMid < 30) || (yMid > 50 && yMid <= 60))) return 'Half-space alto';
  if (xMid < 40) return 'Tercio defensivo';
  if (xMid < 80) return yMid < 20 || yMid > 60 ? 'Banda media' : 'Tercio medio';
  return 'Tercio final';
}

function cellFill(val: number): string {
  const norm = Math.log1p(val * 36) / Math.log1p(MAX_XT * 36);
  const alpha = 0.04 + norm * 0.62;
  return `rgba(59, 158, 98, ${alpha.toFixed(3)})`;
}

/**
 * Construye una trayectoria curva recortada a los bordes de las celdas A y B para que
 * la flecha y el origen jamás tapen los números centrales de inicio, destino ni celdas intermedias.
 */
function buildArcPath(
  from: { x: number; y: number },
  to: { x: number; y: number }
): { d: string; startX: number; startY: number } | null {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.1) return null;

  const ux = dx / dist;
  const uy = dy / dist;

  // Celdas adyacentes (distancia <= 15 yd): conector corto de borde a borde
  if (dist <= 14.5) {
    const trimStart = Math.min(3.4, dist * 0.32);
    const trimEnd = Math.min(3.8, dist * 0.36);
    const sx = from.x + ux * trimStart;
    const sy = from.y + uy * trimStart;
    const ex = to.x - ux * trimEnd;
    const ey = to.y - uy * trimEnd;
    return {
      d: `M ${sx.toFixed(2)} ${sy.toFixed(2)} L ${ex.toFixed(2)} ${ey.toFixed(2)}`,
      startX: sx,
      startY: sy,
    };
  }

  // Distancia >= 2 celdas: arco cuadrático que bordea las uniones de la grilla evitando el centro numérico
  const nx = -uy;
  const ny = ux;
  const mx = (from.x + to.x) / 2;
  const my = (from.y + to.y) / 2;

  // En una Bézier cuadrática el ápice en t=0.5 se desplaza 0.5 * ctrlOffset;
  // ~9.6 desplaza el arco ~4.8 yd justo hacia el filete entre filas/columnas.
  const ctrlOffset = Math.min(13, 8.8 + dist * 0.05);

  const candA = { x: mx + nx * ctrlOffset, y: my + ny * ctrlOffset };
  const candB = { x: mx - nx * ctrlOffset, y: my - ny * ctrlOffset };

  const apexA = { x: mx + nx * (ctrlOffset * 0.5), y: my + ny * (ctrlOffset * 0.5) };
  const apexB = { x: mx - nx * (ctrlOffset * 0.5), y: my - ny * (ctrlOffset * 0.5) };

  const inBounds = (p: { x: number; y: number }) =>
    p.x >= 3 && p.x <= 117 && p.y >= 3 && p.y <= 77;

  let ctrl = candA;
  if (inBounds(apexA) && !inBounds(apexB)) {
    ctrl = candA;
  } else if (!inBounds(apexA) && inBounds(apexB)) {
    ctrl = candB;
  } else {
    // Si ambos quedan dentro de la cancha, preferir el lado más cercano al centro vertical o superior
    const scoreA = Math.abs(apexA.y - 36) + Math.abs(apexA.x - 60) * 0.15;
    const scoreB = Math.abs(apexB.y - 36) + Math.abs(apexB.x - 60) * 0.15;
    ctrl = scoreA <= scoreB ? candA : candB;
  }

  // Recortar inicio y destino a lo largo de la tangente para dejar el dígito central 100% libre
  const t1x = ctrl.x - from.x;
  const t1y = ctrl.y - from.y;
  const t1Len = Math.hypot(t1x, t1y) || 1;
  const sx = from.x + (t1x / t1Len) * 3.85;
  const sy = from.y + (t1y / t1Len) * 3.85;

  const t2x = to.x - ctrl.x;
  const t2y = to.y - ctrl.y;
  const t2Len = Math.hypot(t2x, t2y) || 1;
  const ex = to.x - (t2x / t2Len) * 4.2;
  const ey = to.y - (t2y / t2Len) * 4.2;

  return {
    d: `M ${sx.toFixed(2)} ${sy.toFixed(2)} Q ${ctrl.x.toFixed(2)} ${ctrl.y.toFixed(2)} ${ex.toFixed(2)} ${ey.toFixed(2)}`,
    startX: sx,
    startY: sy,
  };
}

export function XTGridExplorer() {
  const [presetId, setPresetId] = useState<string>(PRESETS[0].id);
  const [fromCell, setFromCell] = useState<CellPos>(PRESETS[0].from);
  const [toCell, setToCell] = useState<CellPos>(PRESETS[0].to);
  const [picking, setPicking] = useState<'from' | 'to'>('to');
  const [hoverCell, setHoverCell] = useState<CellPos | null>(null);
  const [showAllValues, setShowAllValues] = useState<boolean>(true);

  const xtStart = OPEN_XT_12X8_V1[fromCell.row][fromCell.col];
  const xtEnd = OPEN_XT_12X8_V1[toCell.row][toCell.col];
  const delta = xtEnd - xtStart;

  const p1 = cellCenter(fromCell);
  const p2 = cellCenter(toCell);

  const previewDelta = (() => {
    if (!hoverCell) return null;
    const hoverXt = OPEN_XT_12X8_V1[hoverCell.row][hoverCell.col];
    return picking === 'from' ? xtEnd - hoverXt : hoverXt - xtStart;
  })();

  const activePreset = PRESETS.find((p) => p.id === presetId) ?? null;

  const handleCellSelect = (col: number, row: number) => {
    setPresetId('custom');
    if (picking === 'from') {
      setFromCell({ col, row });
      setPicking('to');
    } else {
      setToCell({ col, row });
    }
  };

  const handlePresetChange = (id: string) => {
    const found = PRESETS.find((p) => p.id === id);
    if (!found) return;
    setPresetId(id);
    setFromCell(found.from);
    setToCell(found.to);
    setPicking('to');
  };

  const handleSwap = () => {
    setPresetId('custom');
    setFromCell(toCell);
    setToCell(fromCell);
  };

  const handleReset = () => {
    handlePresetChange(PRESETS[0].id);
  };

  const deltaTone = delta > 0.00005 ? 'pos' : delta < -0.00005 ? 'neg' : 'zero';
  const deltaToneClass =
    deltaTone === 'pos'
      ? 'xt-route-delta__v--pos'
      : deltaTone === 'neg'
        ? 'xt-route-delta__v--neg'
        : '';

  // Ámbar táctico para progresión positiva (destaca nítidamente sobre la matriz verde xT)
  const arcColor =
    deltaTone === 'pos' ? '#DDA448' : deltaTone === 'neg' ? '#E84C3D' : '#98A59B';
  const startColor = '#56A3D9';
  const arrowMarkerId = `xt-head-${deltaTone}`;

  const mainArc = buildArcPath(p1, p2);
  const previewArc = (() => {
    if (!hoverCell) return null;
    const targetPt = cellCenter(hoverCell);
    return picking === 'from' ? buildArcPath(targetPt, p2) : buildArcPath(p1, targetPt);
  })();

  return (
    <div class="xt-viz">
      <div class="xt-toolbar">
        <div class="xt-toolbar__row xt-toolbar__row--lined">
          <div class="xt-toolbar__slot">
            <SegmentedControl<string>
              variant="tabs"
              mode="single"
              label="Seleccionar acción táctica sobre la matriz xT 12×8"
              options={PRESETS.map((p) => ({ value: p.id, label: p.label }))}
              value={presetId}
              onChange={handlePresetChange}
            />
          </div>

          <div class="xt-toolbar__slot xt-toolbar__slot--end">
            <button
              type="button"
              class={`xt-btn xt-btn--toggle${showAllValues ? ' is-active' : ''}`}
              aria-pressed={showAllValues}
              onClick={() => setShowAllValues((prev) => !prev)}
            >
              Valores xT
            </button>
            {presetId === 'custom' && (
              <button type="button" class="xt-btn xt-btn--ghost" onClick={handleReset}>
                <RotateCcw size={13} strokeWidth={1.6} aria-hidden="true" />
                <span>Restablecer</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Consola interactiva de ruta A → B */}
      <div class="xt-route-bar" role="region" aria-label="Control de celdas de inicio y destino xT">
        <button
          type="button"
          class={`xt-route-slot${picking === 'from' ? ' is-editing' : ''}`}
          aria-pressed={picking === 'from'}
          onClick={() => setPicking('from')}
        >
          <span class="xt-route-slot__head">
            <span class="xt-route-slot__tag">
              <span class="xt-route-slot__key">A</span>
              <span>Inicio · {cellZoneHint(fromCell)}</span>
            </span>
            {picking === 'from' && <span class="xt-route-slot__state">Fijando en grilla</span>}
          </span>
          <span class="xt-route-slot__val tabular">
            <span class="xt-route-slot__xt">{xtStart.toFixed(4)} xT</span>
            <span class="xt-route-slot__coords">{cellRangeLabel(fromCell)}</span>
          </span>
        </button>

        <button
          type="button"
          class="xt-route-swap"
          title="Invertir inicio (A) y destino (B)"
          aria-label="Invertir inicio y destino"
          onClick={handleSwap}
        >
          <ArrowLeftRight size={15} strokeWidth={1.6} aria-hidden="true" />
        </button>

        <button
          type="button"
          class={`xt-route-slot${picking === 'to' ? ' is-editing' : ''}`}
          aria-pressed={picking === 'to'}
          onClick={() => setPicking('to')}
        >
          <span class="xt-route-slot__head">
            <span class="xt-route-slot__tag">
              <span class="xt-route-slot__key xt-route-slot__key--end">B</span>
              <span>Destino · {cellZoneHint(toCell)}</span>
            </span>
            {picking === 'to' && <span class="xt-route-slot__state">Fijando en grilla</span>}
          </span>
          <span class="xt-route-slot__val tabular">
            <span class="xt-route-slot__xt">{xtEnd.toFixed(4)} xT</span>
            <span class="xt-route-slot__coords">{cellRangeLabel(toCell)}</span>
          </span>
        </button>

        <div class="xt-route-delta" aria-live="polite">
          <span class="xt-route-delta__k">Valor agregado (ΔxT)</span>
          <div class="xt-route-delta__main tabular">
            <span class={`xt-route-delta__v ${deltaToneClass}`}>
              {delta >= 0 ? '+' : ''}
              {delta.toFixed(4)}
            </span>
            <span class="xt-route-delta__sub">
              ({delta >= 0 ? '+' : ''}
              {(delta * 100).toFixed(2)}% gol)
            </span>
          </div>
        </div>
      </div>

      <Pitch120x80
        orientation="horizontal"
        scope="full"
        showCoords={false}
        lineOpacity={0.5}
        title="Matriz Expected Threat (xT) 12×8"
        ariaLabel="Matriz Expected Threat 12 por 8 sobre cancha StatsBomb 120 por 80"
        headerRight={
          <span class="xt-pitch-bar__coords" aria-live="polite">
            {hoverCell && previewDelta !== null ? (
              <>
                <span>
                  Vista previa · {picking === 'from' ? 'A' : 'B'} en ({hoverCell.col * 10}–
                  {(hoverCell.col + 1) * 10}, {hoverCell.row * 10}–{(hoverCell.row + 1) * 10}):
                </span>
                <strong
                  style={{
                    color:
                      previewDelta > 0.00005
                        ? '#3B9E62'
                        : previewDelta < -0.00005
                          ? '#E84C3D'
                          : '#EEF2EE',
                  }}
                >
                  ΔxT {previewDelta >= 0 ? '+' : ''}
                  {previewDelta.toFixed(4)}
                </strong>
              </>
            ) : (
              <span>
                Haz clic en una celda para fijar <strong>{picking === 'from' ? 'A (inicio)' : 'B (destino)'}</strong>
              </span>
            )}
          </span>
        }
        footerLeft={
          <span class="xt-scale-legend tabular">
            <span>0.006</span>
            <span class="xt-scale-legend__bar" aria-hidden="true" />
            <span>0.257 xT</span>
          </span>
        }
        attribution="Matriz 12×8 · Karun Singh (2018)"
        tooltip={
          <ChartTooltip
            visible={hoverCell !== null}
            xPct={hoverCell ? ((hoverCell.col * 10 + 5 + 2) / 124) * 100 : 50}
            yPct={hoverCell ? ((hoverCell.row * 10 + 5 + 2) / 84) * 100 : 50}
            title={hoverCell ? cellZoneHint(hoverCell) : ''}
            badge={
              hoverCell
                ? `xT ${OPEN_XT_12X8_V1[hoverCell.row][hoverCell.col].toFixed(4)}`
                : undefined
            }
            rows={
              hoverCell
                ? [
                    { label: 'Coordenadas', value: cellRangeLabel(hoverCell) },
                    ...(previewDelta !== null
                      ? [
                          {
                            label: `ΔxT si fijas ${picking === 'from' ? 'A' : 'B'} aquí`,
                            value: `${previewDelta >= 0 ? '+' : ''}${previewDelta.toFixed(4)}`,
                          },
                        ]
                      : []),
                  ]
                : []
            }
          />
        }
        overlay={
          <g pointer-events="none">
            {/* Números xT SIEMPRE por encima de la trayectoria, con halo mineral limpio */}
            {OPEN_XT_12X8_V1.map((rowVals, r) =>
              rowVals.map((val, c) => {
                const isStart = fromCell.col === c && fromCell.row === r;
                const isEnd = toCell.col === c && toCell.row === r;
                const isHovered = hoverCell?.col === c && hoverCell?.row === r;
                const showNumber = showAllValues || isStart || isEnd || isHovered;

                const numFill =
                  isStart || isEnd || isHovered || val >= 0.08
                    ? '#EEF2EE'
                    : val >= 0.025
                      ? '#C5CFC7'
                      : '#8D9A91';

                return (
                  <g key={`xt-lbl-${r}-${c}`}>
                    {showNumber && (
                      <text
                        x={c * 10 + 5}
                        y={r * 10 + 5.25}
                        text-anchor="middle"
                        dominant-baseline="central"
                        fill={numFill}
                        font-family="Golos Text, sans-serif"
                        font-size={isStart || isEnd ? '2.05' : '1.85'}
                        font-weight={isStart || isEnd || val >= 0.1 ? '700' : '500'}
                        paint-order="stroke"
                        stroke="#0D120F"
                        stroke-width="2.8"
                        stroke-linejoin="round"
                        vector-effect="non-scaling-stroke"
                      >
                        {val.toFixed(3)}
                      </text>
                    )}

                    {/* Etiqueta compacta A en esquina superior izquierda (Cobalto mineral) */}
                    {isStart && (
                      <g>
                        <rect
                          x={c * 10 + 0.55}
                          y={r * 10 + 0.55}
                          width="2.55"
                          height="2.35"
                          fill="#0B0F0C"
                          stroke={startColor}
                          stroke-width="0.85"
                          vector-effect="non-scaling-stroke"
                        />
                        <text
                          x={c * 10 + 1.82}
                          y={r * 10 + 1.82}
                          text-anchor="middle"
                          dominant-baseline="central"
                          fill={startColor}
                          font-family="Golos Text, sans-serif"
                          font-size="1.55"
                          font-weight="700"
                        >
                          A
                        </text>
                      </g>
                    )}

                    {/* Etiqueta compacta B en esquina superior derecha */}
                    {isEnd && (
                      <g>
                        <rect
                          x={c * 10 + 6.9}
                          y={r * 10 + 0.55}
                          width="2.55"
                          height="2.35"
                          fill="#0B0F0C"
                          stroke={arcColor}
                          stroke-width="0.85"
                          vector-effect="non-scaling-stroke"
                        />
                        <text
                          x={c * 10 + 8.18}
                          y={r * 10 + 1.82}
                          text-anchor="middle"
                          dominant-baseline="central"
                          fill={arcColor}
                          font-family="Golos Text, sans-serif"
                          font-size="1.55"
                          font-weight="700"
                        >
                          B
                        </text>
                      </g>
                    )}
                  </g>
                );
              })
            )}
          </g>
        }
      >
        <defs>
          <marker
            id="xt-head-pos"
            viewBox="0 0 10 10"
            refX="8.2"
            refY="5"
            markerWidth="3.6"
            markerHeight="3.6"
            orient="auto"
            markerUnits="userSpaceOnUse"
          >
            <path d="M 0 1.8 L 9.5 5 L 0 8.2 z" fill="#DDA448" />
          </marker>
          <marker
            id="xt-head-neg"
            viewBox="0 0 10 10"
            refX="8.2"
            refY="5"
            markerWidth="3.6"
            markerHeight="3.6"
            orient="auto"
            markerUnits="userSpaceOnUse"
          >
            <path d="M 0 1.8 L 9.5 5 L 0 8.2 z" fill="#E84C3D" />
          </marker>
          <marker
            id="xt-head-zero"
            viewBox="0 0 10 10"
            refX="8.2"
            refY="5"
            markerWidth="3.6"
            markerHeight="3.6"
            orient="auto"
            markerUnits="userSpaceOnUse"
          >
            <path d="M 0 1.8 L 9.5 5 L 0 8.2 z" fill="#98A59B" />
          </marker>
        </defs>

        {/* Grilla 12×8 interactiva */}
        <g onMouseLeave={() => setHoverCell(null)}>
          {OPEN_XT_12X8_V1.map((rowVals, r) =>
            rowVals.map((val, c) => {
              const isStart = fromCell.col === c && fromCell.row === r;
              const isEnd = toCell.col === c && toCell.row === r;
              const isHovered = hoverCell?.col === c && hoverCell?.row === r;

              const strokeColor = isEnd
                ? arcColor
                : isStart
                  ? startColor
                  : isHovered
                    ? '#98A59B'
                    : '#232E27';

              const strokeWidth = isEnd ? '1.05' : isStart ? '0.95' : isHovered ? '0.85' : '0.6';

              return (
                <rect
                  key={`xt-${r}-${c}`}
                  x={c * 10}
                  y={r * 10}
                  width={10}
                  height={10}
                  fill={cellFill(val)}
                  stroke={strokeColor}
                  stroke-width={strokeWidth}
                  vector-effect="non-scaling-stroke"
                  style={{ cursor: 'pointer' }}
                  tabIndex={0}
                  role="button"
                  aria-label={`Celda x ${c * 10}-${(c + 1) * 10}, y ${r * 10}-${(r + 1) * 10}: xT ${val.toFixed(4)}`}
                  onMouseEnter={() => setHoverCell({ col: c, row: r })}
                  onFocus={() => setHoverCell({ col: c, row: r })}
                  onClick={() => handleCellSelect(c, r)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleCellSelect(c, r);
                    }
                  }}
                />
              );
            })
          )}
        </g>

        {/* Previsualización curva tenue al pasar el cursor (siempre debajo de los números) */}
        {previewArc && (
          <path
            d={previewArc.d}
            fill="none"
            stroke="#98A59B"
            stroke-width="0.95"
            stroke-dasharray="4 3"
            opacity="0.55"
            vector-effect="non-scaling-stroke"
            pointer-events="none"
          />
        )}

        {/* Trayectoria curva A → B recortada a los bordes (siempre debajo de los números) */}
        {mainArc && (
          <g pointer-events="none">
            <path
              d={mainArc.d}
              fill="none"
              stroke={arcColor}
              stroke-width="1.45"
              stroke-opacity="0.9"
              vector-effect="non-scaling-stroke"
              marker-end={`url(#${arrowMarkerId})`}
            />
            <circle
              cx={mainArc.startX}
              cy={mainArc.startY}
              r="0.7"
              fill="#0B0F0C"
              stroke={arcColor}
              stroke-width="1"
              vector-effect="non-scaling-stroke"
            />
          </g>
        )}
      </Pitch120x80>

      <p class="xt-coord-note text-sm">
        {activePreset
          ? activePreset.note
          : `Ruta personalizada: ${cellZoneHint(fromCell)} (${cellRangeLabel(fromCell)}) → ${cellZoneHint(toCell)} (${cellRangeLabel(toCell)}). Selecciona A o B arriba para editar cada extremo o usa ⇄ para invertir.`}
      </p>
    </div>
  );
}
