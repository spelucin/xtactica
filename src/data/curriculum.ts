export type SheetStatus = 'published' | 'upcoming';

export interface ChapterSheet {
  id: string;
  order: string;
  title: string;
  shortTitle: string;
  slug: string;
  status: SheetStatus;
  metrics?: string[];
  keywords?: string[];
  summary: string;
}

export interface Chapter {
  number: number;
  code: string;
  slug: string;
  title: string;
  scopeTag: string;
  centralQuestion: string;
  keySheetSlug: string;
  summary: string;
  sheets: ChapterSheet[];
}

export const CURRICULUM: Chapter[] = [
  {
    number: 1,
    code: '01',
    slug: '01-field-geometry-and-zones',
    title: 'Field Geometry and Zones',
    scopeTag: 'Coordenadas 120×80, carriles, Zona 14, xT y tracking 25 Hz',
    centralQuestion:
      '¿Cómo convertimos coordenadas crudas (x, y) de distintos proveedores en particiones espaciales y modelos de valor que describan el peligro real?',
    keySheetSlug: '01-field-geometry-and-zones/06-maup-y-expected-threat',
    summary:
      'Del estándar StatsBomb 120×80 y las macrozonas hasta los 5 carriles, Zona 14, microzonas del área, Expected Threat (xT), espacio defensivo y tracking 25 Hz.',
    sheets: [
      {
        id: 'coordenadas-y-proveedores',
        order: '1.1',
        title: 'El estándar StatsBomb 120×80 y los sistemas de proveedores',
        shortTitle: 'Coordenadas 120×80 y proveedores',
        slug: '01-field-geometry-and-zones/01-coordenadas-y-proveedores',
        status: 'published',
        metrics: ['StatsBomb 120×80', 'IFAB', 'Opta', 'Wyscout', 'Understat', 'Metrica'],
        keywords: [
          'coordenadas',
          'proveedores',
          'regla 1',
          'ifab',
          '105x68',
          'mplsoccer',
          'normalización',
          'tracab',
          'skillcorner',
          'yardas',
        ],
        summary:
          'Cómo proyectar canchas reales (IFAB) y normalizar Opta, Wyscout, Understat, Metrica y tracking al estándar único StatsBomb 120×80.',
      },
      {
        id: 'tercios-cuatro-zonas-y-field-tilt',
        order: '1.2',
        title: 'División longitudinal: tercios, 4 zonas y Field Tilt',
        shortTitle: 'Tercios, 4 zonas y Field Tilt',
        slug: '01-field-geometry-and-zones/02-tercios-cuatro-zonas-y-field-tilt',
        status: 'published',
        metrics: ['Tercios', 'Field Tilt', '4 zonas UEFA'],
        keywords: [
          'tercio defensivo',
          'tercio medio',
          'tercio final',
          'posesión estéril',
          'juego de posición',
          'iniciación',
          'construcción',
          'progresión',
          'finalización',
          'bloque',
        ],
        summary:
          'Tercios horizontales, medición de dominio territorial mediante Field Tilt y subdivisión en 4 zonas operativas de entrenamiento.',
      },
      {
        id: 'carriles-half-spaces-y-20-zonas',
        order: '1.3',
        title: 'Los 5 carriles verticales, Half-Spaces y la cuadrícula de 20 zonas',
        shortTitle: '5 carriles, Half-Spaces y 20 zonas',
        slug: '01-field-geometry-and-zones/03-carriles-half-spaces-y-20-zonas',
        status: 'published',
        metrics: ['5 carriles', 'Half-Spaces', '20 zonas'],
        keywords: [
          'espacios intermedios',
          'halbräume',
          'marić',
          'spielverlagerung',
          'guardiola',
          'herr pep',
          'perarnau',
          'amplitud',
          'campo visual diagonal',
        ],
        summary:
          'Proyección lateral del área en 5 carriles, por qué los half-spaces deciden la táctica moderna y las reglas de la cuadrícula de 20 zonas.',
      },
      {
        id: '18-zonas-y-zona-14',
        order: '1.4',
        title: 'El modelo de 18 zonas, Zona 14 y el desplazamiento a Z13 y Z15',
        shortTitle: '18 zonas y Zona 14 (Z13 y Z15)',
        slug: '01-field-geometry-and-zones/04-18-zonas-y-zona-14',
        status: 'published',
        metrics: ['18 zonas', 'Zona 14', 'Zonas 13 y 15'],
        keywords: [
          'horn',
          'williams',
          'ensum',
          'frontal del área',
          'zona de bruyne',
          'de bruyne',
          'messi',
          'asistencias',
          'equidistante',
          'táctica',
        ],
        summary:
          'Matriz 6×3 en variantes equidistante y táctica, evidencia empírica original de Zona 14 y evolución moderna hacia Z13 y Z15.',
      },
      {
        id: 'microzonas-del-area',
        order: '1.5',
        title: 'Microzonas del área y probabilidad de gol (finalización)',
        shortTitle: 'Microzonas del área y finalización',
        slug: '01-field-geometry-and-zones/05-microzonas-del-area',
        status: 'published',
        metrics: ['Área chica', 'Zona Dorada', 'Cutback', 'xG'],
        keywords: [
          'golden zone',
          'danger zone',
          '6-yard box',
          'pase atrás',
          'ángulos muertos',
          'medialuna',
          'edge of the box',
          'centros aéreos',
          'remates',
        ],
        summary:
          'Las 5 microzonas críticas dentro y alrededor del área: Área chica, Zona Dorada, Cutbacks, Ángulos muertos y Medialuna sobre datos reales.',
      },
      {
        id: 'maup-y-expected-threat',
        order: '1.6',
        title: 'Fronteras rígidas (MAUP) y valoración espacial Expected Threat (xT)',
        shortTitle: 'MAUP y Expected Threat (xT)',
        slug: '01-field-geometry-and-zones/06-maup-y-expected-threat',
        status: 'published',
        metrics: ['MAUP', 'xT', 'ΔxT', 'Markov 12×8'],
        keywords: [
          'openshaw',
          'expected threat',
          'karun singh',
          'sarah rudd',
          'cadenas de markov',
          'grilla 12x8',
          'valoración',
          'progresión',
          'fronteras',
        ],
        summary:
          'Por qué las cajas fijas distorsionan los límites (MAUP) y cómo las cadenas de Markov de Expected Threat asignan valor matemático a cada celda 12×8.',
      },
      {
        id: 'espacio-defensivo-bloque-y-tracking',
        order: '1.7',
        title: 'Espacio defensivo (PPDA), bloque relativo y tracking 25 Hz',
        shortTitle: 'Espacio defensivo, bloque y tracking',
        slug: '01-field-geometry-and-zones/07-espacio-defensivo-bloque-y-tracking',
        status: 'published',
        metrics: ['PPDA', 'Convex Hull', 'Packing', 'Voronoi', 'Pitch Control', 'EPV'],
        keywords: [
          'trainor',
          'altura defensiva',
          'entre líneas',
          'zwischenlinienraum',
          'compacidad',
          'envolvente convexa',
          'impect',
          'spearman',
          'fernández',
          'bornn',
          'taki',
          'tracking 25hz',
        ],
        summary:
          'Umbral PPDA (60%), geometría relativa al bloque (intervalos, Convex Hulls y Packing) y superficies dinámicas con tracking: Voronoi, Pitch Control y EPV.',
      },
    ],
  },
  {
    number: 2,
    code: '02',
    slug: '02-formaciones',
    title: 'Formaciones y estructura colectiva',
    scopeTag: 'Familias Back 4/3-5, mutación por fase, grafos y EM 25 Hz',
    centralQuestion:
      '¿Por qué falla el código de formación en Starting XI y cómo reconstruimos la geometría real con y sin balón mediante redes de pases y tracking?',
    keySheetSlug: '02-formaciones/05-redes-de-pases-y-grafos',
    summary:
      'Del código de Starting XI y las familias Back 4 / Back 3-5 hasta la mutación con/sin balón, emparejamientos, compacidad, redes de pases y detección automática con tracking 25 Hz.',
    sheets: [
      {
        id: 'taxonomia-y-familias',
        order: '2.1',
        title: 'Modelo de juego, sistema y taxonomía de formaciones',
        shortTitle: 'Taxonomía y familias de sistemas',
        slug: '02-formaciones/01-taxonomia-y-familias',
        status: 'published',
        metrics: ['Starting XI', 'Modelo de juego', 'Back 4 / Back 3-5', 'Formas 3-2-5'],
        keywords: [
          'formaciones',
          'taxonomía',
          'modelo de juego',
          'pirámide',
          'wm',
          'back 4',
          'back 3',
          '4-3-3',
          '3-5-2',
          'serie a',
          'napoli',
          'frosinone',
          'fragmentación',
          'wilson',
          'cox',
        ],
        summary:
          'Modelo de juego vs. formación, linaje histórico (2-3-5 y WM), familias Back 4 y Back 3/5, distribución completa de Serie A 2015/16 (380 partidos) y contraste Napoli vs. Frosinone.',
      },
      {
        id: 'mutacion-con-y-sin-balon',
        order: '2.2',
        title: 'Mutación dinámica: planeada vs. formas con y sin balón',
        shortTitle: 'Mutación con y sin balón',
        slug: '02-formaciones/02-mutacion-con-y-sin-balon',
        status: 'published',
        metrics: ['In vs. Out of Possession', 'Rest Defense', '3-2-5 / 5-4-1', 'Δx_fase'],
        keywords: [
          'mutación',
          'con balón',
          'sin balón',
          'rest defense',
          'vigilancia ofensiva',
          'salida lavolpiana',
          '5 carriles',
          'bundesliga',
          'dortmund',
          'leverkusen',
          'bynoe-gittens',
          'bialkowski',
          'shaw',
          'bauer',
        ],
        summary:
          'Evidencia empírica de la doble estructura con/sin balón, rest defense, ocupación de los 5 carriles y vectores reales en Bayer Leverkusen vs. Borussia Dortmund (Bundesliga 2023/24).',
      },
      {
        id: 'emparejamientos-y-cambios',
        order: '2.3',
        title: 'Emparejamientos, asimetrías y Tactical Shifts',
        shortTitle: 'Emparejamientos y Tactical Shifts',
        slug: '02-formaciones/03-emparejamientos-y-cambios',
        status: 'published',
        metrics: ['Emparejamiento en espejo', 'Asimetría lateral', 'Tactical Shift', 'Game State'],
        keywords: [
          'emparejamientos',
          'espejo',
          'hombre libre',
          'asimetría',
          'tactical shift',
          'game state',
          'marcador',
          'copa américa',
          'perú',
          'canadá',
          'davies',
          'bombito',
          'invertido',
        ],
        summary:
          'Emparejamientos en espejo vs. desajustes, medición de asimetrías laterales, sesgo de Game State y Tactical Shift real al minuto 45 en Perú vs. Canadá (Copa América 2024).',
      },
      {
        id: 'lineas-compacidad-y-convex-hull',
        order: '2.4',
        title: 'Líneas, compacidad, espacio entre líneas y envolventes convexas',
        shortTitle: 'Líneas, compacidad y Convex Hull',
        slug: '02-formaciones/04-lineas-compacidad-y-convex-hull',
        status: 'published',
        metrics: ['Compacidad Δx / Δy', 'Compacidad recortada', 'Zwischenlinienraum', 'Convex Hull'],
        keywords: [
          'líneas',
          'compacidad',
          'compacidad recortada',
          'entre líneas',
          'zwischenlinienraum',
          'convex hull',
          'envolvente convexa',
          'arquero',
          'outlier',
          'punta descolgado',
          'indian super league',
          'kerala blasters',
          'chennaiyin',
        ],
        summary:
          'Altura de bloque, compacidad vertical Δx y horizontal Δy, compacidad recortada sin punta descolgado y Convex Hull sobre Kerala Blasters vs. Chennaiyin (ISL 2021/22, 0–45\', 0-0).',
      },
      {
        id: 'redes-de-pases-y-grafos',
        order: '2.5',
        title: 'Reconstruir la forma real: redes de pases y teoría de grafos',
        shortTitle: 'Redes de pases y teoría de grafos',
        slug: '02-formaciones/05-redes-de-pases-y-grafos',
        status: 'published',
        metrics: ['Pass Networks', 'Betweenness C_B', 'Closeness / Clustering', 'Aristas ΔxT', 'Elipses σ'],
        keywords: [
          'red de pases',
          'pass network',
          'grafos',
          'degree',
          'betweenness',
          'closeness',
          'clustering',
          'motivos de pase',
          'falacia del centroide',
          'elipses',
          'mediana',
          'euro 2024',
          'eslovenia',
          'dinamarca',
          'ligue 1',
          'lorient',
          'jouffre',
          'buldú',
        ],
        summary:
          'Pipeline de ventana limpia, métricas de grafos, ponderación volumen vs. ΔxT y elipses de dispersión σ sobre Eslovenia vs. Dinamarca (Euro 2024) y Lorient vs. Bordeaux (Ligue 1).',
      },
      {
        id: 'deteccion-automatica-y-tracking',
        order: '2.6',
        title: 'La frontera con Tracking 25 Hz: detección automática de formaciones',
        shortTitle: 'Tracking 25 Hz y detección automática',
        slug: '02-formaciones/06-deteccion-automatica-y-tracking',
        status: 'published',
        metrics: ['Tracking 25 Hz', 'Algoritmo húngaro (EM)', 'Distancia de Wasserstein', 'CNN por fase'],
        keywords: [
          'tracking',
          '25 hz',
          'algoritmo húngaro',
          'asignación dinámica de roles',
          'em',
          'wasserstein',
          'earth mover',
          'cnn',
          'metrica sports',
          'sample_game_2',
          'permuta',
          'bialkowski',
          'shaw',
          'bauer',
        ],
        summary:
          'Por qué el promedio por dorsal colapsa ante permutas y cómo EM + algoritmo húngaro, Wasserstein y CNN reconstruyen la estructura en vivo sobre Metrica Sports Sample_Game_2 (25 Hz).',
      },
    ],
  },
  {
    number: 3,
    code: '03',
    slug: '03-roles',
    title: 'Posiciones y roles tácticos',
    scopeTag: '21 perfiles KDE, radares 6 ejes, banda derecha y pares',
    centralQuestion:
      '¿Cómo separamos posición nominal de rol táctico real para construir radares de percentiles y grupos de pares que no mientan en scouting?',
    keySheetSlug: '03-roles/03-dosier-global-de-roles',
    summary:
      'Separación entre etiqueta nominal y rol táctico con mapas de calor KDE 120×80, radares de percentiles reales (6 ejes por posición), dosier global de 21 perfiles (con 2 extremos izq. y 3 der.) y grupos de pares.',
    sheets: [
      {
        id: 'posiciones-vs-roles',
        order: '3.1',
        title: 'El mapa de posiciones vs. la realidad de los roles',
        shortTitle: 'Posiciones nominales vs. roles',
        slug: '03-roles/01-posiciones-vs-roles',
        status: 'published',
        metrics: ['Posición vs. Rol', 'GROUP BY position', 'KDE 120×80', 'Radar 6 ejes'],
        keywords: [
          'posiciones',
          'roles',
          'perfil',
          'lateral invertido',
          'carrilero',
          'lateral posicional',
          'hakimi',
          'dani alves',
          'johnston',
          'scouting',
          'percentiles',
        ],
        summary:
          'Posición nominal vs. rol táctico vs. perfil del jugador, las 6 familias base y contraste real de dos Right Back opuestos: Achraf Hakimi vs. Dani Alves (n = 179 pares).',
      },
      {
        id: 'anatomia-de-un-rol',
        order: '3.2',
        title: 'Cómo se clasifican los roles tácticos desde los datos',
        shortTitle: 'Clasificación de roles tácticos',
        slug: '03-roles/02-anatomia-de-un-rol',
        status: 'published',
        metrics: ['Taxonomías de roles', 'Clasificación 3 ejes', 'Banda derecha (y > 50)', 'KDE 30×20'],
        keywords: [
          'clasificación',
          'taxonomía de roles',
          'dorsales',
          'léxico táctico',
          'marco 4 capas',
          'banda derecha',
          'extremo derecho',
          'zurdos',
          'inswinger',
          'dembélé',
          'lamine yamal',
          'messi',
          'heatmap',
          'kde',
          'radar',
          'percentiles',
          'p90',
        ],
        summary:
          'Los cuatro sistemas de clasificación de roles, criterios por línea, matices estratégicos de la zona derecha (y > 50) y lectura rigurosa de KDE y radares.',
      },
      {
        id: 'dosier-global-de-roles',
        order: '3.3',
        title: 'Dosier global de roles tácticos (21 perfiles reales)',
        shortTitle: 'Dosier global (21 perfiles)',
        slug: '03-roles/03-dosier-global-de-roles',
        status: 'published',
        metrics: ['21 perfiles reales', '8 competiciones · 424 PJ', 'Comparador A vs. B'],
        keywords: [
          'dosier',
          'sweeper keeper',
          'ronwen williams',
          'camilo vargas',
          'joachim andersen',
          'hincapié',
          'troost-ekong',
          'ahmed jahouh',
          'amrabat',
          'kessié',
          'florian wirtz',
          'james rodríguez',
          'nico williams',
          'lookman',
          'dembélé',
          'lamine yamal',
          'messi',
          'extremo derecho',
          'mezzala',
          'regista',
          'stopper',
        ],
        summary:
          'Explorador y comparador interactivo de 21 roles reales en 8 competiciones (424 partidos), cubriendo ambas bandas en extremos, con mapas KDE con/sin balón, radares de percentiles y fichas de 4 capas.',
      },
      {
        id: 'grupos-de-pares-y-trampas',
        order: '3.4',
        title: 'Detectar roles con datos: grupos de pares, roles híbridos y trampas',
        shortTitle: 'Grupos de pares y trampas',
        slug: '03-roles/04-grupos-de-pares-y-trampas',
        status: 'published',
        metrics: ['Peer Groups', 'Clustering conductual', 'Roles híbridos', 'Team-Style Bias'],
        keywords: [
          'grupos de pares',
          'peer groups',
          'clustering',
          'roles híbridos',
          'team-style bias',
          'sesgo',
          'scatter',
          'extremos',
          'padj',
          'muestra',
          'scouting',
        ],
        summary:
          'Cómo construir grupos de pares justos y clustering conductual, anatomía de roles híbridos, los 5 sesgos críticos en scouting y scatter real sobre ST, FB, CB, MF y W.',
      },
    ],
  },
  {
    number: 4,
    code: '04',
    slug: '04-momentos-del-juego',
    title: 'Los 4 momentos del juego y balón parado',
    scopeTag: 'Field Tilt/ΔxT, xG/Monte Carlo, PPDA/PAdj, Game State y ABP',
    centralQuestion:
      '¿Qué métricas y controles de sesgo (varianza, PAdj, Game State y separación de ABP) permiten diagnosticar con rigor cada momento del partido?',
    keySheetSlug: '04-momentos-del-juego/02-creacion-y-finalizacion',
    summary:
      'Salida y progresión (Field Tilt y ΔxT), creación y varianza de finalización (xG, PSxG y Monte Carlo), organización defensiva (PPDA y PAdj), transiciones bajo Game State y balón parado (ABP) sobre 5 partidos y un corpus de 115 jornadas.',
    sheets: [
      {
        id: 'salida-y-progresion',
        order: '4.1',
        title: 'Organización ofensiva: salida y progresión',
        shortTitle: 'Salida, Field Tilt y ΔxT',
        slug: '04-momentos-del-juego/01-salida-y-progresion',
        status: 'published',
        metrics: ['Field Tilt', 'ΔxT (12×8)', 'Pases/Cond. progresivas', 'Event vs. Tracking'],
        keywords: [
          'salida',
          'progresión',
          'build-up',
          'field tilt',
          'xt',
          'dxt',
          'pase rompe-líneas',
          'conducciones progresivas',
          'bayer leverkusen',
          'rb leipzig',
          'bundesliga',
          '3895052',
          'team-style bias',
          'capas de datos',
        ],
        summary:
          'Estructuras de salida (3-2, 2-3, 4-2-4), Field Tilt, pases rompe-líneas, ΔxT y límites de event data frente a tracking en Bayer Leverkusen 3–2 RB Leipzig (Bundesliga 2023/24).',
      },
      {
        id: 'creacion-y-finalizacion',
        order: '4.2',
        title: 'Organización ofensiva: creación y finalización',
        shortTitle: 'Creación, xG y varianza',
        slug: '04-momentos-del-juego/02-creacion-y-finalizacion',
        status: 'published',
        metrics: ['xG / npxG', 'npxG/tiro', 'xA / PSxG', 'Monte Carlo (xPts)'],
        keywords: [
          'creación',
          'finalización',
          'xg',
          'npxg',
          'xa',
          'xag',
          'psxg',
          'cutback',
          'varianza',
          'monte carlo',
          'xpts',
          'xg upset',
          'venezuela',
          'méxico',
          'copa américa',
          '3939979',
          'rondón',
          'romo',
        ],
        summary:
          'Cutbacks vs. centros, equilibrio volumen/calidad (npxG/tiro), xA, PSxG y simulación Monte Carlo (10,000 repeticiones) en el xG upset Venezuela 1–0 México (Copa América 2024).',
      },
      {
        id: 'organizacion-defensiva-y-ppda',
        order: '4.3',
        title: 'Organización defensiva: presión, bloques y PAdj',
        shortTitle: 'Presión, PPDA y PAdj',
        slug: '04-momentos-del-juego/03-organizacion-defensiva-y-ppda',
        status: 'published',
        metrics: ['PPDA (x ≥ 48)', 'Altura defensiva', 'Recup. altas', 'PAdj'],
        keywords: [
          'defensa',
          'presión',
          'bloques',
          'pressing triggers',
          'sombras de cobertura',
          'cover shadows',
          'ppda',
          'padj',
          'ajuste por posesión',
          'recuperaciones altas',
          'high turnovers',
          'camerún',
          'guinea',
          'afcon',
          '3920389',
        ],
        summary:
          'Disparadores de presión, sombras de cobertura, umbral PPDA (x ≥ 48), recuperaciones altas e inversión de ranking por ajuste de posesión (PAdj) en Camerún 1–1 Guinea (AFCON 2023).',
      },
      {
        id: 'transiciones-y-game-state',
        order: '4.4',
        title: 'Transiciones: ataque-defensa, defensa-ataque y Game State',
        shortTitle: 'Transiciones y Game State',
        slug: '04-momentos-del-juego/04-transiciones-y-game-state',
        status: 'published',
        metrics: ['Contrapresión', 'Rest Defense', 'Velocidad directa', 'Game State'],
        keywords: [
          'transiciones',
          'contrapresión',
          'gegenpressing',
          'rest defense',
          'vigilancia ofensiva',
          'faltas tácticas',
          'velocidad directa',
          'game state',
          'marcador',
          'marseille',
          'as monaco',
          'ligue 1',
          '3900527',
        ],
        summary:
          'Contrapresión, vigilancia ofensiva (3+2 / 2+3), velocidad directa, faltas tácticas y sesgo de Game State sobre 61 transiciones en Olympique de Marseille 3–3 AS Monaco (Ligue 1 2015/16).',
      },
      {
        id: 'balon-parado-abp',
        order: '4.5',
        title: 'Balón parado (ABP) y contaminación de datasets',
        shortTitle: 'Balón parado (ABP)',
        slug: '04-momentos-del-juego/05-balon-parado-abp',
        status: 'published',
        metrics: ['Córners (1,117)', 'TL directos/indirectos', 'Saques banda', 'ABP vs. Open Play'],
        keywords: [
          'balón parado',
          'abp',
          'córners',
          'inswinger',
          'outswinger',
          'tiros libres',
          'saques de banda',
          'marcaje zonal',
          'marcaje mixto',
          'contaminación',
          'play_pattern',
          'isl',
          'odisha',
          'chennaiyin',
          '3817880',
        ],
        summary:
          'Eficiencia de córners, tiros libres y saques de banda sobre 115 partidos (ISL 2021/22), partido Odisha 2–2 Chennaiyin y separación estricta entre juego abierto y ABP.',
      },
    ],
  },
];

export function getTotalSheetCounts() {
  let published = 0;
  let total = 0;
  for (const chapter of CURRICULUM) {
    total += chapter.sheets.length;
    published += chapter.sheets.filter((s) => s.status === 'published').length;
  }
  return { published, total };
}

export function getChapterCounts(chapter: Chapter) {
  const total = chapter.sheets.length;
  const published = chapter.sheets.filter((s) => s.status === 'published').length;
  return { published, total };
}

export function getPublishedSheets(): Array<
  ChapterSheet & { chapterNumber: number; chapterCode: string; chapterTitle: string }
> {
  return CURRICULUM.flatMap((chapter) =>
    chapter.sheets
      .filter((sheet) => sheet.status === 'published')
      .map((sheet) => ({
        ...sheet,
        chapterNumber: chapter.number,
        chapterCode: chapter.code,
        chapterTitle: chapter.title,
      }))
  );
}

export function getChapterHref(slug: string): string {
  return `/cuaderno/${slug}`;
}

export function getChapterBySlug(slug: string): Chapter | undefined {
  return CURRICULUM.find((c) => c.slug === slug);
}

export function getChapterByCode(code: string): Chapter | undefined {
  return CURRICULUM.find((c) => c.code === code);
}

export function getAdjacentChapters(slug: string): { prev: Chapter | null; next: Chapter | null } {
  const idx = CURRICULUM.findIndex((c) => c.slug === slug);
  if (idx === -1) return { prev: null, next: null };
  return {
    prev: idx > 0 ? CURRICULUM[idx - 1] : null,
    next: idx < CURRICULUM.length - 1 ? CURRICULUM[idx + 1] : null,
  };
}

export function getAdjacentSheets(currentSlug: string) {
  const published = getPublishedSheets();
  const idx = published.findIndex((s) => s.slug === currentSlug);
  if (idx === -1) {
    return { prev: null, next: null };
  }
  return {
    prev: idx > 0 ? published[idx - 1] : null,
    next: idx < published.length - 1 ? published[idx + 1] : null,
  };
}
