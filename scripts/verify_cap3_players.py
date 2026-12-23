#!/usr/bin/env python3
"""
xTactica — Paso 1 Capítulo 3: Validación programática de los 18 perfiles reales en StatsBomb Open Data.

Descarga con caché local en `.cache/statsbomb/` los partidos de las competiciones objetivo,
calcula minutos reales en la posición nominal válida, filtra estrictamente juego abierto
(excluyendo period == 5 y balón parado) y valida cada uno de los 18 perfiles (con fallback
automático al backup si un jugador primario tiene < 240 minutos válidos).

Uso:
    python3 scripts/verify_cap3_players.py
"""

from collections import Counter
from concurrent.futures import ThreadPoolExecutor, as_completed
import json
import math
from pathlib import Path
import statistics
import sys
import urllib.request

SB_BASE = "https://raw.githubusercontent.com/statsbomb/open-data/master/data"
USER_AGENT = "xTacticaCap3Verifier/1.0 (https://github.com/xtactica; static-notebook-build)"

ROOT = Path(__file__).resolve().parent.parent
CACHE_DIR = ROOT / ".cache" / "statsbomb"
CACHE_DIR.mkdir(parents=True, exist_ok=True)
(CACHE_DIR / "matches").mkdir(exist_ok=True)
(CACHE_DIR / "events").mkdir(exist_ok=True)

SET_PIECE_PASS_TYPES = {"Corner", "Free Kick", "Throw-in", "Goal Kick", "Kick Off"}
SET_PIECE_PATTERNS = {
    "From Corner",
    "From Free Kick",
    "From Throw In",
    "From Goal Kick",
    "From Kick Off",
}
ON_BALL_TYPES = {"Pass", "Ball Receipt*", "Carry", "Dribble", "Shot"}
OFF_BALL_TYPES = {
    "Pressure",
    "Duel",
    "Interception",
    "Block",
    "Ball Recovery",
    "Clearance",
    "Goal Keeper",
}

POS_GROUPS = {
    "GK": {"Goalkeeper"},
    "CB": {"Center Back", "Left Center Back", "Right Center Back"},
    "FB": {"Left Back", "Right Back", "Left Wing Back", "Right Wing Back"},
    "MF": {
        "Center Defensive Midfield",
        "Left Defensive Midfield",
        "Right Defensive Midfield",
        "Center Midfield",
        "Left Center Midfield",
        "Right Center Midfield",
        "Center Attacking Midfield",
        "Left Attacking Midfield",
        "Right Attacking Midfield",
        "Left Midfield",
        "Right Midfield",
    },
    "W": {
        "Left Wing",
        "Right Wing",
        "Left Midfield",
        "Right Midfield",
        "Left Attacking Midfield",
        "Right Attacking Midfield",
    },
    "ST": {
        "Center Forward",
        "Left Center Forward",
        "Right Center Forward",
        "Secondary Striker",
    },
}

# Catálogo curado de los 18 perfiles (primario + backup automático si < 240 min)
ROLE_SPECS = [
    {
        "role_id": "gk-sweeper",
        "pos_group": "GK",
        "role_name_es": "Arquero Líbero (Sweeper-Keeper)",
        "primary": {
            "query": "Ronwen Williams",
            "team_query": "South Africa",
            "comp": "African Cup of Nations",
            "season": "2023",
            "region": "CAF (Sudáfrica)",
            "gender": "M",
            "valid_positions": POS_GROUPS["GK"],
        },
        "backup": {
            "query": "Yassine Bounou",
            "team_query": "Morocco",
            "comp": "FIFA World Cup",
            "season": "2022",
            "region": "CAF (Marruecos)",
            "gender": "M",
            "valid_positions": POS_GROUPS["GK"],
        },
    },
    {
        "role_id": "gk-shot-stopper",
        "pos_group": "GK",
        "role_name_es": "Atajador de Línea (Shot-Stopper)",
        "primary": {
            "query": "Camilo Andrés Vargas",
            "team_query": "Colombia",
            "comp": "Copa America",
            "season": "2024",
            "region": "CONMEBOL (Colombia)",
            "gender": "M",
            "valid_positions": POS_GROUPS["GK"],
        },
        "backup": {
            "query": "Rafael Enrique Romo",
            "team_query": "Venezuela",
            "comp": "Copa America",
            "season": "2024",
            "region": "CONMEBOL (Venezuela)",
            "gender": "M",
            "valid_positions": POS_GROUPS["GK"],
        },
    },
    {
        "role_id": "cb-ball-playing",
        "pos_group": "CB",
        "role_name_es": "Central Líbero / Organizador (Ball-Playing CB)",
        "primary": {
            "query": "Joachim Andersen",
            "team_query": "Denmark",
            "comp": "UEFA Euro",
            "season": "2024",
            "region": "UEFA (Dinamarca)",
            "gender": "M",
            "valid_positions": POS_GROUPS["CB"],
        },
        "backup": {
            "query": "Moise Bombito",
            "team_query": "Canada",
            "comp": "Copa America",
            "season": "2024",
            "region": "CONCACAF (Canadá)",
            "gender": "M",
            "valid_positions": POS_GROUPS["CB"],
        },
    },
    {
        "role_id": "cb-wide-carrying",
        "pos_group": "CB",
        "role_name_es": "Central Exterior Conducidor (Wide / Carrying CB)",
        "primary": {
            "query": "Hincapié",
            "team_query": "Bayer Leverkusen",
            "comp": "1. Bundesliga",
            "season": "2023/2024",
            "region": "CONMEBOL (Ecuador)",
            "gender": "M",
            "valid_positions": {"Left Center Back", "Center Back", "Right Center Back"},
        },
        "backup": {
            "query": "Tapsoba",
            "team_query": "Bayer Leverkusen",
            "comp": "1. Bundesliga",
            "season": "2023/2024",
            "region": "CAF (Burkina Faso)",
            "gender": "M",
            "valid_positions": POS_GROUPS["CB"],
        },
    },
    {
        "role_id": "cb-stopper",
        "pos_group": "CB",
        "role_name_es": "Central Marcador (Stopper CB)",
        "primary": {
            "query": "Troost-Ekong",
            "team_query": "Nigeria",
            "comp": "African Cup of Nations",
            "season": "2023",
            "region": "CAF (Nigeria)",
            "gender": "M",
            "valid_positions": POS_GROUPS["CB"],
        },
        "backup": {
            "query": "Saïss",
            "team_query": "Morocco",
            "comp": "FIFA World Cup",
            "season": "2022",
            "region": "CAF (Marruecos)",
            "gender": "M",
            "valid_positions": POS_GROUPS["CB"],
        },
    },
    {
        "role_id": "fb-overlapping",
        "pos_group": "FB",
        "role_name_es": "Carrilero Profundo (Overlapping WB)",
        "primary": {
            "query": "Achraf Hakimi",
            "team_query": "Morocco",
            "comp": "FIFA World Cup",
            "season": "2022",
            "region": "CAF (Marruecos)",
            "gender": "M",
            "valid_positions": {"Right Back", "Right Wing Back"},
        },
        "backup": {
            "query": "Alphonso Davies",
            "team_query": "Canada",
            "comp": "Copa America",
            "season": "2024",
            "region": "CONCACAF (Canadá)",
            "gender": "M",
            "valid_positions": POS_GROUPS["FB"],
        },
    },
    {
        "role_id": "fb-inverted",
        "pos_group": "FB",
        "role_name_es": "Lateral Invertido (Inverted FB)",
        "primary": {
            "query": "Daniel Alves",
            "team_query": "Barcelona",
            "comp": "La Liga",
            "season": "2015/2016",
            "region": "CONMEBOL (Brasil)",
            "gender": "M",
            "valid_positions": {"Right Back", "Right Wing Back"},
        },
        "backup": {
            "query": "Philipp Lahm",
            "team_query": "Bayern Munich",
            "comp": "1. Bundesliga",
            "season": "2015/2016",
            "region": "UEFA (Alemania)",
            "gender": "M",
            "valid_positions": {"Right Back", "Right Wing Back"},
        },
    },
    {
        "role_id": "fb-stay-at-home",
        "pos_group": "FB",
        "role_name_es": "Lateral Posicional (Stay-at-Home FB)",
        "primary": {
            "query": "Alistair Johnston",
            "team_query": "Canada",
            "comp": "Copa America",
            "season": "2024",
            "region": "CONCACAF (Canadá)",
            "gender": "M",
            "valid_positions": {"Right Back", "Right Wing Back"},
        },
        "backup": {
            "query": "Tagliafico",
            "team_query": "Argentina",
            "comp": "Copa America",
            "season": "2024",
            "region": "CONMEBOL (Argentina)",
            "gender": "M",
            "valid_positions": POS_GROUPS["FB"],
        },
    },
    {
        "role_id": "mf-regista",
        "pos_group": "MF",
        "role_name_es": "Pivote Organizador (Regista / DLP)",
        "primary": {
            "query": "Ahmed Jahouh",
            "team_query": "Mumbai City",
            "comp": "Indian Super league",
            "season": "2021/2022",
            "region": "CAF (Marruecos · ISL)",
            "gender": "M",
            "valid_positions": POS_GROUPS["MF"],
        },
        "backup": {
            "query": "Granit Xhaka",
            "team_query": "Bayer Leverkusen",
            "comp": "1. Bundesliga",
            "season": "2023/2024",
            "region": "UEFA (Suiza)",
            "gender": "M",
            "valid_positions": POS_GROUPS["MF"],
        },
    },
    {
        "role_id": "mf-destroyer",
        "pos_group": "MF",
        "role_name_es": "Pivote Destructor (Destroyer / Anchor)",
        "primary": {
            "query": "Sofyan Amrabat",
            "team_query": "Morocco",
            "comp": "FIFA World Cup",
            "season": "2022",
            "region": "CAF (Marruecos)",
            "gender": "M",
            "valid_positions": POS_GROUPS["MF"],
        },
        "backup": {
            "query": "Wataru Endo",
            "team_query": "Japan",
            "comp": "FIFA World Cup",
            "season": "2022",
            "region": "AFC (Japón)",
            "gender": "M",
            "valid_positions": POS_GROUPS["MF"],
        },
    },
    {
        "role_id": "mf-box-to-box",
        "pos_group": "MF",
        "role_name_es": "Interior de Ida y Vuelta (Box-to-Box 8)",
        "primary": {
            "query": "Kessié",
            "team_query": "Côte d'Ivoire",
            "comp": "African Cup of Nations",
            "season": "2023",
            "region": "CAF (Costa de Marfil)",
            "gender": "M",
            "valid_positions": POS_GROUPS["MF"],
        },
        "backup": {
            "query": "Hwang",
            "team_query": "South Korea",
            "comp": "FIFA World Cup",
            "season": "2022",
            "region": "AFC (Corea del Sur)",
            "gender": "M",
            "valid_positions": POS_GROUPS["MF"],
        },
    },
    {
        "role_id": "mf-mezzala",
        "pos_group": "MF",
        "role_name_es": "Interior de Half-Space (Mezzala)",
        "primary": {
            "query": "Florian Wirtz",
            "team_query": "Bayer Leverkusen",
            "comp": "1. Bundesliga",
            "season": "2023/2024",
            "region": "UEFA (Alemania)",
            "gender": "M",
            "valid_positions": POS_GROUPS["MF"],
        },
        "backup": {
            "query": "Daniel Olmo",
            "team_query": "Spain",
            "comp": "UEFA Euro",
            "season": "2024",
            "region": "UEFA (España)",
            "gender": "M",
            "valid_positions": POS_GROUPS["MF"],
        },
    },
    {
        "role_id": "mf-classic-10",
        "pos_group": "MF",
        "role_name_es": "Enganche de Zona 14 (Classic 10)",
        "primary": {
            "query": "James David Rodríguez",
            "team_query": "Colombia",
            "comp": "Copa America",
            "season": "2024",
            "region": "CONMEBOL (Colombia)",
            "gender": "M",
            "valid_positions": POS_GROUPS["MF"] | {"Right Wing", "Left Wing"},
        },
        "backup": {
            "query": "Arrascaeta",
            "team_query": "Uruguay",
            "comp": "Copa America",
            "season": "2024",
            "region": "CONMEBOL (Uruguay)",
            "gender": "M",
            "valid_positions": POS_GROUPS["MF"],
        },
    },
    {
        "role_id": "w-touchline",
        "pos_group": "W",
        "role_name_es": "Extremo de Línea de Cal (Touchline Winger)",
        "primary": {
            "query": "Nicholas Williams Arthuer",
            "team_query": "Spain",
            "comp": "UEFA Euro",
            "season": "2024",
            "region": "UEFA (España)",
            "gender": "M",
            "valid_positions": POS_GROUPS["W"],
        },
        "backup": {
            "query": "Simon Adingra",
            "team_query": "Côte d'Ivoire",
            "comp": "African Cup of Nations",
            "season": "2023",
            "region": "CAF (Costa de Marfil)",
            "gender": "M",
            "valid_positions": POS_GROUPS["W"],
        },
    },
    {
        "role_id": "w-inside-forward",
        "pos_group": "W",
        "role_name_es": "Delantero Interior Izq. (Inside Forward)",
        "primary": {
            "query": "Ademola Lookman",
            "team_query": "Nigeria",
            "comp": "African Cup of Nations",
            "season": "2023",
            "region": "CAF (Nigeria)",
            "gender": "M",
            "valid_positions": POS_GROUPS["W"] | {"Left Center Forward", "Right Center Forward"},
        },
        "backup": {
            "query": "Heung-Min Son",
            "team_query": "South Korea",
            "comp": "FIFA World Cup",
            "season": "2022",
            "region": "AFC (Corea del Sur)",
            "gender": "M",
            "valid_positions": POS_GROUPS["W"],
        },
    },
    {
        "role_id": "w-rw-touchline",
        "pos_group": "W",
        "role_name_es": "Extremo de Cal Derecha (Right Touchline Winger)",
        "primary": {
            "query": "Ousmane Dembélé",
            "team_query": "France",
            "comp": "FIFA World Cup",
            "season": "2022",
            "region": "UEFA (Francia)",
            "gender": "M",
            "valid_positions": {"Right Wing", "Right Midfield"},
        },
        "backup": {
            "query": "Facundo Pellistri",
            "team_query": "Uruguay",
            "comp": "Copa America",
            "season": "2024",
            "region": "CONMEBOL (Uruguay)",
            "gender": "M",
            "valid_positions": {"Right Wing", "Right Midfield"},
        },
    },
    {
        "role_id": "w-rw-inverted",
        "pos_group": "W",
        "role_name_es": "Extremo Invertido Der. (Inverted RW)",
        "primary": {
            "query": "Lamine Yamal",
            "team_query": "Spain",
            "comp": "UEFA Euro",
            "season": "2024",
            "region": "UEFA (España)",
            "gender": "M",
            "valid_positions": {"Right Wing", "Right Midfield"},
        },
        "backup": {
            "query": "Hakim Ziyech",
            "team_query": "Morocco",
            "comp": "FIFA World Cup",
            "season": "2022",
            "region": "CAF (Marruecos)",
            "gender": "M",
            "valid_positions": {"Right Wing", "Right Midfield"},
        },
    },
    {
        "role_id": "w-rw-playmaker",
        "pos_group": "W",
        "role_name_es": "Creador de Half-Space Der. (Right Wide Playmaker)",
        "primary": {
            "query": "Lionel Andrés Messi",
            "team_query": "Barcelona",
            "comp": "La Liga",
            "season": "2015/2016",
            "region": "CONMEBOL (Argentina)",
            "gender": "M",
            "valid_positions": {"Right Wing", "Right Midfield", "Right Attacking Midfield"},
        },
        "backup": {
            "query": "Adam David Lallana",
            "team_query": "Liverpool",
            "comp": "Premier League",
            "season": "2015/2016",
            "region": "UEFA (Inglaterra)",
            "gender": "M",
            "valid_positions": {"Right Wing", "Right Midfield"},
        },
    },
    {
        "role_id": "st-target-man",
        "pos_group": "ST",
        "role_name_es": "Delantero de Referencia (Target Man)",
        "primary": {
            "query": "Salomón Rondón",
            "team_query": "Venezuela",
            "comp": "Copa America",
            "season": "2024",
            "region": "CONMEBOL (Venezuela)",
            "gender": "M",
            "valid_positions": POS_GROUPS["ST"],
        },
        "backup": {
            "query": "Ogbeche",
            "team_query": "Hyderabad",
            "comp": "Indian Super League",
            "season": "2021/2022",
            "region": "CAF (Nigeria)",
            "gender": "M",
            "valid_positions": POS_GROUPS["ST"],
        },
    },
    {
        "role_id": "st-poacher",
        "pos_group": "ST",
        "role_name_es": "Cazagoles / Rematador (Poacher)",
        "primary": {
            "query": "Luis Alberto Suárez Díaz",
            "team_query": "Barcelona",
            "comp": "La Liga",
            "season": "2015/2016",
            "region": "CONMEBOL (Uruguay)",
            "gender": "M",
            "valid_positions": POS_GROUPS["ST"],
        },
        "backup": {
            "query": "Victor Okoh Boniface",
            "team_query": "Bayer Leverkusen",
            "comp": "1. Bundesliga",
            "season": "2023/2024",
            "region": "CAF (Nigeria)",
            "gender": "M",
            "valid_positions": POS_GROUPS["ST"],
        },
    },
    {
        "role_id": "st-false-9",
        "pos_group": "ST",
        "role_name_es": "Falso 9 (False 9)",
        "primary": {
            "query": "Roberto Firmino",
            "team_query": "Liverpool",
            "comp": "Premier League",
            "season": "2015/2016",
            "region": "CONMEBOL (Brasil)",
            "gender": "M",
            "valid_positions": {"Center Forward", "Left Center Forward", "Right Center Forward", "Center Attacking Midfield"},
        },
        "backup": {
            "query": "Jonathan David",
            "team_query": "Canada",
            "comp": "Copa America",
            "season": "2024",
            "region": "CONCACAF (Canadá)",
            "gender": "M",
            "valid_positions": {"Center Forward", "Left Center Forward", "Right Center Forward", "Center Attacking Midfield", "Right Attacking Midfield"},
        },
    },
]


def fetch_cached(rel_path: str, local_path: Path):
    if local_path.exists():
        with open(local_path, encoding="utf-8") as f:
            return json.load(f)
    url = f"{SB_BASE}/{rel_path}"
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=30) as res:
        raw = res.read()
    local_path.parent.mkdir(parents=True, exist_ok=True)
    tmp = local_path.with_suffix(".tmp")
    with open(tmp, "wb") as f:
        f.write(raw)
    tmp.replace(local_path)
    return json.loads(raw.decode("utf-8"))


def get_competitions():
    return fetch_cached("competitions.json", CACHE_DIR / "competitions.json")


def find_comp_season(comps, comp_name: str, season_name: str):
    for c in comps:
        if c["competition_name"] == comp_name and c["season_name"] == season_name:
            return c["competition_id"], c["season_id"]
    raise ValueError(f"Competición no encontrada: {comp_name} ({season_name})")


def get_matches(comp_id: int, season_id: int):
    return fetch_cached(
        f"matches/{comp_id}/{season_id}.json",
        CACHE_DIR / "matches" / f"{comp_id}_{season_id}.json",
    )


def get_events(match_id: int):
    return fetch_cached(
        f"events/{match_id}.json",
        CACHE_DIR / "events" / f"{match_id}.json",
    )


def is_open_play(ev: dict) -> bool:
    if ev.get("period", 1) == 5:
        return False
    pp = (ev.get("play_pattern") or {}).get("name", "")
    if pp in SET_PIECE_PATTERNS:
        return False
    if (ev.get("type") or {}).get("name") == "Pass":
        ptype = ((ev.get("pass") or {}).get("type") or {}).get("name", "")
        if ptype in SET_PIECE_PASS_TYPES:
            return False
    return True


def compute_match_minutes_and_pos(events: list[dict], target_team_sub: str, query: str, valid_positions: set[str]):
    """Devuelve (exact_name, player_id, team_name, minutes, pos_counter, on_pts, off_pts) para un partido."""
    # Determinar minuto final del partido (sin period 5)
    max_min = 90.0
    for ev in events:
        if ev.get("period", 1) < 5:
            m = ev.get("minute", 0) + ev.get("second", 0) / 60.0
            if m > max_min:
                max_min = m

    # Buscar jugador en Starting XI y Substitutions
    matched_id = None
    matched_name = None
    matched_team = None
    start_min = None
    end_min = max_min
    start_pos = None

    q_low = query.lower()
    t_low = target_team_sub.lower()

    for ev in events:
        if ev.get("period", 1) == 5:
            continue
        etype = (ev.get("type") or {}).get("name")
        tname = (ev.get("team") or {}).get("name", "")
        if t_low not in tname.lower():
            continue

        if etype == "Starting XI":
            for item in (ev.get("tactics") or {}).get("lineup", []):
                pname = (item.get("player") or {}).get("name", "")
                if q_low in pname.lower():
                    matched_id = item["player"]["id"]
                    matched_name = pname
                    matched_team = tname
                    start_min = 0.0
                    start_pos = (item.get("position") or {}).get("name")
        elif etype == "Substitution":
            m = ev.get("minute", 0) + ev.get("second", 0) / 60.0
            out_p = ev.get("player") or {}
            in_p = (ev.get("substitution") or {}).get("replacement") or {}
            if matched_id is not None and out_p.get("id") == matched_id:
                end_min = m
            elif matched_id is None and q_low in in_p.get("name", "").lower():
                matched_id = in_p["id"]
                matched_name = in_p["name"]
                matched_team = tname
                start_min = m

    if matched_id is None or start_min is None:
        return None

    mins = max(0.0, end_min - start_min)
    if mins < 15.0:
        return None

    # Posiciones reales en eventos del jugador en este partido
    pos_counts = Counter()
    on_pts = []
    off_pts = []

    for ev in events:
        if ev.get("period", 1) == 5:
            continue
        p = ev.get("player") or {}
        if p.get("id") != matched_id:
            continue
        pos = (ev.get("position") or {}).get("name")
        if pos:
            pos_counts[pos] += 1

    # Posición mayoritaria del partido
    major_pos = pos_counts.most_common(1)[0][0] if pos_counts else start_pos
    if major_pos not in valid_positions:
        return {"skipped_pos": major_pos, "mins": mins, "name": matched_name}

    for ev in events:
        if ev.get("period", 1) == 5:
            continue
        p = ev.get("player") or {}
        if p.get("id") != matched_id:
            continue
        loc = ev.get("location")
        if not loc or len(loc) < 2:
            continue
        etype = (ev.get("type") or {}).get("name")
        x, y = float(loc[0]), float(loc[1])
        if etype in ON_BALL_TYPES and is_open_play(ev):
            on_pts.append((x, y))
        elif etype in OFF_BALL_TYPES:
            off_pts.append((x, y))

    return {
        "player_id": matched_id,
        "name": matched_name,
        "team": matched_team,
        "minutes": mins,
        "major_pos": major_pos,
        "pos_counts": pos_counts,
        "on_pts": on_pts,
        "off_pts": off_pts,
    }


def evaluate_candidate(comps, cand: dict):
    comp_id, season_id = find_comp_season(comps, cand["comp"], cand["season"])
    matches = get_matches(comp_id, season_id)
    t_low = cand["team_query"].lower()
    team_matches = [
        m for m in matches
        if t_low in m["home_team"]["home_team_name"].lower()
        or t_low in m["away_team"]["away_team_name"].lower()
    ]
    match_ids = [m["match_id"] for m in team_matches]

    # Descargar en paralelo con caché
    events_by_mid = {}
    with ThreadPoolExecutor(max_workers=14) as ex:
        futs = {ex.submit(get_events, mid): mid for mid in match_ids}
        for fut in as_completed(futs):
            mid = futs[fut]
            events_by_mid[mid] = fut.result()

    total_mins = 0.0
    valid_matches = 0
    skipped_matches = []
    exact_name = None
    player_id = None
    team_name = None
    all_pos = Counter()
    on_pts = []
    off_pts = []

    for mid in match_ids:
        res = compute_match_minutes_and_pos(
            events_by_mid[mid], cand["team_query"], cand["query"], cand["valid_positions"]
        )
        if res is None:
            continue
        if "skipped_pos" in res:
            skipped_matches.append((mid, res["skipped_pos"], round(res["mins"], 1)))
            continue
        exact_name = res["name"]
        player_id = res["player_id"]
        team_name = res["team"]
        total_mins += res["minutes"]
        valid_matches += 1
        all_pos.update(res["pos_counts"])
        on_pts.extend(res["on_pts"])
        off_pts.extend(res["off_pts"])

    med_x = round(statistics.median([p[0] for p in on_pts]), 1) if on_pts else None
    med_y = round(statistics.median([p[1] for p in on_pts]), 1) if on_pts else None
    off_med_x = round(statistics.median([p[0] for p in off_pts]), 1) if off_pts else None

    return {
        "player_id": player_id,
        "exact_name": exact_name,
        "team_name": team_name,
        "comp": f"{cand['comp']} {cand['season']}",
        "region": cand["region"],
        "gender": cand["gender"],
        "matches_count": valid_matches,
        "skipped_matches": skipped_matches,
        "minutes_played": round(total_mins, 1),
        "median_x": med_x,
        "median_y": med_y,
        "off_median_x": off_med_x,
        "on_ball_count": len(on_pts),
        "off_ball_count": len(off_pts),
        "top_positions": all_pos.most_common(2),
    }


def main():
    comps = get_competitions()
    print(f"{'#':<3} {'POS':<3} {'ROL':<26} {'JUGADOR (StatsBomb)':<34} {'COMPETICIÓN':<27} {'PJ':>2} {'MIN':>6} {'MED (x,y)':>12} {'ON':>5} {'OFF':>4} {'SRC':<7}")
    print("-" * 145)

    results = []
    backups_used = []

    for idx, spec in enumerate(ROLE_SPECS, 1):
        res = evaluate_candidate(comps, spec["primary"])
        used = "PRIMARY"
        if res["minutes_played"] < 240.0:
            bres = evaluate_candidate(comps, spec["backup"])
            backups_used.append((spec["role_id"], spec["primary"]["query"], res["minutes_played"], bres["exact_name"], bres["minutes_played"]))
            res = bres
            used = "BACKUP"

        res["role_id"] = spec["role_id"]
        res["pos_group"] = spec["pos_group"]
        res["role_name_es"] = spec["role_name_es"]
        res["selection"] = used
        results.append(res)

        med_str = f"({res['median_x']}, {res['median_y']})" if res["median_x"] is not None else "—"
        print(
            f"{idx:<3} {spec['pos_group']:<3} {spec['role_name_es'][:25]:<26} "
            f"{str(res['exact_name'] or 'NOT FOUND')[:33]:<34} {res['comp'][:26]:<27} "
            f"{res['matches_count']:>2} {res['minutes_played']:>6.1f} {med_str:>12} "
            f"{res['on_ball_count']:>5} {res['off_ball_count']:>4} {used:<7}"
        )

    print("\n=== RESUMEN DE VALIDACIÓN PASO 1 ===")
    if backups_used:
        print("Backups activados (< 240 min en primario):")
        for b in backups_used:
            print(f"  - {b[0]}: {b[1]} ({b[2]} min) -> {b[3]} ({b[4]} min)")
    else:
        print("Backups activados: NINGUNO (18/18 primarios superan >= 240 min válidos!)")

    failed = [r for r in results if not r["exact_name"] or r["minutes_played"] < 240]
    if failed:
        print("ALERTA — Perfiles por debajo de 240 min:", [(r["role_id"], r["exact_name"], r["minutes_played"]) for r in failed])
        sys.exit(1)

    # Guardar manifiesto de validación para reutilizar en build_cap3_roles.py
    out = CACHE_DIR / "cap3_verified_roster.json"
    with open(out, "w", encoding="utf-8") as f:
        json.dump(results, f, ensure_ascii=False, indent=2)
    print(f"[OK] 18/18 perfiles validados. Manifiesto guardado en {out}")


if __name__ == "__main__":
    main()
