import type { EntityId } from './entities';

import { withBase } from '../lib/paths';

export type MatchChapterCode = '01' | '02' | '04';

export interface MatchSheetLink {
  order: string;
  href: string;
}

export interface MatchVideoLink {
  label: string;
  url: string;
}

export interface VideotecaMatch {
  id: string;
  chapterCode: MatchChapterCode;
  homeTeam: string;
  awayTeam: string;
  homeEntity?: EntityId;
  awayEntity?: EntityId;
  score: string;
  competition: string;
  date: string;
  matchId: string;
  provider: 'StatsBomb' | 'Metrica';
  whatToWatch: string;
  videoLinks: MatchVideoLink[];
  sheets: MatchSheetLink[];
  dataUrl: string;
}

export interface CompetitionPoolEntry {
  competition: string;
  season: string;
  entities: EntityId[];
  players: string;
  profilesCount: number;
}

const CH01 = withBase('/cuaderno/geometria-de-campo-y-zonas');
const CH02 = withBase('/cuaderno/formaciones');
const CH04 = withBase('/cuaderno/momentos-del-juego');

export const VIDEOTECA_CHAPTER_FILTERS: Array<{ value: 'all' | MatchChapterCode; label: string }> = [
  { value: 'all', label: 'Todos' },
  { value: '01', label: 'Cap 01' },
  { value: '02', label: 'Cap 02' },
  { value: '04', label: 'Cap 04' },
];

export const FEATURED_MATCHES: VideotecaMatch[] = [
  {
    id: 'arg-fra-2022',
    chapterCode: '01',
    homeTeam: 'Argentina',
    awayTeam: 'Francia',
    homeEntity: 'argentina',
    awayEntity: 'france',
    score: '3–3 (4–2 pen.)',
    competition: 'Mundial FIFA 2022 · Final',
    date: '2022-12-18',
    matchId: '3869685',
    provider: 'StatsBomb',
    whatToWatch:
      'Asimetría de Argentina hasta el 63\': Messi en Zona 14 / half-space derecho liberando a Di María en banda izquierda aislada, remates en Zona Dorada y contraste de bloque alto (PPDA 2.72 vs. 2.67).',
    videoLinks: [
      { label: 'Resumen FIFA (YouTube)', url: 'https://www.youtube.com/watch?v=zhEWqfP6V_w' },
      { label: 'FIFA+', url: 'https://www.fifa.com/en/watch/63XwuAOoqYgNW0Q3E9PxJG' },
    ],
    sheets: [
      { order: '1.1', href: `${CH01}/coordenadas-y-proveedores` },
      { order: '1.2', href: `${CH01}/tercios-cuatro-zonas-y-inclinacion-de-campo` },
      { order: '1.3', href: `${CH01}/carriles-espacios-intermedios-y-20-zonas` },
      { order: '1.4', href: `${CH01}/18-zonas-y-zona-14` },
      { order: '1.5', href: `${CH01}/microzonas-del-area` },
      { order: '1.6', href: `${CH01}/maup-y-amenaza-esperada` },
      { order: '1.7', href: `${CH01}/espacio-defensivo-bloque-y-seguimiento` },
    ],
    dataUrl: withBase('/data/arg-fra-2022/shots.json'),
  },
  {
    id: 'nap-tor-2016',
    chapterCode: '02',
    homeTeam: 'Napoli',
    awayTeam: 'Torino',
    homeEntity: 'napoli',
    score: '2–1',
    competition: 'Serie A 2015/16 · J18',
    date: '2016-01-06',
    matchId: '3879669',
    provider: 'StatsBomb',
    whatToWatch:
      'Misma etiqueta 4-3-3 en planilla que Frosinone, pero con bloque defensivo alto (x = 67.2), 59.5% de circulación interior y líneas juntas (8.5 yd entre defensa y mediocampo).',
    videoLinks: [
      { label: 'Resumen Serie A (YouTube)', url: 'https://www.youtube.com/watch?v=VQ9_vIEkTRw' },
    ],
    sheets: [{ order: '2.1', href: `${CH02}/taxonomia-y-familias` }],
    dataUrl: withBase('/data/cap2-formaciones/2-1-serie-a-taxonomia.json'),
  },
  {
    id: 'sam-fro-2016',
    chapterCode: '02',
    homeTeam: 'Sampdoria',
    awayTeam: 'Frosinone',
    homeEntity: 'sampdoria',
    awayEntity: 'frosinone',
    score: '2–0',
    competition: 'Serie A 2015/16 · J27',
    date: '2016-02-28',
    matchId: '3879763',
    provider: 'StatsBomb',
    whatToWatch:
      'Contraste del mismo código 4-3-3 en planilla: Frosinone defiende 25.3 yd más atrás (x = 41.9) y prioriza juego exterior, demostrando por qué GROUP BY formation engaña.',
    videoLinks: [
      { label: 'Resumen Serie A (YouTube)', url: 'https://www.youtube.com/watch?v=S5GWhma9kmY' },
    ],
    sheets: [{ order: '2.1', href: `${CH02}/taxonomia-y-familias` }],
    dataUrl: withBase('/data/cap2-formaciones/2-1-serie-a-taxonomia.json'),
  },
  {
    id: 'lev-bvb-2023',
    chapterCode: '02',
    homeTeam: 'Bayer Leverkusen',
    awayTeam: 'Borussia Dortmund',
    homeEntity: 'bayer-leverkusen',
    awayEntity: 'borussia-dortmund',
    score: '1–1',
    competition: '1. Bundesliga 2023/24 · J13',
    date: '2023-12-03',
    matchId: '3895158',
    provider: 'StatsBomb',
    whatToWatch:
      'Doble vida con balón vs. sin balón (0–63\', 0-1): Dortmund cae 15.3 yd al defender (Bynoe-Gittens se desplaza +35.7 yd) mientras el 3-4-2-1 de Leverkusen empuja carrileros en posesión.',
    videoLinks: [
      { label: 'Resumen Bundesliga (YouTube)', url: 'https://www.youtube.com/watch?v=Dv_-Vh_BYjY' },
    ],
    sheets: [{ order: '2.2', href: `${CH02}/mutacion-con-y-sin-balon` }],
    dataUrl: withBase('/data/cap2-formaciones/2-2-bundesliga-mutacion.json'),
  },
  {
    id: 'per-can-2024',
    chapterCode: '02',
    homeTeam: 'Perú',
    awayTeam: 'Canadá',
    homeEntity: 'peru',
    awayEntity: 'canada',
    score: '0–1',
    competition: 'Copa América 2024 · Grupo A',
    date: '2024-06-25',
    matchId: '3939978',
    provider: 'StatsBomb',
    whatToWatch:
      'Tactical Shift limpio de Canadá al descanso (45\'): pasa de 4-2-3-1 a 3-4-2-1 para emparejar el 3-5-2 de Perú y volcar las entradas al último tercio (ventana Pre 0–45\' vs. Post 45–90\').',
    videoLinks: [
      { label: 'Resumen Copa América (YouTube)', url: 'https://www.youtube.com/watch?v=D7uXj6TKmeo' },
    ],
    sheets: [{ order: '2.3', href: `${CH02}/emparejamientos-y-cambios` }],
    dataUrl: withBase('/data/cap2-formaciones/2-3-copa-america-shift.json'),
  },
  {
    id: 'kbfc-cfc-2022',
    chapterCode: '02',
    homeTeam: 'Kerala Blasters',
    awayTeam: 'Chennaiyin',
    homeEntity: 'kerala-blasters',
    awayEntity: 'chennaiyin',
    score: '3–0',
    competition: 'Indian Super League 2021/22 · J101',
    date: '2022-02-26',
    matchId: '3817858',
    provider: 'StatsBomb',
    whatToWatch:
      'Compacidad recortada y Convex Hull (0–45\', 0-0): Kerala presiona compacto (def x = 64.3, brecha de 5.3 yd); en Chennaiyin quitar al delantero descolgado reduce Δx de 40.5 a 27.3 yd.',
    videoLinks: [
      {
        label: 'Resumen oficial ISL',
        url: 'https://www.indiansuperleague.com/videos/highlights---kerala-blasters-fc-3-0-chennaiyin-fc---match-101-hero-isl-2021-22',
      },
    ],
    sheets: [{ order: '2.4', href: `${CH02}/lineas-compacidad-y-envolvente-convexa` }],
    dataUrl: withBase('/data/cap2-formaciones/2-4-isl-compacidad.json'),
  },
  {
    id: 'svn-den-2024',
    chapterCode: '02',
    homeTeam: 'Eslovenia',
    awayTeam: 'Dinamarca',
    homeEntity: 'slovenia',
    awayEntity: 'denmark',
    score: '1–1',
    competition: 'UEFA Euro 2024 · Grupo C',
    date: '2024-06-16',
    matchId: '3930162',
    provider: 'StatsBomb',
    whatToWatch:
      'Grafos de pases y ΔxT: Gnezda Čerin como nodo puente en el 4-4-2 esloveno (C_B = 0.367) frente a la triangulación densa danesa (500 pases, clustering 0.75) donde volumen no equivale a amenaza.',
    videoLinks: [
      { label: 'Resumen Euro 2024 (YouTube)', url: 'https://www.youtube.com/watch?v=P-y9DVTmmTc' },
    ],
    sheets: [{ order: '2.5', href: `${CH02}/redes-de-pases-y-grafos` }],
    dataUrl: withBase('/data/cap2-formaciones/2-5-euro-2024-svn-den.json'),
  },
  {
    id: 'lor-bdx-2015',
    chapterCode: '02',
    homeTeam: 'Lorient',
    awayTeam: 'Bordeaux',
    homeEntity: 'lorient',
    awayEntity: 'bordeaux',
    score: '3–2',
    competition: 'Ligue 1 2015/16 · J9',
    date: '2015-10-04',
    matchId: '3829498',
    provider: 'StatsBomb',
    whatToWatch:
      'Falacia del centroide (0–45\', 0-1): Yann Jouffre rota por ambas bandas en Lorient (σ_y = 28.1 yd), haciendo que su media caiga en el centro (avg_y = 43.4 vs. median_y = 53.5).',
    videoLinks: [
      { label: 'Resumen Ligue 1 (YouTube)', url: 'https://www.youtube.com/watch?v=8JuWCrUU-3o' },
    ],
    sheets: [{ order: '2.5', href: `${CH02}/redes-de-pases-y-grafos` }],
    dataUrl: withBase('/data/cap2-formaciones/2-5-ligue1-2015-lor-bdx.json'),
  },
  {
    id: 'metrica-sg2',
    chapterCode: '02',
    homeTeam: 'Home vs. Away (Tracking 25 Hz)',
    awayTeam: '',
    score: 'Periodo 1 · 07:06–07:22',
    competition: 'Metrica Sports · Open Sample',
    date: 't = 426.2–442.0 s',
    matchId: 'Sample_Game_2',
    provider: 'Metrica',
    whatToWatch:
      'Permuta real de dorsales #3 ↔ #5 en 80 fotogramas: el promedio por dorsal colapsa al centro (Δy = 0.0 yd) mientras la asignación dinámica EM húngara preserva la amplitud real (Δy = 48.2 yd).',
    videoLinks: [
      { label: 'Repositorio Metrica (GitHub)', url: 'https://github.com/metrica-sports/sample-data' },
    ],
    sheets: [{ order: '2.6', href: `${CH02}/deteccion-automatica-y-seguimiento` }],
    dataUrl: withBase('/data/cap2-formaciones/2-6-metrica-tracking-roles.json'),
  },
  {
    id: 'lev-rbl-2023',
    chapterCode: '04',
    homeTeam: 'Bayer Leverkusen',
    awayTeam: 'RB Leipzig',
    homeEntity: 'bayer-leverkusen',
    awayEntity: 'rb-leipzig',
    score: '3–2',
    competition: '1. Bundesliga 2023/24 · J1',
    date: '2023-08-19',
    matchId: '3895052',
    provider: 'StatsBomb',
    whatToWatch:
      'Inversión entre posesión bruta y peligro territorial: Leverkusen tiene solo 43.6% de posesión pero inclina el Field Tilt al 67.9% y lidera en ΔxT (+1.785 vs. +1.203) y conducciones progresivas (38 vs. 22).',
    videoLinks: [
      { label: 'Resumen Bundesliga (YouTube)', url: 'https://www.youtube.com/watch?v=FEeOAD2OB1U' },
    ],
    sheets: [{ order: '4.1', href: `${CH04}/salida-y-progresion` }],
    dataUrl: withBase('/data/cap4-momentos/4-1-progresion-xt.json'),
  },
  {
    id: 'ven-mex-2024',
    chapterCode: '04',
    homeTeam: 'Venezuela',
    awayTeam: 'México',
    homeEntity: 'venezuela',
    awayEntity: 'mexico',
    score: '1–0',
    competition: 'Copa América 2024 · Grupo B',
    date: '2024-06-27',
    matchId: '3939979',
    provider: 'StatsBomb',
    whatToWatch:
      'xG upset de manual: México produce 2.38 xG (1.60 npxG · 18 tiros) y falla un penal atajado por Rafael Romo ante Venezuela (1.14 xG · 0.36 npxG). Monte Carlo da 69.2% a México y solo 2.4% al 1–0 exacto.',
    videoLinks: [
      { label: 'Resumen Copa América (YouTube)', url: 'https://www.youtube.com/watch?v=cXpjdhToIL0' },
    ],
    sheets: [{ order: '4.2', href: `${CH04}/creacion-y-finalizacion` }],
    dataUrl: withBase('/data/cap4-momentos/4-2-finalizacion-xg-upset.json'),
  },
  {
    id: 'cmr-gui-2024',
    chapterCode: '04',
    homeTeam: 'Camerún',
    awayTeam: 'Guinea',
    homeEntity: 'cameroon',
    awayEntity: 'guinea',
    score: '1–1',
    competition: 'AFCON 2023 · Grupo C',
    date: '2024-01-15',
    matchId: '3920389',
    provider: 'StatsBomb',
    whatToWatch:
      'Choque de bloques y efecto PAdj: Camerún presiona alto (PPDA 6.39 · def x = 60.0 · 74.2% pos.) frente al bloque bajo guineano (PPDA 25.20 · def x = 41.2). Al ajustar por posesión rival, Darlin Yongwa (8 → 15.5 PAdj) y Frank Anguissa (6 → 11.6) superan a todos los defensores guineanos.',
    videoLinks: [
      { label: 'Resumen CAF TV (YouTube)', url: 'https://www.youtube.com/watch?v=xm_oVEmo25U' },
    ],
    sheets: [{ order: '4.3', href: `${CH04}/organizacion-defensiva-y-ppda` }],
    dataUrl: withBase('/data/cap4-momentos/4-3-defensa-ppda-padj.json'),
  },
  {
    id: 'om-asm-2015',
    chapterCode: '04',
    homeTeam: 'Olympique de Marseille',
    awayTeam: 'AS Monaco',
    homeEntity: 'marseille',
    awayEntity: 'as-monaco',
    score: '3–3',
    competition: 'Ligue 1 2015/16 · J15',
    date: '2015-11-29',
    matchId: '3900527',
    provider: 'StatsBomb',
    whatToWatch:
      'Sesgo de Game State en vivo (6 goles · 61 transiciones): Marseille sube su contrapresión a 10.4/10\' y adelanta 26.1 yd sus robos al ir abajo (empatando 3–3 en 10.1 s); Monaco castiga al contragolpe (Touré 38\' en 9.3 s) y acelera a 7.21 yd/s cuando va ganando.',
    videoLinks: [
      { label: 'Resumen Ligue 1 (YouTube)', url: 'https://www.youtube.com/watch?v=ZN9OqvbdE7c' },
    ],
    sheets: [{ order: '4.4', href: `${CH04}/transiciones-y-estado-del-marcador` }],
    dataUrl: withBase('/data/cap4-momentos/4-4-transiciones-game-state.json'),
  },
  {
    id: 'ofc-cfc-2022',
    chapterCode: '04',
    homeTeam: 'Odisha',
    awayTeam: 'Chennaiyin',
    homeEntity: 'odisha',
    awayEntity: 'chennaiyin',
    score: '2–2',
    competition: 'Indian Super League 2021/22 · J93',
    date: '2022-02-16',
    matchId: '3817880',
    provider: 'StatsBomb',
    whatToWatch:
      'Partido destacado junto al corpus completo de 115 partidos ISL: 43 envíos ABP en último tercio, gol directo de tiro libre de Nerijus Valskis al 1\' (0.435 xG) y contraste 0.60 vs. 0.16 xG ABP.',
    videoLinks: [
      { label: 'Resumen ISL (YouTube)', url: 'https://www.youtube.com/watch?v=Igomf-YUFs8' },
    ],
    sheets: [{ order: '4.5', href: `${CH04}/balon-parado-abp` }],
    dataUrl: withBase('/data/cap4-momentos/4-5-balon-parado-abp.json'),
  },
];

export const CHAPTER03_POOL_SUMMARY: CompetitionPoolEntry[] = [
  {
    competition: 'AFCON 2023',
    season: '2023/24',
    entities: ['south-africa', 'nigeria', 'ivory-coast'],
    players: 'Ronwen Williams (GK) · William Troost-Ekong (CB) · Franck Kessié (MF) · Ademola Lookman (W)',
    profilesCount: 4,
  },
  {
    competition: 'Copa América 2024',
    season: '2024',
    entities: ['colombia', 'canada', 'venezuela'],
    players: 'Camilo Vargas (GK) · Alistair Johnston (FB) · James Rodríguez (MF) · Salomón Rondón (ST)',
    profilesCount: 4,
  },
  {
    competition: 'UEFA Euro 2024',
    season: '2024',
    entities: ['denmark', 'spain'],
    players: 'Joachim Andersen (CB) · Nico Williams (LW) · Lamine Yamal (RW)',
    profilesCount: 3,
  },
  {
    competition: 'Mundial FIFA 2022',
    season: '2022',
    entities: ['morocco', 'france'],
    players: 'Achraf Hakimi (FB) · Sofyan Amrabat (MF) · Ousmane Dembélé (RW)',
    profilesCount: 3,
  },
  {
    competition: 'La Liga · FC Barcelona',
    season: '2015/16',
    entities: ['fc-barcelona', 'brazil', 'argentina', 'uruguay'],
    players: 'Dani Alves (FB) · Lionel Messi (RW) · Luis Suárez (ST)',
    profilesCount: 3,
  },
  {
    competition: '1. Bundesliga · Bayer Leverkusen',
    season: '2023/24',
    entities: ['bayer-leverkusen', 'ecuador', 'germany'],
    players: 'Piero Hincapié (CB) · Florian Wirtz (MF)',
    profilesCount: 2,
  },
  {
    competition: 'Indian Super League',
    season: '2021/22',
    entities: ['morocco'],
    players: 'Ahmed Jahouh (MF · Mumbai City)',
    profilesCount: 1,
  },
  {
    competition: 'Premier League · Liverpool',
    season: '2015/16',
    entities: ['brazil'],
    players: 'Roberto Firmino (ST)',
    profilesCount: 1,
  },
];
