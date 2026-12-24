import type { EntityId } from './entities';

import { withBase } from '../lib/paths';

export interface DatasetSheetRef {
  order: string;
  href: string;
}

export interface LocalDatasetEntry {
  id: string;
  name: string;
  /** Ruta pública navegable bajo `public/data/...` (accesible como `/data/...`). */
  publicUrl: string;
  contextLabel: string;
  entities?: EntityId[];
  providerLabel: string;
  providerUrl: string;
  standard: string;
  sizeLabel?: string;
  coverage: string;
  sheets: DatasetSheetRef[];
}

const CH01 = withBase('/cuaderno/geometria-de-campo-y-zonas');
const CH02 = withBase('/cuaderno/formaciones');
const CH03 = withBase('/cuaderno/roles');
const CH04 = withBase('/cuaderno/momentos-del-juego');

/**
 * Registro centralizado y escalable de datasets locales publicados bajo `public/data/`.
 * Para añadir nuevos partidos, temporadas o matrices en futuros capítulos, guarda el JSON
 * en `public/data/<carpeta>/<archivo>.json` y agrega una entrada aquí.
 */
export const LOCAL_DATASETS: LocalDatasetEntry[] = [
  {
    id: 'arg-fra-2022-shots',
    name: 'Remates (shots.json)',
    publicUrl: withBase('/data/arg-fra-2022/shots.json'),
    contextLabel: 'Final Mundial 2022 · match_id 3869685',
    entities: ['argentina', 'france'],
    providerLabel: 'StatsBomb Open Data',
    providerUrl: 'https://github.com/statsbomb/open-data',
    standard: '120×80',
    sizeLabel: '11.4 KB',
    coverage: '30 remates en tiempo regular y prórroga (27 sin penal: 19 ARG, 8 FRA)',
    sheets: [
      { order: '1.1', href: `${CH01}/coordenadas-y-proveedores` },
      { order: '1.2', href: `${CH01}/tercios-cuatro-zonas-y-inclinacion-de-campo` },
      { order: '1.4', href: `${CH01}/18-zonas-y-zona-14` },
      { order: '1.5', href: `${CH01}/microzonas-del-area` },
      { order: '1.6', href: `${CH01}/maup-y-amenaza-esperada` },
    ],
  },
  {
    id: 'arg-fra-2022-pass-network',
    name: 'Red de pases (pass_network.json)',
    publicUrl: withBase('/data/arg-fra-2022/pass_network.json'),
    contextLabel: 'Final Mundial 2022 · match_id 3869685',
    entities: ['argentina', 'france'],
    providerLabel: 'StatsBomb Open Data',
    providerUrl: 'https://github.com/statsbomb/open-data',
    standard: '120×80',
    sizeLabel: '10.4 KB',
    coverage: "11 nodos por equipo hasta el 1.er cambio (0–63' ARG · 34 aristas; 0–40' FRA · 17 aristas)",
    sheets: [
      { order: '1.3', href: `${CH01}/carriles-espacios-intermedios-y-20-zonas` },
      { order: '1.4', href: `${CH01}/18-zonas-y-zona-14` },
      { order: '1.7', href: `${CH01}/espacio-defensivo-bloque-y-seguimiento` },
    ],
  },
  {
    id: 'arg-fra-2022-defensive',
    name: 'Acciones defensivas (defensive_actions.json)',
    publicUrl: withBase('/data/arg-fra-2022/defensive_actions.json'),
    contextLabel: 'Final Mundial 2022 · match_id 3869685',
    entities: ['argentina', 'france'],
    providerLabel: 'StatsBomb Open Data',
    providerUrl: 'https://github.com/statsbomb/open-data',
    standard: '120×80',
    sizeLabel: '104.4 KB',
    coverage: '494 acciones defensivas (235 ARG · PPDA 2.72 · x = 52.0; 259 FRA · PPDA 2.67 · x = 55.3)',
    sheets: [{ order: '1.7', href: `${CH01}/espacio-defensivo-bloque-y-seguimiento` }],
  },
  {
    id: 'open-xt-12x8-v1',
    name: 'Matriz xT (open_xt_12x8_v1.json)',
    publicUrl: withBase('/data/xt/open_xt_12x8_v1.json'),
    contextLabel: 'Modelo público Expected Threat',
    providerLabel: 'Karun Singh (2018)',
    providerUrl: 'https://karun.in/blog/expected-threat.html',
    standard: '12×8 en 120×80',
    sizeLabel: '1.4 KB',
    coverage: '96 celdas de 10×10 yd (rango 0.0064 a 0.2575 xT)',
    sheets: [{ order: '1.6', href: `${CH01}/maup-y-amenaza-esperada` }],
  },
  {
    id: 'cap2-serie-a-taxonomia',
    name: 'Taxonomía Serie A + contraste 4-3-3 (2-1-serie-a-taxonomia.json)',
    publicUrl: withBase('/data/cap2-formaciones/2-1-serie-a-taxonomia.json'),
    contextLabel: 'Serie A 2015/16 (380 partidos) · match_id 3879669 y 3879763',
    entities: ['napoli', 'frosinone'],
    providerLabel: 'StatsBomb Open Data',
    providerUrl: 'https://github.com/statsbomb/open-data',
    standard: '120×80',
    sizeLabel: '38.6 KB',
    coverage: "760 alineaciones (13 códigos: 70.4% Back 4, 29.6% Back 3/5) + contraste 4-3-3 Napoli (def x=67.2) vs. Frosinone (def x=41.9)",
    sheets: [{ order: '2.1', href: `${CH02}/taxonomia-y-familias` }],
  },
  {
    id: 'cap2-bundesliga-mutacion',
    name: 'Mutación con/sin balón (2-2-bundesliga-mutacion.json)',
    publicUrl: withBase('/data/cap2-formaciones/2-2-bundesliga-mutacion.json'),
    contextLabel: '1. Bundesliga 2023/24 · 2023-12-03 · match_id 3895158',
    entities: ['bayer-leverkusen', 'borussia-dortmund'],
    providerLabel: 'StatsBomb Open Data',
    providerUrl: 'https://github.com/statsbomb/open-data',
    standard: '120×80',
    sizeLabel: '30.7 KB',
    coverage: "Ventana limpia 0–63' (0-1): Dortmund 4-2-3-1 (pos x=48.9 vs def x=33.6; Bynoe-Gittens +35.7 yd) vs. Leverkusen 3-4-2-1",
    sheets: [{ order: '2.2', href: `${CH02}/mutacion-con-y-sin-balon` }],
  },
  {
    id: 'cap2-copa-america-shift',
    name: 'Emparejamiento y Tactical Shift (2-3-copa-america-shift.json)',
    publicUrl: withBase('/data/cap2-formaciones/2-3-copa-america-shift.json'),
    contextLabel: 'Copa América 2024 · 2024-06-25 · match_id 3939978',
    entities: ['peru', 'canada'],
    providerLabel: 'StatsBomb Open Data',
    providerUrl: 'https://github.com/statsbomb/open-data',
    standard: '120×80',
    sizeLabel: '60.0 KB',
    coverage: "Shift exacto de Canadá en min 45' (4-2-3-1 → 3-4-2-1) vs. Perú 3-5-2: Pre 0–45' (0-0) vs. Post 45–90' (0-1), vectores y tercio final",
    sheets: [{ order: '2.3', href: `${CH02}/emparejamientos-y-cambios` }],
  },
  {
    id: 'cap2-isl-compacidad',
    name: 'Compacidad y Convex Hull (2-4-isl-compacidad.json)',
    publicUrl: withBase('/data/cap2-formaciones/2-4-isl-compacidad.json'),
    contextLabel: 'Indian Super League 2021/22 · 2022-02-26 · match_id 3817858',
    entities: ['kerala-blasters', 'chennaiyin'],
    providerLabel: 'StatsBomb Open Data',
    providerUrl: 'https://github.com/statsbomb/open-data',
    standard: '120×80',
    sizeLabel: '29.4 KB',
    coverage: "Ventana común 0–45' (0-0): Kerala Blasters (def x=64.3, gap 5.3 yd) vs. Chennaiyin (def x=45.6; Δx 40.5 → 27.3 yd recortada)",
    sheets: [{ order: '2.4', href: `${CH02}/lineas-compacidad-y-envolvente-convexa` }],
  },
  {
    id: 'cap2-euro-2024-svn-den',
    name: 'Grafo y aristas ΔxT (2-5-euro-2024-svn-den.json)',
    publicUrl: withBase('/data/cap2-formaciones/2-5-euro-2024-svn-den.json'),
    contextLabel: 'UEFA Euro 2024 · 2024-06-16 · match_id 3930162',
    entities: ['slovenia', 'denmark'],
    providerLabel: 'StatsBomb Open Data',
    providerUrl: 'https://github.com/statsbomb/open-data',
    standard: '120×80',
    sizeLabel: '33.1 KB',
    coverage: "Eslovenia 4-4-2 (0–66', Gnezda Čerin C_B=0.367) vs. Dinamarca 3-4-1-2 (0–77', 500 pases, clustering 0.75, aristas volumen vs ΔxT)",
    sheets: [{ order: '2.5', href: `${CH02}/redes-de-pases-y-grafos` }],
  },
  {
    id: 'cap2-ligue1-2015-lor-bdx',
    name: 'Elipses σ y falacia del centroide (2-5-ligue1-2015-lor-bdx.json)',
    publicUrl: withBase('/data/cap2-formaciones/2-5-ligue1-2015-lor-bdx.json'),
    contextLabel: 'Ligue 1 2015/16 · 2015-10-04 · match_id 3829498',
    entities: ['lorient', 'bordeaux'],
    providerLabel: 'StatsBomb Open Data',
    providerUrl: 'https://github.com/statsbomb/open-data',
    standard: '120×80',
    sizeLabel: '27.1 KB',
    coverage: "Lorient 4-4-2 (0–45', 0-1): Yann Jouffre σ_y=28.1 yd (avg_y=43.4 vs. median_y=53.5) + Bordeaux 4-2-3-1 (0–26')",
    sheets: [{ order: '2.5', href: `${CH02}/redes-de-pases-y-grafos` }],
  },
  {
    id: 'cap2-metrica-tracking-roles',
    name: 'Tracking 25 Hz y algoritmo húngaro (2-6-metrica-tracking-roles.json)',
    publicUrl: withBase('/data/cap2-formaciones/2-6-metrica-tracking-roles.json'),
    contextLabel: 'Metrica Sample_Game_2 · Periodo 1 (t = 426.2–442.0 s)',
    providerLabel: 'Metrica Sports Open Data',
    providerUrl: 'https://github.com/metrica-sports/sample-data',
    standard: '25 Hz → 5 Hz en 120×80',
    sizeLabel: '139.1 KB',
    coverage: '80 fotogramas reales con permuta #3 ↔ #5: promedio fijo colapsa (Δy=0.0 yd) vs. EM húngaro (Δy=48.2 yd)',
    sheets: [{ order: '2.6', href: `${CH02}/deteccion-automatica-y-seguimiento` }],
  },
  {
    id: 'cap3-roles-dossier',
    name: 'Dosier de 21 roles KDE + radares (roles_dossier.json)',
    publicUrl: withBase('/data/cap3-roles/roles_dossier.json'),
    contextLabel: 'Pool multicomp. (8 competiciones · 424 partidos reales)',
    entities: ['morocco', 'spain', 'france', 'argentina'],
    providerLabel: 'StatsBomb Open Data',
    providerUrl: 'https://github.com/statsbomb/open-data',
    standard: 'KDE 30×20 en 120×80',
    sizeLabel: '221.9 KB',
    coverage: '21 perfiles reales (incluye 2 extremos izq. y 3 der.) con KDE on/off-ball y percentiles contra 987 pares ≥ 270\' (GK 109, CB 236, FB 179, MF 243, W 128, ST 92)',
    sheets: [
      { order: '3.1', href: `${CH03}/posiciones-frente-a-roles` },
      { order: '3.2', href: `${CH03}/anatomia-de-un-rol` },
      { order: '3.3', href: `${CH03}/dosier-global-de-roles` },
    ],
  },
  {
    id: 'cap3-role-scatter-pool',
    name: 'Nube real de grupos de pares (role_scatter_pool.json)',
    publicUrl: withBase('/data/cap3-roles/role_scatter_pool.json'),
    contextLabel: '424 partidos reales · pares ≥ 270 min por posición',
    entities: ['canada', 'ecuador', 'spain', 'france'],
    providerLabel: 'StatsBomb Open Data',
    providerUrl: 'https://github.com/statsbomb/open-data',
    standard: 'p90 en 120×80',
    sizeLabel: '165.8 KB',
    coverage: 'Nube completa de jugadores reales en ST (n=92), FB (n=179), CB (n=236), MF (n=243) y W (n=128) con medianas y perfiles destacados',
    sheets: [{ order: '3.4', href: `${CH03}/grupos-de-pares-y-trampas` }],
  },
  {
    id: 'cap4-progresion-xt',
    name: 'Progresión, Field Tilt y ΔxT (4-1-progresion-xt.json)',
    publicUrl: withBase('/data/cap4-momentos/4-1-progresion-xt.json'),
    contextLabel: '1. Bundesliga 2023/24 · 2023-08-19 · match_id 3895052',
    entities: ['bayer-leverkusen', 'rb-leipzig'],
    providerLabel: 'StatsBomb Open Data',
    providerUrl: 'https://github.com/statsbomb/open-data',
    standard: '120×80 + grilla 12×8',
    sizeLabel: '59 KB',
    coverage: 'Leverkusen (43.6% pos., 67.9% Field Tilt, +1.785 ΔxT, 55p+38c prog.) vs. RB Leipzig (56.4% pos., 32.1% FT, +1.203 ΔxT)',
    sheets: [{ order: '4.1', href: `${CH04}/salida-y-progresion` }],
  },
  {
    id: 'cap4-finalizacion-xg-upset',
    name: 'Remates y simulación Monte Carlo (4-2-finalizacion-xg-upset.json)',
    publicUrl: withBase('/data/cap4-momentos/4-2-finalizacion-xg-upset.json'),
    contextLabel: 'Copa América 2024 · 2024-06-27 · match_id 3939979',
    entities: ['venezuela', 'mexico'],
    providerLabel: 'StatsBomb Open Data',
    providerUrl: 'https://github.com/statsbomb/open-data',
    standard: '120×80',
    sizeLabel: '17 KB',
    coverage: '28 remates reales: Venezuela 1–0 (1.14 xG · 0.36 npxG) vs. México (2.38 xG · 1.60 npxG); Monte Carlo 10,000 simulaciones (9.6% / 21.2% / 69.2%)',
    sheets: [{ order: '4.2', href: `${CH04}/creacion-y-finalizacion` }],
  },
  {
    id: 'cap4-defensa-ppda-padj',
    name: 'Defensa, PPDA y ajuste PAdj (4-3-defensa-ppda-padj.json)',
    publicUrl: withBase('/data/cap4-momentos/4-3-defensa-ppda-padj.json'),
    contextLabel: 'AFCON 2023 · 2024-01-15 · match_id 3920389',
    entities: ['cameroon', 'guinea'],
    providerLabel: 'StatsBomb Open Data',
    providerUrl: 'https://github.com/statsbomb/open-data',
    standard: '120×80 (PPDA x ≥ 48)',
    sizeLabel: '103 KB',
    coverage: 'Camerún (74.2% pos., PPDA 6.39, def x=60.0, 40→77.5 PAdj) vs. Guinea (25.8% pos., PPDA 25.20, def x=41.2, 66→44.5 PAdj) + 6 tramos de 15\'',
    sheets: [{ order: '4.3', href: `${CH04}/organizacion-defensiva-y-ppda` }],
  },
  {
    id: 'cap4-transiciones-game-state',
    name: 'Transiciones y Game State (4-4-transiciones-game-state.json)',
    publicUrl: withBase('/data/cap4-momentos/4-4-transiciones-game-state.json'),
    contextLabel: 'Ligue 1 2015/16 · 2015-11-29 · match_id 3900527',
    entities: ['marseille', 'as-monaco'],
    providerLabel: 'StatsBomb Open Data',
    providerUrl: 'https://github.com/statsbomb/open-data',
    standard: '120×80',
    sizeLabel: '42 KB',
    coverage: '6 goles y 61 transiciones vivas segmentadas en empate, ventaja y desventaja (Marseille 10.4 contrapr./10\' en desventaja vs. Monaco 7.21 yd/s en ventaja)',
    sheets: [{ order: '4.4', href: `${CH04}/transiciones-y-estado-del-marcador` }],
  },
  {
    id: 'cap4-balon-parado-abp',
    name: 'Corpus ABP ISL + partido destacado (4-5-balon-parado-abp.json)',
    publicUrl: withBase('/data/cap4-momentos/4-5-balon-parado-abp.json'),
    contextLabel: 'Indian Super League 2021/22 (115 PJ) + Odisha 2–2 Chennaiyin (3817880)',
    entities: ['odisha', 'chennaiyin'],
    providerLabel: 'StatsBomb Open Data',
    providerUrl: 'https://github.com/statsbomb/open-data',
    standard: '120×80 (x ≥ 80)',
    sizeLabel: '26 KB',
    coverage: '1,117 córners, 965 TL ofensivos, 2,538 saques ofensivos (32.7% goles sin penal vía ABP directo vs. 57.1% play_pattern bruto) + 43 secuencias del 2–2',
    sheets: [{ order: '4.5', href: `${CH04}/balon-parado-abp` }],
  },
];
