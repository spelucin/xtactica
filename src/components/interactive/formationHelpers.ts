export interface Cap2Node {
  player_id: number;
  name: string;
  jersey?: number | null;
  position: string;
  line: 'gk' | 'def' | 'mid' | 'att';
  avg_x: number;
  avg_y: number;
  median_x: number;
  median_y: number;
  std_x: number;
  std_y: number;
  centroid_alert: boolean;
  passes_completed: number;
  progressive_passes: number;
  xt_added: number;
  def_actions: number;
  def_avg_x: number | null;
  def_avg_y: number | null;
  low_sample_def: boolean;
  delta_x_phase: number | null;
  delta_y_phase: number | null;
  degree: number;
  weighted_degree: number;
  betweenness: number;
  closeness: number;
  clustering: number;
  is_forward_outlier: boolean;
}

export interface Cap2Edge {
  from: number;
  to: number;
  count: number;
  progressive_count: number;
  xt_gain: number;
}

export interface Cap2Hull {
  area_yd2: number;
  polygon: Array<{ x: number; y: number }>;
}

export interface FinalThirdByLane {
  left_wide: number;
  left_hs: number;
  center: number;
  right_hs: number;
  right_wide: number;
}

export interface Cap2TeamNetwork {
  formation_sheet: string;
  window_minutes: string;
  score_in_window: string;
  open_play_passes: number;
  defensive_actions_count: number;
  central_lane_pct: number;
  wide_lane_pct: number;
  avg_possession_height_x: number;
  avg_defensive_height_x: number;
  defensive_line_x: number;
  midfield_line_x: number;
  attack_line_x: number;
  gap_def_mid: number;
  gap_mid_att: number;
  vertical_compactness_x: number;
  vertical_compactness_trimmed_x: number;
  horizontal_spread_y: number;
  vertical_compactness_def_x: number;
  horizontal_spread_def_y: number;
  fullback_asymmetry_x: number | null;
  centroid_offset_y: number;
  final_third_by_lane: FinalThirdByLane;
  convex_hull_possession: Cap2Hull;
  convex_hull_defense: Cap2Hull;
  nodes: Cap2Node[];
  edges: Cap2Edge[];
}

export interface Cap2Source {
  provider: string;
  dataset_url: string;
  competition: string;
  season?: string;
  match_id: number | string;
  match_ids?: number[];
  match_date?: string;
  home_team?: string;
  away_team?: string;
  final_score?: string;
  pitch_standard: string;
}

export const TEAM_ES: Record<string, string> = {
  Argentina: 'Argentina',
  France: 'Francia',
  Peru: 'Perú',
  Canada: 'Canadá',
  Slovenia: 'Eslovenia',
  Denmark: 'Dinamarca',
  Napoli: 'Napoli',
  Frosinone: 'Frosinone',
  'Borussia Dortmund': 'Borussia Dortmund',
  'Bayer Leverkusen': 'Bayer Leverkusen',
  'Kerala Blasters': 'Kerala Blasters',
  Chennaiyin: 'Chennaiyin',
  Lorient: 'Lorient',
  Bordeaux: 'Bordeaux',
};

export const POSITION_ES: Record<string, string> = {
  Goalkeeper: 'Arquero',
  'Right Back': 'Lateral derecho',
  'Left Back': 'Lateral izquierdo',
  'Right Wing Back': 'Carrilero derecho',
  'Left Wing Back': 'Carrilero izquierdo',
  'Center Back': 'Central líbero',
  'Right Center Back': 'Central derecho',
  'Left Center Back': 'Central izquierdo',
  'Center Defensive Midfield': 'Pivote central',
  'Right Defensive Midfield': 'Doble pivote der.',
  'Left Defensive Midfield': 'Doble pivote izq.',
  'Center Midfield': 'Mediocentro',
  'Right Center Midfield': 'Interior derecho',
  'Left Center Midfield': 'Interior izquierdo',
  'Center Attacking Midfield': 'Mediapunta',
  'Right Attacking Midfield': 'Mediapunta der.',
  'Left Attacking Midfield': 'Mediapunta izq.',
  'Right Wing': 'Extremo derecho',
  'Left Wing': 'Extremo izquierdo',
  'Right Midfield': 'Volante derecho',
  'Left Midfield': 'Volante izquierdo',
  'Center Forward': 'Centrodelantero',
  'Right Center Forward': 'Delantero derecho',
  'Left Center Forward': 'Delantero izquierdo',
};

export const LINE_ES: Record<'gk' | 'def' | 'mid' | 'att', string> = {
  gk: 'Portería',
  def: 'Línea defensiva',
  mid: 'Mediocampo',
  att: 'Delantera',
};

const PLAYER_SHORT_OVERRIDES: Record<string, string> = {
  'José Manuel Reina Páez': 'Reina',
  'Raúl Albiol i Tortajada': 'Albiol',
  'David López Silva': 'D. López',
  'José María Callejón Bueno': 'Callejón',
  'Gonzalo Gerardo Higuaín': 'Higuaín',
  'Lorenzo Insigne': 'Insigne',
  'Marek Hamšík': 'Hamšík',
  'Jamie Jermaine Bynoe-Gittens': 'Bynoe-Gittens',
  'Alejandro Grimaldo García': 'Grimaldo',
  'Piero Martín Hincapié Reyna': 'Hincapié',
  'Exequiel Alejandro Palacios': 'Palacios',
  'Victor Okoh Boniface': 'Boniface',
  'Stephen Antunes Eustáquio': 'Eustáquio',
  'Alphonso Davies': 'A. Davies',
  'Jonathan David': 'J. David',
  'Alistair Johnston': 'Johnston',
  'Moise Bombito': 'Bombito',
  'Derek Cornelius': 'Cornelius',
  'Maxime Crépeau': 'Crépeau',
  'Ismaël Koné': 'Koné',
  'Richie Laryea': 'Laryea',
  'Liam Millar': 'Millar',
  'Cyle Larin': 'Larin',
  'Jacob Shaffelburg': 'Shaffelburg',
  'Tajon Buchanan': 'Buchanan',
  'Pedro David Gallese Quiroz': 'Gallese',
  'Miguel Ángel Araujo Blanco': 'Araujo',
  'Carlos Augusto Zambrano Ochandarte': 'Zambrano',
  'Alexander Martín Callens Asín': 'Callens',
  'Andy Jorman Polo Andrade': 'Polo',
  'Marcos Johan López Lanfranco': 'M. López',
  'Wilder José Cartagena Mendoza': 'Cartagena',
  'Piero Aldair Quispe Córdova': 'Quispe',
  'Sergio Fernando Peña Flores': 'S. Peña',
  'Gianluca Lapadula Vargas': 'Lapadula',
  'Édison Michael Flores Peralta': 'E. Flores',
  'Álvaro Vázquez García': 'Á. Vázquez',
  'Jorge Rolando Pereyra Díaz': 'Pereyra Díaz',
  'Adrián Nicolás Luna Retamar': 'A. Luna',
  'Marko Lešković': 'Lešković',
  'Łukasz Gikiewicz': 'Gikiewicz',
  'Vladimir Koman Jr.': 'Koman',
  'Adam Gnezda Čerin': 'Gnezda Čerin',
  'Timi Elšnik': 'Elšnik',
  'Andraž Šporar': 'Šporar',
  'Benjamin Šeško': 'Šeško',
  'Žan Karničnik': 'Karničnik',
  'Petar Stojanović': 'Stojanović',
  'Jan Mlakar': 'Mlakar',
  'Erik Janža': 'Janža',
  'Vanja Drkušić': 'Drkušić',
  'Jaka Bijol': 'Bijol',
  'Jan Oblak': 'Oblak',
  'Christian Dannemann Eriksen': 'Eriksen',
  'Pierre-Emile Højbjerg': 'Højbjerg',
  'Rasmus Winther Højlund': 'Højlund',
  'Jonas Older Wind': 'Wind',
  'Victor Bernth Kristansen': 'Kristiansen',
  'Alexander Hartmann Bah': 'Bah',
  'Morten Hjulmand': 'Hjulmand',
  'Andreas Christensen': 'Christensen',
  'Joachim Andersen': 'Andersen',
  'Jannik Vestergaard': 'Vestergaard',
  'Kasper Schmeichel': 'Schmeichel',
  'Yann Jouffre': 'Jouffre',
  'Vincent Le Goff': 'Le Goff',
  'François Bellugou': 'Bellugou',
  'Didier Ndong Ibrahim': 'Ndong',
  'Maxime Barthelmé': 'Barthelmé',
  'Abdul Majeed Waris': 'Waris',
  'Benjamin Moukandjo Bilé': 'Moukandjo',
  'Lamine Gassama': 'Gassama',
  'Lamine Koné': 'L. Koné',
  'Zargo Touré': 'Z. Touré',
  'Benjamin Lecomte': 'Lecomte',
  'Diego Alejandro Rolan Silva': 'Rolan',
  'Pablo Nascimento Castro': 'Pablo',
  'Henri Saivet': 'Saivet',
  'Maxime Poundjé': 'Poundjé',
  'Jaroslav Plašil': 'Plašil',
  'Nicolas Pallois': 'Pallois',
  'Wahbi Khazri': 'Khazri',
  'Milan Gajić': 'Gajić',
  'Cédric Carrasso': 'Carrasso',
};

export function shortPlayer(name: string): string {
  if (PLAYER_SHORT_OVERRIDES[name]) return PLAYER_SHORT_OVERRIDES[name];
  const parts = name.trim().split(/\s+/);
  if (parts.length <= 1) return name;
  // Avoid returning "Jr." or single short particle as the only name
  const last = parts[parts.length - 1];
  if (last.length <= 3 && parts.length >= 2) {
    return `${parts[parts.length - 2]} ${last}`;
  }
  return last;
}

export function teamLabelEs(name: string): string {
  return TEAM_ES[name] ?? name;
}

export function positionLabelEs(pos: string): string {
  return POSITION_ES[pos] ?? pos;
}

export function classifyLane(y: number): string {
  if (y < 18) return 'Banda izquierda';
  if (y < 30) return 'Half-space izquierdo';
  if (y <= 50) return 'Carril central';
  if (y <= 62) return 'Half-space derecho';
  return 'Banda derecha';
}

export function formatAttribution(source: Cap2Source): string {
  return [
    `${source.competition}${source.season ? ` ${source.season}` : ''}`,
    source.match_date,
    typeof source.match_id === 'number' ? `match_id ${source.match_id}` : source.match_id,
  ]
    .filter(Boolean)
    .join(' · ');
}

export function totalFinalThird(ft: FinalThirdByLane): number {
  return ft.left_wide + ft.left_hs + ft.center + ft.right_hs + ft.right_wide;
}
