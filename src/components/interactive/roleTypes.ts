import type { EntityId } from '../../data/entities';

export type PosGroup = 'GK' | 'CB' | 'FB' | 'MF' | 'W' | 'ST';

export const POS_ORDER: PosGroup[] = ['GK', 'CB', 'FB', 'MF', 'W', 'ST'];

export const POS_GROUP_TITLES: Record<PosGroup, string> = {
  GK: 'Arqueros (GK)',
  CB: 'Centrales (CB)',
  FB: 'Laterales (FB)',
  MF: 'Mediocampistas (MF)',
  W: 'Extremos (W)',
  ST: 'Delanteros (ST)',
};

export interface RoleZoneShares {
  defensive_third: number;
  middle_third: number;
  final_third: number;
  wide_lanes: number;
  half_spaces: number;
  central_corridor: number;
  zone_14: number;
  penalty_box: number;
}

export interface RoleSpatialPhase {
  event_count: number;
  events_p90: number;
  median_x: number;
  median_y: number;
  std_x: number;
  std_y: number;
  zone_shares: RoleZoneShares;
  kde_grid: number[][];
}

export interface RoleRadarAxis {
  key: string;
  label_es: string;
  raw_p90: number;
  unit: string;
  percentile: number;
  peer_median: number;
}

export interface RoleAnatomy {
  function_es: string;
  tactical_dilemma_es: string;
  spatial_signature_es: string;
  data_signature_es: string;
  trap_es: string;
  dressing_room_es: string;
}

export interface RoleEntry {
  role_id: string;
  pos_group: PosGroup;
  pos_label_es: string;
  role_short: string;
  role_name_es: string;
  player_id: number;
  player_name: string;
  statsbomb_name: string;
  team: string;
  team_statsbomb: string;
  region: string;
  confederation: string;
  gender: 'M' | 'F';
  entity: EntityId;
  competition: string;
  matches_count: number;
  match_ids: number[];
  minutes_played: number;
  peer_group_n: number;
  spatial_summary: {
    on_ball: RoleSpatialPhase;
    off_ball: RoleSpatialPhase;
  };
  radar: RoleRadarAxis[];
  metrics_p90: Record<string, number>;
  anatomy: RoleAnatomy;
}

export interface RolesDossierDataset {
  source: {
    provider: string;
    dataset_url: string;
    competition: string;
    season: string;
    match_id: string;
    pitch_standard: string;
  };
  grid: {
    cols: number;
    rows: number;
    cell_width_yd: number;
    cell_height_yd: number;
    kde_sigma: number;
  };
  peer_group_meta: {
    min_minutes: number;
    total_matches: number;
    competitions: string[];
    counts_by_position: Record<PosGroup, number>;
  };
  roles: RoleEntry[];
}

export interface ScatterPoint {
  player_id: number;
  name: string;
  team: string;
  competition: string;
  minutes: number;
  x: number;
  y: number;
  size: number;
  featured_role_id: string | null;
  role_short: string | null;
}

export interface ScatterPositionData {
  pos_label_es: string;
  peer_n: number;
  x_key: string;
  x_label: string;
  y_key: string;
  y_label: string;
  size_key: string;
  size_label: string;
  x_median: number;
  y_median: number;
  points: ScatterPoint[];
}

export interface ScatterDataset {
  source: RolesDossierDataset['source'];
  peer_group_meta: RolesDossierDataset['peer_group_meta'];
  positions: Record<'ST' | 'FB' | 'CB' | 'MF' | 'W', ScatterPositionData>;
}

/**
 * Escala térmica perceptual normalizada (estilo Inferno calibrado sobre #0D120F):
 * luminancia estrictamente creciente sin bandas arcoíris/jet para que las zonas de
 * mayor actividad del futbolista brillen más calientes (azul frío → carmesí → rojo →
 * naranja → dorado caliente en el pico 100%).
 */
const THERMAL_STOPS: Array<[number, number, number]> = [
  [27, 42, 74],    // #1B2A4A — Frío: actividad esporádica
  [122, 36, 68],   // #7A2444 — Templado: presencia moderada
  [200, 62, 43],   // #C83E2B — Cálido: zona frecuente
  [236, 139, 44],  // #EC8B2C — Caliente: alta ocupación
  [248, 218, 106], // #F8DA6A — Pico máximo (100%): epicentro de movimiento
];

export const THERMAL_GRADIENT_CSS =
  'linear-gradient(90deg, rgba(27,42,74,0.65) 0%, #7A2444 28%, #C83E2B 54%, #EC8B2C 78%, #F8DA6A 100%)';

export type KdeTone = 'thermal' | 'green' | 'sky' | 'red';

export function kdeCellColor(intensity: number, _tone: KdeTone = 'thermal'): string {
  const v = Math.max(0, Math.min(1, intensity));
  if (v < 0.04) return 'transparent';
  const scaled = Math.pow(v, 0.88) * (THERMAL_STOPS.length - 1);
  const idx = Math.min(THERMAL_STOPS.length - 2, Math.floor(scaled));
  const t = scaled - idx;
  const a = THERMAL_STOPS[idx];
  const b = THERMAL_STOPS[idx + 1];
  const r = Math.round(a[0] + (b[0] - a[0]) * t);
  const g = Math.round(a[1] + (b[1] - a[1]) * t);
  const bl = Math.round(a[2] + (b[2] - a[2]) * t);
  const alpha = Math.min(0.94, 0.28 + Math.pow(v, 0.72) * 0.66);
  return `rgba(${r}, ${g}, ${bl}, ${alpha.toFixed(2)})`;
}

export function formatRawMetric(val: number, unit: string): string {
  if (unit === '%') return `${val.toFixed(1)}%`;
  if (unit === 'yd') return `${val.toFixed(1)} yd`;
  if (unit === 'xG') return val.toFixed(3);
  if (Math.abs(val) < 1 && val !== 0 && Number(val.toFixed(2)) !== val) {
    return `${val.toFixed(3)} ${unit}`;
  }
  return `${val.toFixed(2)} ${unit}`;
}
