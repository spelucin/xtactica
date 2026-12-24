import { withBase } from '../lib/paths';
export interface PitchReferenceRow {
  label: string;
  coordX: string;
  coordY: string;
  usage: string;
  sheets: Array<{ order: string; href: string }>;
}

export interface SourceCitation {
  name: string;
  desc: string;
  url?: string;
}

const CH01 = withBase('/cuaderno/geometria-de-campo-y-zonas');
const CH02 = withBase('/cuaderno/formaciones');
const CH03 = withBase('/cuaderno/roles');
const CH04 = withBase('/cuaderno/momentos-del-juego');

export const PITCH_REFERENCE_ROWS: PitchReferenceRow[] = [
  {
    label: 'Tercios / 4 zonas UEFA',
    coordX: '0–40–80–120 · cada 30 yd',
    coordY: '0–80',
    usage: 'Altura de bloque, fases de juego y Field Tilt',
    sheets: [{ order: '1.2', href: `${CH01}/tercios-cuatro-zonas-y-inclinacion-de-campo` }],
  },
  {
    label: '5 carriles y Half-Spaces',
    coordX: '0–120',
    coordY: '18–30 y 50–62 (12 yd)',
    usage: 'Recepciones diagonales y cuadrícula de 20 zonas',
    sheets: [{ order: '1.3', href: `${CH01}/carriles-espacios-intermedios-y-20-zonas` }],
  },
  {
    label: 'Zona 14 (18 zonas)',
    coordX: '80–100',
    coordY: '26.7–53.3 (equid.) · 18–62 (táct.)',
    usage: 'Filtración central y desplazamiento a Z13 / Z15',
    sheets: [{ order: '1.4', href: `${CH01}/18-zonas-y-zona-14` }],
  },
  {
    label: 'Microzonas del área',
    coordX: '94–102 · 102–114 · 114–120',
    coordY: '18–30 · 30–50 · 50–62',
    usage: 'Área chica, Zona Dorada, cutbacks y ángulos muertos',
    sheets: [{ order: '1.5', href: `${CH01}/microzonas-del-area` }],
  },
  {
    label: 'Matriz xT (12×8)',
    coordX: '12 columnas de 10 yd',
    coordY: '8 filas de 10 yd',
    usage: 'Valoración por cadenas de Markov y ΔxT',
    sheets: [{ order: '1.6', href: `${CH01}/maup-y-amenaza-esperada` }],
  },
  {
    label: 'Umbral PPDA (60%)',
    coordX: '≥ 48 (rival ≤ 72)',
    coordY: '0–80',
    usage: 'Intensidad de presión alta y geometría de bloque',
    sheets: [{ order: '1.7', href: `${CH01}/espacio-defensivo-bloque-y-seguimiento` }],
  },
  {
    label: 'Formaciones, fases y Shifts',
    coordX: '0–120 (juego abierto + defensa)',
    coordY: '0–80 (rival en 120−x, 80−y)',
    usage: 'Familias, mutación con/sin balón y Tactical Shifts',
    sheets: [
      { order: '2.1', href: `${CH02}/taxonomia-y-familias` },
      { order: '2.2', href: `${CH02}/mutacion-con-y-sin-balon` },
      { order: '2.3', href: `${CH02}/emparejamientos-y-cambios` },
    ],
  },
  {
    label: 'Compacidad, grafos y Tracking 25 Hz',
    coordX: 'Δx, Δy, Convex Hull, 5 Hz/25 Hz',
    coordY: 'Elipses σ, mediana y roles EM',
    usage: 'Bloque recortado, aristas ΔxT y algoritmo húngaro',
    sheets: [
      { order: '2.4', href: `${CH02}/lineas-compacidad-y-envolvente-convexa` },
      { order: '2.5', href: `${CH02}/redes-de-pases-y-grafos` },
      { order: '2.6', href: `${CH02}/deteccion-automatica-y-seguimiento` },
    ],
  },
  {
    label: 'Roles KDE (30×20) y grupos de pares',
    coordX: 'Celdas 4×4 yd (σ = 1.35)',
    coordY: 'Con/sin balón · 6 ejes p90',
    usage: 'Posiciones vs. roles, clasificación 4 capas, banda derecha, dosier 21 perfiles y scatter',
    sheets: [
      { order: '3.1', href: `${CH03}/posiciones-frente-a-roles` },
      { order: '3.2', href: `${CH03}/anatomia-de-un-rol` },
      { order: '3.3', href: `${CH03}/dosier-global-de-roles` },
      { order: '3.4', href: `${CH03}/grupos-de-pares-y-trampas` },
    ],
  },
  {
    label: 'Los 4 momentos del juego y ABP',
    coordX: 'x ≥ 48 (PPDA) · x ≥ 80 (FT/ABP)',
    coordY: '5 carriles · 6 zonas ABP · ≤15 s',
    usage: 'Progresión ΔxT, xG/Monte Carlo, defensa PAdj, transiciones por Game State y corpus ABP (115 PJ)',
    sheets: [
      { order: '4.1', href: `${CH04}/salida-y-progresion` },
      { order: '4.2', href: `${CH04}/creacion-y-finalizacion` },
      { order: '4.3', href: `${CH04}/organizacion-defensiva-y-ppda` },
      { order: '4.4', href: `${CH04}/transiciones-y-estado-del-marcador` },
      { order: '4.5', href: `${CH04}/balon-parado-abp` },
    ],
  },
];

export const OPEN_DATA_SOURCES: SourceCitation[] = [
  {
    name: 'IFAB — Laws of the Game (Law 1)',
    desc: 'Rangos reglamentarios internacionales del terreno (100–110 m × 64–75 m) y estándar recomendado UEFA/FIFA (105 × 68 m).',
    url: 'https://www.theifab.com/laws/latest/the-field-of-play/',
  },
  {
    name: 'StatsBomb Open Data (Spec v4.0)',
    desc: 'Estándar principal 120×80 (yardas) y corpus real de partidos abiertos usados en los Capítulos 01, 02, 03 y 04.',
    url: 'https://github.com/statsbomb/open-data',
  },
  {
    name: 'Karun Singh — open_xt_12x8_v1.json',
    desc: 'Matriz pública oficial 12×8 de Expected Threat (0.0064 a 0.2575) proyectada sobre StatsBomb 120×80 en la ficha 1.6.',
    url: 'https://karun.in/blog/expected-threat.html',
  },
  {
    name: 'mplsoccer Pitch Documentation',
    desc: 'Especificación de sistemas de coordenadas y conversión cruzada entre StatsBomb, Opta, Wyscout, Understat y Tracab.',
    url: 'https://mplsoccer.readthedocs.io/',
  },
  {
    name: 'Metrica Sports & SkillCorner',
    desc: 'Muestras abiertas de datos de tracking óptico (25 Hz) y coordenadas normalizadas de los 22 futbolistas.',
    url: 'https://github.com/metrica-sports/sample-data',
  },
  {
    name: 'FBref Stats Glossary & Understat',
    desc: 'Convenciones de tercios defensivo/medio/ofensivo y series históricas normalizadas en [0, 1] × [0, 1].',
    url: 'https://fbref.com',
  },
];

export const TACTICAL_SOURCES: SourceCitation[] = [
  {
    name: 'Horn, Williams & Ensum (2002)',
    desc: '«Attacking in central areas» (Insight, FA Coaches Association Journal): estudio empírico fundacional sobre Zona 14.',
  },
  {
    name: 'Taylor, Mellalieu & James (2004) · Rees et al. (2010)',
    desc: 'Perfilado espacial posicional y corroboración posterior del impacto de pases centrales hacia el área.',
  },
  {
    name: 'René Marić (2014) — Spielverlagerung',
    desc: '«Half-Spaces» (Halbräume): fundamento geométrico de los 5 carriles verticales, visión diagonal y espacio entre líneas.',
    url: 'https://spielverlagerung.com/',
  },
  {
    name: 'Martí Perarnau (2014) — Herr Pep',
    desc: 'Documentación de la cuadrícula de 20 zonas (5×4) y reglas posicionales de ocupación en el Bayern Múnich.',
  },
  {
    name: 'Jonathan Wilson · Michael Cox',
    desc: 'Inverting the Pyramid y Zonal Marking: evolución histórica de sistemas, Pirámide (2-3-5), WM y estructuras modernas.',
  },
  {
    name: "The Analyst (Opta), Coaches' Voice, MBP, Ericsports & Total Football Analysis",
    desc: 'Field Tilt, 4 zonas UEFA, Zona De Bruyne (Z15), cutbacks, emparejamientos en espejo y taxonomía operativa de modelos de juego (incl. Academia Toca y Vete).',
  },
];

export const ANALYTICS_SOURCES: SourceCitation[] = [
  {
    name: 'Stan Openshaw (1984) — MAUP',
    desc: 'The Modifiable Areal Unit Problem (CATMOG 38): sesgo estadístico de fronteras rígidas y resolución de grillas.',
  },
  {
    name: 'Sarah Rudd (2011) — NESSIS',
    desc: 'Formulación pionera de valoración ofensiva en fútbol mediante cadenas de Markov sobre zonas del campo.',
  },
  {
    name: 'Colin Trainor (2014) — StatsBomb (PPDA)',
    desc: '«Defensive Metrics: Measuring the Intensity of a High Press»: definición de PPDA y recorte funcional del 60% (x ≥ 48).',
    url: 'https://statsbomb.com/',
  },
  {
    name: 'StatsBomb Research & Michael Caley',
    desc: 'Geometría angular de remate (xG), Zona Dorada / Danger Zone y brecha empírica entre centros aéreos y cutbacks.',
  },
  {
    name: 'Stefan Reinartz & Jens Hegeler (Impect, 2016)',
    desc: 'Packing: valoración de progresión según rivales y defensores superados detrás de la línea del balón.',
  },
  {
    name: 'Taki & Hasegawa (2000) · Spearman (2018)',
    desc: 'Regiones dominantes dinámicas (Voronoi cinemático) y Pitch Control físico-probabilístico (MIT Sloan 2018).',
  },
  {
    name: 'Fernández, Bornn & Cervone (2018, 2019)',
    desc: '«Wide Open Spaces» y «Decomposing the Immeasurable Sport» (MIT Sloan): creación de espacio sin balón y EPV junto al FC Barcelona.',
  },
  {
    name: 'Bialkowski et al. (2014) · Shaw & Glickman (2019) · Bauer, Anzer & Shaw (2023)',
    desc: 'Formaciones dinámicas separadas en posesión/defensa, algoritmo húngaro (EM), distancia de Wasserstein y clasificación CNN por fase en Bundesliga (IEEE ICDM, Barça Analytics, JSA).',
  },
  {
    name: 'Javier Buldú et al. · American Soccer Analysis · Ted Knutson',
    desc: 'Teoría de grafos complejos en redes de pases (Betweenness, Closeness, Clustering), sesgo de Game State, diseño de radares de percentiles y scouting por grupos de pares.',
  },
  {
    name: 'David Sumpter (Soccermatics), Friends of Tracking & Soccerment',
    desc: 'Modelado matemático abierto de MAUP, xT iterativo, redes de pases (centralidad), Convex Hulls, compacidad y teselaciones espaciales.',
  },
  {
    name: 'Marek Kwiatkowski & Ted Knutson (2014) · PAdj & PSxG',
    desc: 'Ajuste defensivo por posesión rival (Possession-Adjusted Defensive Stats) y separación de calidad de remate previa vs. post-golpeo.',
  },
  {
    name: 'Sander IJtsma (11tegen11) · Danny Page · StatsBomb Set Piece Research',
    desc: 'Simulación Monte Carlo de xG / puntos esperados (xPts), eficiencia comparada de córners (cerrados, abiertos y en corto) y retención en saques de banda (Thomas Grønnemark).',
  },
];
