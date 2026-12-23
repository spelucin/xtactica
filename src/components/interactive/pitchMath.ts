export type PitchOrientation = 'horizontal' | 'vertical';
export type PitchScope = 'full' | 'attacking-half' | 'final-third';

export interface PitchPoint {
  x: number;
  y: number;
}

export type ZoneLayerId =
  | 'thirds'
  | 'fourZones'
  | 'lanes'
  | 'grid20'
  | 'grid18'
  | 'microzones';

export type ZoneTone = 'green' | 'red' | 'sky' | 'amber' | 'teal' | 'neutral';

export interface ZoneDef {
  id: string;
  layer: ZoneLayerId;
  label: string;
  shortLabel: string;
  x: number;
  y: number;
  w: number;
  h: number;
  tone?: ZoneTone;
  description: string;
}

/** Exact StatsBomb 120×80 dimensions (yards). */
export const PITCH = {
  LENGTH: 120,
  WIDTH: 80,
  HALF_X: 60,
  HALF_Y: 40,
  PENALTY_AREA_W: 18,
  PENALTY_AREA_H: 44,
  PENALTY_AREA_Y: 18,
  SIX_YARD_W: 6,
  SIX_YARD_H: 20,
  SIX_YARD_Y: 30,
  GOAL_W: 8,
  GOAL_Y: 36,
  GOAL_DEPTH: 2,
  PENALTY_SPOT_LEFT_X: 12,
  PENALTY_SPOT_RIGHT_X: 108,
  CENTER_CIRCLE_R: 10,
} as const;

export function getPitchViewBox(orientation: PitchOrientation, scope: PitchScope): string {
  if (orientation === 'horizontal') {
    if (scope === 'final-third') return '76 -2 47 84';
    if (scope === 'attacking-half') return '58 -2 65 84';
    return '-3 -2 126 84';
  }
  if (scope === 'final-third') return '-2 -3 84 47';
  if (scope === 'attacking-half') return '-2 -3 84 65';
  return '-2 -3 84 126';
}

/**
 * Projects a canonical StatsBomb (x, y) point into SVG viewport coordinates
 * for upright labels (outside the rotated <g>).
 */
export function pitchToSvgPoint(
  x: number,
  y: number,
  orientation: PitchOrientation
): { sx: number; sy: number } {
  if (orientation === 'horizontal') {
    return { sx: x, sy: y };
  }
  return { sx: y, sy: PITCH.LENGTH - x };
}

/**
 * Inverse-projects a pointer client position on the SVG back into canonical
 * StatsBomb 120×80 coordinates, regardless of horizontal/vertical rotation or crop.
 */
export function clientToPitchCoords(
  svg: SVGSVGElement,
  clientX: number,
  clientY: number,
  orientation: PitchOrientation
): PitchPoint | null {
  const ctm = svg.getScreenCTM();
  if (!ctm) return null;

  const pt = svg.createSVGPoint();
  pt.x = clientX;
  pt.y = clientY;
  const svgPt = pt.matrixTransform(ctm.inverse());

  const rawX = orientation === 'horizontal' ? svgPt.x : PITCH.LENGTH - svgPt.y;
  const rawY = orientation === 'horizontal' ? svgPt.y : svgPt.x;

  if (rawX < 0 || rawX > PITCH.LENGTH || rawY < 0 || rawY > PITCH.WIDTH) {
    return null;
  }

  return {
    x: Math.round(rawX * 10) / 10,
    y: Math.round(rawY * 10) / 10,
  };
}

/** Converts a canonical StatsBomb (x, y) coordinate into major provider systems. */
export interface ProviderCoordRow {
  provider: string;
  grid: string;
  origin: string;
  xLabel: string;
  yLabel: string;
  formulaToSB: string;
}

export function statsBombToProviders(x: number, y: number): ProviderCoordRow[] {
  const optaX = x / 1.2;
  const optaY = 100 - y / 0.8;
  const wyscoutX = x / 1.2;
  const wyscoutY = y / 0.8;
  const normX = x / 120;
  const normY = y / 80;
  const uefaX = (x / 120) * 105;
  const uefaY = ((80 - y) / 80) * 68;
  const trackingX = ((x - 60) / 120) * 105;
  const trackingY = ((40 - y) / 80) * 68;

  return [
    {
      provider: 'StatsBomb (estándar xTactica)',
      grid: '120 × 80 yd',
      origin: 'Arriba-izquierda (y ↓)',
      xLabel: x.toFixed(1),
      yLabel: y.toFixed(1),
      formulaToSB: 'Nativo',
    },
    {
      provider: 'Opta (Stats Perform)',
      grid: '100 × 100 %',
      origin: 'Abajo-izquierda (y ↑)',
      xLabel: optaX.toFixed(1),
      yLabel: optaY.toFixed(1),
      formulaToSB: 'x = 1.2·x_opta, y = 0.8·(100 − y_opta)',
    },
    {
      provider: 'Wyscout (Hudl)',
      grid: '100 × 100 %',
      origin: 'Arriba-izquierda (y ↓)',
      xLabel: wyscoutX.toFixed(1),
      yLabel: wyscoutY.toFixed(1),
      formulaToSB: 'x = 1.2·x_wy, y = 0.8·y_wy',
    },
    {
      provider: 'Understat / Metrica Sports',
      grid: '[0, 1] × [0, 1]',
      origin: 'Arriba-izquierda (y ↓)',
      xLabel: normX.toFixed(3),
      yLabel: normY.toFixed(3),
      formulaToSB: 'x = 120·x_n, y = 80·y_n',
    },
    {
      provider: 'UEFA / FIFA (metros reales)',
      grid: '105 × 68 m',
      origin: 'Abajo-izquierda (y ↑)',
      xLabel: `${uefaX.toFixed(1)} m`,
      yLabel: `${uefaY.toFixed(1)} m`,
      formulaToSB: 'x = (120/105)·x_m, y = 80 − (80/68)·y_m',
    },
    {
      provider: 'Tracking (Tracab / SkillCorner)',
      grid: '[-52.5, 52.5] × [-34, 34] m',
      origin: 'Centro (0, 0) (y ↑)',
      xLabel: `${trackingX >= 0 ? '+' : ''}${trackingX.toFixed(1)} m`,
      yLabel: `${trackingY >= 0 ? '+' : ''}${trackingY.toFixed(1)} m`,
      formulaToSB: 'x = 60 + (120/105)·x_t, y = 40 − (80/68)·y_t',
    },
  ];
}

export const THIRDS_ZONES: ZoneDef[] = [
  {
    id: 'third-def',
    layer: 'thirds',
    label: 'Tercio defensivo',
    shortLabel: 'Tercio 1',
    x: 0,
    y: 0,
    w: 40,
    h: 80,
    tone: 'sky',
    description:
      'Salida de balón (build-up) con posesión y bloque bajo sin balón (x: 0–40). Las pérdidas aquí penalizan de forma inmediata en xG concedido.',
  },
  {
    id: 'third-mid',
    layer: 'thirds',
    label: 'Tercio medio (progresión)',
    shortLabel: 'Tercio 2',
    x: 40,
    y: 0,
    w: 40,
    h: 80,
    tone: 'teal',
    description:
      'Zona de progresión, transiciones y bloque medio (x: 40–80). Aquí se disputa el control de la altura del partido.',
  },
  {
    id: 'third-att',
    layer: 'thirds',
    label: 'Tercio final (base de Field Tilt)',
    shortLabel: 'Tercio 3',
    x: 80,
    y: 0,
    w: 40,
    h: 80,
    tone: 'green',
    description:
      'Zona de creación de ocasiones, presión alta y finalización (x ≥ 80). La proporción de pases o toques aquí define el Field Tilt.',
  },
];

export const FOUR_ZONES_UEFA: ZoneDef[] = [
  {
    id: 'uefa-1',
    layer: 'fourZones',
    label: 'Zona 1 · Iniciación',
    shortLabel: 'Iniciación',
    x: 0,
    y: 0,
    w: 30,
    h: 80,
    tone: 'neutral',
    description:
      'Salida desde portería y primeros pases de centrales para atraer la primera línea de presión rival (x: 0–30).',
  },
  {
    id: 'uefa-2',
    layer: 'fourZones',
    label: 'Zona 2 · Creación / Construcción',
    shortLabel: 'Creación',
    x: 30,
    y: 0,
    w: 30,
    h: 80,
    tone: 'sky',
    description:
      'Consolidación de superioridades en campo propio y fijación del bloque medio antes de cruzar la divisoria (x: 30–60).',
  },
  {
    id: 'uefa-3',
    layer: 'fourZones',
    label: 'Zona 3 · Progresión / Tres cuartos',
    shortLabel: 'Tres cuartos',
    x: 60,
    y: 0,
    w: 30,
    h: 80,
    tone: 'teal',
    description:
      'Desequilibrio en campo rival, recepciones entre líneas y activación de half-spaces hacia la frontal (x: 60–90).',
  },
  {
    id: 'uefa-4',
    layer: 'fourZones',
    label: 'Zona 4 · Finalización',
    shortLabel: 'Finalización',
    x: 90,
    y: 0,
    w: 30,
    h: 80,
    tone: 'green',
    description:
      'Último pase, ruptura al área, cutbacks y remate efectivo dentro de los últimos 30 metros de ataque (x: 90–120).',
  },
];

export const FIVE_LANES_ZONES: ZoneDef[] = [
  {
    id: 'lane-left-wide',
    layer: 'lanes',
    label: 'Banda izquierda',
    shortLabel: 'Banda izq.',
    x: 0,
    y: 0,
    w: 120,
    h: 18,
    tone: 'sky',
    description:
      'Amplitud exterior (y: 0–18, ancho 18 yd). Fija al lateral rival y genera duelos 1v1, pero limita el ángulo visual a 180°.',
  },
  {
    id: 'lane-left-half',
    layer: 'lanes',
    label: 'Espacio intermedio izquierdo (Left Half-Space)',
    shortLabel: 'Half-space izq.',
    x: 0,
    y: 18,
    w: 120,
    h: 12,
    tone: 'teal',
    description:
      'Pasillo interior izquierdo (y: 18–30, ancho 12 yd). Progresión diagonal, recepción perfilada entre líneas y remate a pie cambiado.',
  },
  {
    id: 'lane-center',
    layer: 'lanes',
    label: 'Carril central',
    shortLabel: 'Central',
    x: 0,
    y: 30,
    w: 120,
    h: 20,
    tone: 'amber',
    description:
      'Eje de circulación y fijación de centrales (y: 30–50, ancho 20 yd). Camino más corto al arco, pero con máxima densidad defensiva.',
  },
  {
    id: 'lane-right-half',
    layer: 'lanes',
    label: 'Espacio intermedio derecho (Right Half-Space)',
    shortLabel: 'Half-space der.',
    x: 0,
    y: 50,
    w: 120,
    h: 12,
    tone: 'teal',
    description:
      'Pasillo interior derecho (y: 50–62, ancho 12 yd). Dilema defensivo entre central, lateral y pivote; corredor de centros tensos al segundo palo.',
  },
  {
    id: 'lane-right-wide',
    layer: 'lanes',
    label: 'Banda derecha',
    shortLabel: 'Banda der.',
    x: 0,
    y: 62,
    w: 120,
    h: 18,
    tone: 'sky',
    description:
      'Amplitud exterior derecha (y: 62–80, ancho 18 yd). Estira horizontalmente el bloque rival para aislar el lado débil.',
  },
];

/** 20-zone positional play grid (5 vertical lanes × 4 horizontal phases). */
export const GRID_20_ZONES: ZoneDef[] = (() => {
  const xEdges = [0, 30, 60, 90, 120];
  const phaseNames = ['Iniciación', 'Creación', 'Progresión', 'Finalización'];
  const yBands: Array<{ y: number; h: number; label: string; isHalfSpace: boolean }> = [
    { y: 0, h: 18, label: 'Banda izq.', isHalfSpace: false },
    { y: 18, h: 12, label: 'Half-space izq.', isHalfSpace: true },
    { y: 30, h: 20, label: 'Centro', isHalfSpace: false },
    { y: 50, h: 12, label: 'Half-space der.', isHalfSpace: true },
    { y: 62, h: 18, label: 'Banda der.', isHalfSpace: false },
  ];

  const zones: ZoneDef[] = [];
  let idx = 1;
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 5; r++) {
      const band = yBands[r];
      zones.push({
        id: `g20-${idx}`,
        layer: 'grid20',
        label: `Zona ${idx} · ${phaseNames[c]} (${band.label})`,
        shortLabel: `${idx}`,
        x: xEdges[c],
        y: band.y,
        w: 30,
        h: band.h,
        tone: band.isHalfSpace ? 'teal' : 'neutral',
        description:
          'Cuadrícula de 20 zonas (5 carriles × 4 franjas) de Juego de Posición: regla de ocupación máxima de 2 jugadores en la misma línea horizontal y 3 en el mismo carril vertical.',
      });
      idx += 1;
    }
  }
  return zones;
})();

function buildGrid18(variant: 'equidistant' | 'tactical'): ZoneDef[] {
  const cols = [0, 20, 40, 60, 80, 100, 120];
  const rows = variant === 'equidistant' ? [0, 26.7, 53.3, 80] : [0, 18, 62, 80];
  const zones: ZoneDef[] = [];
  let num = 1;

  for (let c = 0; c < 6; c++) {
    for (let r = 0; r < 3; r++) {
      const isZ14 = num === 14;
      const isZ13or15 = num === 13 || num === 15;
      const x = cols[c];
      const w = cols[c + 1] - cols[c];
      const y = Math.round(rows[r] * 10) / 10;
      const h = Math.round((rows[r + 1] - rows[r]) * 10) / 10;

      let label = `Zona ${num}`;
      let description =
        variant === 'equidistant'
          ? `Celda ${num} de la matriz 6×3 equidistante (filas de 26.7 yd) normalizada a StatsBomb 120×80.`
          : `Celda ${num} de la matriz 6×3 táctica alineada al ancho del área grande (y: 18–62).`;

      if (isZ14) {
        label = 'Zona 14 (frontal del área)';
        description =
          'Rectángulo central inmediato al área rival (x: 80–100). Horn, Williams & Ensum (2002) hallaron que los pases hacia el área desde aquí producen hasta 4× más goles que desde banda lateral.';
      } else if (num === 13) {
        label = 'Zona 13 (creación interior izquierda)';
        description =
          'Corredor izquierdo adjunto a Zona 14 (x: 80–100). Vía alternativa de progresión cuando el rival compacta el centro con doble pivote.';
      } else if (num === 15) {
        label = 'Zona 15 (creación interior derecha / Zona De Bruyne)';
        description =
          'Corredor derecho adjunto a Zona 14 (x: 80–100). En su borde con el half-space derecho nace la llamada «Zona De Bruyne» para centros tensos entre arquero y defensores.';
      } else if (num === 17) {
        label = 'Zona 17 (corazón del área rival)';
        description =
          'Rectángulo central de finalización (x: 100–120). Concentra la mayoría de los remates de alto xG y los goles sin penal.';
      }

      zones.push({
        id: `z18-${variant}-${num}`,
        layer: 'grid18',
        label,
        shortLabel: `Z${num}`,
        x,
        y,
        w,
        h,
        tone: isZ14 ? 'red' : isZ13or15 ? 'teal' : num === 17 ? 'amber' : 'neutral',
        description,
      });
      num += 1;
    }
  }
  return zones;
}

export const GRID_18_ZONES: ZoneDef[] = buildGrid18('equidistant');
export const GRID_18_TACTICAL_ZONES: ZoneDef[] = buildGrid18('tactical');

/** Five corroborated finishing microzones in and around the penalty box. */
export const BOX_MICROZONES: ZoneDef[] = [
  {
    id: 'micro-edge-box',
    layer: 'microzones',
    label: 'Medialuna / Rechace (Edge of the Box)',
    shortLabel: 'Medialuna',
    x: 94,
    y: 30,
    w: 8,
    h: 20,
    tone: 'sky',
    description:
      'Territorio de segundas jugadas tras despejes y tiros de media distancia (x: 94–102, y: 30–50). xG típico bajo (0.03–0.06) salvo remate sin oposición.',
  },
  {
    id: 'micro-flank-left',
    layer: 'microzones',
    label: 'Ángulo muerto / Flanco izquierdo del área',
    shortLabel: 'Flanco',
    x: 102,
    y: 18,
    w: 10,
    h: 12,
    tone: 'neutral',
    description:
      'Zona trampa para rematadores impacientes (x: 102–112, y: 18–30): el ángulo hacia el arco se cierra rápido (xG < 0.06–0.10) y suele convenir un pase extra.',
  },
  {
    id: 'micro-flank-right',
    layer: 'microzones',
    label: 'Ángulo muerto / Flanco derecho del área',
    shortLabel: 'Flanco',
    x: 102,
    y: 50,
    w: 10,
    h: 12,
    tone: 'neutral',
    description:
      'Flanco derecho del área (x: 102–112, y: 50–62): ángulo reducido frente al arquero, mejor como plataforma de pase hacia la Zona Dorada.',
  },
  {
    id: 'micro-cutback-left',
    layer: 'microzones',
    label: 'Zona de Cutback izquierda (pase atrás)',
    shortLabel: 'Cutback',
    x: 112,
    y: 18,
    w: 8,
    h: 12,
    tone: 'teal',
    description:
      'Llegada a línea de fondo izquierda dentro del área (x: 112–120, y: 18–30) para descarga rasa atrás hacia (108, 40) a contrapié de los centrales.',
  },
  {
    id: 'micro-cutback-right',
    layer: 'microzones',
    label: 'Zona de Cutback derecha (pase atrás)',
    shortLabel: 'Cutback',
    x: 112,
    y: 50,
    w: 8,
    h: 12,
    tone: 'teal',
    description:
      'Llegada a línea de fondo derecha (x: 112–120, y: 50–62) para pase atrás raso hacia la Zona Dorada, muy superior en conversión a los centros aéreos.',
  },
  {
    id: 'micro-golden',
    layer: 'microzones',
    label: 'Zona Dorada (Golden Zone / Danger Zone)',
    shortLabel: 'Zona Dorada',
    x: 102,
    y: 30,
    w: 12,
    h: 20,
    tone: 'amber',
    description:
      'Corredor central entre el ancho del área chica y la frontal (x: 102–114, y: 30–50). Concentra la mayor proporción de goles sin penal por combinar ángulo y cercanía.',
  },
  {
    id: 'micro-six-yard',
    layer: 'microzones',
    label: 'Área chica (6-Yard Box)',
    shortLabel: 'Área chica',
    x: 114,
    y: 30,
    w: 6,
    h: 20,
    tone: 'red',
    description:
      'Zona de remates al primer toque, rebotes y dominio aéreo del arquero (x: 114–120, y: 30–50). Máxima probabilidad de gol por disparo (> 0.35–0.60 xG).',
  },
];

/**
 * Official Karun Singh Expected Threat (xT) 12×8 matrix (open_xt_12x8_v1.json).
 * Rows correspond to y ∈ [0..80] (8 rows of 10 yd); cols to x ∈ [0..120] (12 cols of 10 yd).
 */
export const OPEN_XT_12X8_V1: readonly (readonly number[])[] = [
  [0.00638303, 0.00779616, 0.00844854, 0.00977659, 0.01126267, 0.01248344, 0.01473596, 0.0174506, 0.02122129, 0.02756312, 0.03485072, 0.0379259],
  [0.00750072, 0.00878589, 0.00942382, 0.0105949, 0.01214719, 0.0138454, 0.01611813, 0.01870347, 0.02401521, 0.02953272, 0.04066992, 0.04647721],
  [0.0088799, 0.00977745, 0.01001304, 0.01110462, 0.01269174, 0.01429128, 0.01685596, 0.01935132, 0.0241224, 0.02855202, 0.05491138, 0.06442595],
  [0.00941056, 0.01082722, 0.01016549, 0.01132376, 0.01262646, 0.01484598, 0.01689528, 0.0199707, 0.02385149, 0.03511326, 0.10805102, 0.25745362],
  [0.00941056, 0.01082722, 0.01016549, 0.01132376, 0.01262646, 0.01484598, 0.01689528, 0.0199707, 0.02385149, 0.03511326, 0.10805102, 0.25745362],
  [0.0088799, 0.00977745, 0.01001304, 0.01110462, 0.01269174, 0.01429128, 0.01685596, 0.01935132, 0.0241224, 0.02855202, 0.05491138, 0.06442595],
  [0.00750072, 0.00878589, 0.00942382, 0.0105949, 0.01214719, 0.0138454, 0.01611813, 0.01870347, 0.02401521, 0.02953272, 0.04066992, 0.04647721],
  [0.00638303, 0.00779616, 0.00844854, 0.00977659, 0.01126267, 0.01248344, 0.01473596, 0.0174506, 0.02122129, 0.02756312, 0.03485072, 0.0379259],
];

/** Andrew's monotone chain convex hull in 2D. */
export function computeConvexHull(points: PitchPoint[]): PitchPoint[] {
  if (points.length <= 2) return [...points];
  const sorted = [...points].sort((a, b) => (a.x === b.x ? a.y - b.y : a.x - b.x));
  const cross = (o: PitchPoint, a: PitchPoint, b: PitchPoint) =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

  const lower: PitchPoint[] = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }

  const upper: PitchPoint[] = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }

  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

/** Shoelace formula for polygon area in square yards. */
export function polygonArea(poly: PitchPoint[]): number {
  if (poly.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) / 2;
}

/**
 * Computes exact Voronoi cells clipped to the StatsBomb [0, 120] × [0, 80] rectangle
 * via Sutherland-Hodgman half-plane clipping against every perpendicular bisector.
 */
export function computeVoronoiPolygons(sites: PitchPoint[]): PitchPoint[][] {
  const clipHalfPlane = (
    poly: PitchPoint[],
    a: PitchPoint,
    b: PitchPoint
  ): PitchPoint[] => {
    if (poly.length === 0) return [];
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const dx = b.x - a.x;
    const dy = b.y - a.y;

    // Point p is inside half-plane closer to site a iff (p - m) · (b - a) <= 0
    const evalDist = (p: PitchPoint) => (p.x - mx) * dx + (p.y - my) * dy;

    const out: PitchPoint[] = [];
    for (let i = 0; i < poly.length; i++) {
      const curr = poly[i];
      const next = poly[(i + 1) % poly.length];
      const dCurr = evalDist(curr);
      const dNext = evalDist(next);
      const currIn = dCurr <= 1e-9;
      const nextIn = dNext <= 1e-9;

      if (currIn && nextIn) {
        out.push(next);
      } else if (currIn && !nextIn) {
        const t = dCurr / (dCurr - dNext);
        out.push({ x: curr.x + t * (next.x - curr.x), y: curr.y + t * (next.y - curr.y) });
      } else if (!currIn && nextIn) {
        const t = dCurr / (dCurr - dNext);
        out.push({ x: curr.x + t * (next.x - curr.x), y: curr.y + t * (next.y - curr.y) });
        out.push(next);
      }
    }
    return out;
  };

  const bounds: PitchPoint[] = [
    { x: 0, y: 0 },
    { x: PITCH.LENGTH, y: 0 },
    { x: PITCH.LENGTH, y: PITCH.WIDTH },
    { x: 0, y: PITCH.WIDTH },
  ];

  return sites.map((site, i) => {
    let poly = bounds;
    for (let j = 0; j < sites.length; j++) {
      if (i === j) continue;
      poly = clipHalfPlane(poly, site, sites[j]);
      if (poly.length === 0) break;
    }
    return poly;
  });
}
