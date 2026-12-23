#!/usr/bin/env python3
"""
xTactica — Pipeline offline para el Capítulo 2 completo: Formaciones y Estructura Colectiva (2.1 a 2.6).

Descarga directamente desde StatsBomb Open Data y Metrica Sports Open Tracking Data (25 Hz),
aplica filtrado estricto en juego abierto y ventanas limpias, normaliza todo a StatsBomb 120×80
y exporta 6 archivos JSON estáticos en `public/data/cap2-formaciones/`.

Uso:
    python3 scripts/build_cap2_data.py
"""

from collections import Counter, deque
from concurrent.futures import ThreadPoolExecutor
import csv
import json
import math
from pathlib import Path
import re
import statistics
import urllib.request

import numpy as np
from scipy.optimize import linear_sum_assignment

SB_BASE = "https://raw.githubusercontent.com/statsbomb/open-data/master/data"
METRICA_GAME2_HOME = (
    "https://raw.githubusercontent.com/metrica-sports/sample-data/master/data/"
    "Sample_Game_2/Sample_Game_2_RawTrackingData_Home_Team.csv"
)
USER_AGENT = "xTacticaCap2FullBuilder/2.0 (https://github.com/xtactica; static-notebook-build)"

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "data" / "cap2-formaciones"

SET_PIECE_PASS_TYPES = {"Corner", "Free Kick", "Throw-in", "Goal Kick", "Kick Off"}
DEF_TYPES_ALL = {"Pressure", "Duel", "Interception", "Block"}

# Matriz pública oficial Karun Singh open_xt_12x8_v1.json (para ponderar aristas por ΔxT en 2.5)
OPEN_XT_12X8 = [
    [0.00638303, 0.00779616, 0.00844854, 0.00977659, 0.01126267, 0.01248344, 0.01473596, 0.0174506, 0.02122129, 0.02756312, 0.03485072, 0.0379259],
    [0.00750072, 0.00878589, 0.00942382, 0.0105949, 0.01214719, 0.0138454, 0.01611813, 0.01870347, 0.02401521, 0.02953272, 0.04066992, 0.04647721],
    [0.0088799, 0.00977745, 0.01001304, 0.01110462, 0.01269174, 0.01429128, 0.01685596, 0.01935132, 0.0241224, 0.02855202, 0.05491138, 0.06442595],
    [0.00941056, 0.01082722, 0.01016549, 0.01132376, 0.01262646, 0.01484598, 0.01689528, 0.0199707, 0.02385149, 0.03511326, 0.10805102, 0.25745362],
    [0.00941056, 0.01082722, 0.01016549, 0.01132376, 0.01262646, 0.01484598, 0.01689528, 0.0199707, 0.02385149, 0.03511326, 0.10805102, 0.25745362],
    [0.0088799, 0.00977745, 0.01001304, 0.01110462, 0.01269174, 0.01429128, 0.01685596, 0.01935132, 0.0241224, 0.02855202, 0.05491138, 0.06442595],
    [0.00750072, 0.00878589, 0.00942382, 0.0105949, 0.01214719, 0.0138454, 0.01611813, 0.01870347, 0.02401521, 0.02953272, 0.04066992, 0.04647721],
    [0.00638303, 0.00779616, 0.00844854, 0.00977659, 0.01126267, 0.01248344, 0.01473596, 0.0174506, 0.02122129, 0.02756312, 0.03485072, 0.0379259],
]


def fetch_json(rel_path: str):
    req = urllib.request.Request(f"{SB_BASE}/{rel_path}", headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=25) as res:
        return json.loads(res.read().decode("utf-8"))


def fetch_starting_xi_fast(match_id: int) -> list[tuple[str, str]]:
    req = urllib.request.Request(
        f"{SB_BASE}/events/{match_id}.json",
        headers={"User-Agent": USER_AGENT, "Range": "bytes=0-18431"},
    )
    with urllib.request.urlopen(req, timeout=20) as res:
        chunk = res.read().decode("utf-8", errors="ignore")
    teams = re.findall(r'"team"\s*:\s*\{\s*"id"\s*:\s*\d+\s*,\s*"name"\s*:\s*"([^"]+)"', chunk)
    forms = re.findall(r'"formation"\s*:\s*(\d+)', chunk)
    return [(tm, "-".join(list(fm))) for tm, fm in zip(teams[:2], forms[:2])]


def xt_val(x: float, y: float) -> float:
    c = max(0, min(11, int(x // 10)))
    r = max(0, min(7, int(y // 10)))
    return OPEN_XT_12X8[r][c]


def is_progressive_pass(x1: float, y1: float, x2: float, y2: float) -> bool:
    d1 = math.hypot(120.0 - x1, 40.0 - y1)
    d2 = math.hypot(120.0 - x2, 40.0 - y2)
    if d1 <= 0:
        return False
    return (d1 - d2) / d1 >= 0.25 and (x2 - x1) > 0


def compute_convex_hull(pts: list[tuple[float, float]]) -> tuple[list[dict], float]:
    unique = sorted(set((round(x, 2), round(y, 2)) for x, y in pts))
    if len(unique) < 3:
        return ([{"x": round(x, 1), "y": round(y, 1)} for x, y in unique], 0.0)

    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

    lower, upper = [], []
    for p in unique:
        while len(lower) >= 2 and cross(lower[-2], lower[-1], p) <= 0:
            lower.pop()
        lower.append(p)
    for p in reversed(unique):
        while len(upper) >= 2 and cross(upper[-2], upper[-1], p) <= 0:
            upper.pop()
        upper.append(p)
    hull = lower[:-1] + upper[:-1]
    area = 0.0
    for i in range(len(hull)):
        x1, y1 = hull[i]
        x2, y2 = hull[(i + 1) % len(hull)]
        area += x1 * y2 - x2 * y1
    return ([{"x": round(x, 1), "y": round(y, 1)} for x, y in hull], round(abs(area) / 2.0, 1))


def graph_metrics(node_ids: list[int], edges: list[dict]):
    adj: dict[int, set[int]] = {nid: set() for nid in node_ids}
    w_deg: dict[int, int] = {nid: 0 for nid in node_ids}
    for e in edges:
        a, b, c = e["from"], e["to"], e["count"]
        if a in adj and b in adj:
            adj[a].add(b)
            adj[b].add(a)
            w_deg[a] += c
            w_deg[b] += c

    n = len(node_ids)
    cb = {nid: 0.0 for nid in node_ids}
    closeness = {nid: 0.0 for nid in node_ids}
    clustering = {nid: 0.0 for nid in node_ids}

    for s in node_ids:
        stack = []
        pred: dict[int, list[int]] = {v: [] for v in node_ids}
        sigma = {v: 0.0 for v in node_ids}
        sigma[s] = 1.0
        dist = {v: -1 for v in node_ids}
        dist[s] = 0
        q = deque([s])
        while q:
            v = q.popleft()
            stack.append(v)
            for w in adj[v]:
                if dist[w] < 0:
                    q.append(w)
                    dist[w] = dist[v] + 1
                if dist[w] == dist[v] + 1:
                    sigma[w] += sigma[v]
                    pred[w].append(v)

        reachable = [d for d in dist.values() if d > 0]
        if reachable:
            closeness[s] = round(len(reachable) / sum(reachable), 3)

        delta = {v: 0.0 for v in node_ids}
        while stack:
            w = stack.pop()
            for v in pred[w]:
                if sigma[w] > 0:
                    delta[v] += (sigma[v] / sigma[w]) * (1.0 + delta[w])
            if w != s:
                cb[w] += delta[w]

        nbrs = list(adj[s])
        k = len(nbrs)
        if k >= 2:
            links = 0
            for i in range(k):
                for j in range(i + 1, k):
                    if nbrs[j] in adj[nbrs[i]]:
                        links += 1
            clustering[s] = round((2.0 * links) / (k * (k - 1)), 3)

    scale = max(1, (n - 1) * (n - 2))
    betweenness = {nid: round(val / scale, 3) for nid, val in cb.items()}
    degree = {nid: len(adj[nid]) for nid in node_ids}
    return degree, w_deg, betweenness, closeness, clustering


def score_between(events: list[dict], home: str, away: str, start_min: int, end_min: int) -> str:
    hg = ag = 0
    for ev in events:
        m = ev.get("minute", 0)
        if ev.get("period", 1) >= 5 or m < start_min or m >= end_min:
            continue
        tname = ev.get("type", {}).get("name")
        tm = ev.get("team", {}).get("name")
        if tname == "Shot" and ev.get("shot", {}).get("outcome", {}).get("name") == "Goal":
            if tm == home:
                hg += 1
            elif tm == away:
                ag += 1
        elif tname == "Own Goal For":
            if tm == home:
                hg += 1
            elif tm == away:
                ag += 1
    return f"{hg}-{ag}"


def classify_line(pos: str) -> str:
    if pos == "Goalkeeper":
        return "gk"
    if any(k in pos for k in ("Center Back", "Left Back", "Right Back")):
        return "def"
    if any(k in pos for k in ("Forward", "Wing")) and "Wing Back" not in pos:
        return "att"
    return "mid"


def extract_team_window(
    events: list[dict],
    team: str,
    home: str,
    away: str,
    start_min: int = 0,
    end_min: int | None = None,
    tactics_event: dict | None = None,
    include_subs_in_window: bool = False,
) -> dict:
    if tactics_event is None:
        xi = [
            e
            for e in events
            if e.get("type", {}).get("name") == "Starting XI"
            and e.get("team", {}).get("name") == team
        ][0]
        tactics_event = xi

    tact = tactics_event["tactics"]
    formation_sheet = "-".join(list(str(tact["formation"])))
    lineup = tact["lineup"]
    pos_map = {
        p["player"]["id"]: (p["player"]["name"], p["position"]["name"], p.get("jersey_number"))
        for p in lineup
    }

    if end_min is None:
        subs = [
            int(e.get("minute", 90))
            for e in events
            if e.get("type", {}).get("name") == "Substitution"
            and e.get("team", {}).get("name") == team
            and e.get("period", 1) < 5
            and int(e.get("minute", 0)) > start_min
        ]
        shifts = [
            int(e.get("minute", 90))
            for e in events
            if e.get("type", {}).get("name") == "Tactical Shift"
            and e.get("team", {}).get("name") == team
            and e.get("period", 1) < 5
            and int(e.get("minute", 0)) > start_min
        ]
        first_sub = min(subs) if subs else 90
        first_shift = min(shifts) if shifts else 90
        end_min = min(first_sub, first_shift)

    # En ventanas post-shift con sustituciones previas, capturar sustitutos que entren al campo si corresponde
    if include_subs_in_window:
        for ev in events:
            if ev.get("period", 1) >= 5 or ev.get("minute", 0) >= end_min:
                continue
            if ev.get("team", {}).get("name") != team:
                continue
            if ev.get("type", {}).get("name") == "Substitution":
                rep = ev.get("substitution", {}).get("replacement")
                if rep and rep["id"] not in pos_map:
                    pos_map[rep["id"]] = (rep["name"], ev.get("position", {}).get("name", "Substitute"), None)

    pass_locs = {pid: [] for pid in pos_map}
    prog_counts = {pid: 0 for pid in pos_map}
    xt_added = {pid: 0.0 for pid in pos_map}
    def_locs = {pid: [] for pid in pos_map}
    edges_vol: dict[tuple[int, int], int] = {}
    edges_prog: dict[tuple[int, int], int] = {}
    edges_xt: dict[tuple[int, int], float] = {}

    central_passes = 0
    wide_passes = 0
    final_third_by_lane = {"left_wide": 0, "left_hs": 0, "center": 0, "right_hs": 0, "right_wide": 0}

    for ev in events:
        m = int(ev.get("minute", 0))
        if ev.get("period", 1) >= 5 or m < start_min or m >= end_min:
            continue
        if ev.get("team", {}).get("name") != team:
            continue
        pid = ev.get("player", {}).get("id")
        loc = ev.get("location")
        if pid not in pos_map or not loc or len(loc) < 2:
            continue
        x1, y1 = float(loc[0]), float(loc[1])
        tname = ev.get("type", {}).get("name")

        if tname == "Pass":
            pi = ev.get("pass", {})
            if pi.get("outcome") is not None:
                continue
            if pi.get("type", {}).get("name") in SET_PIECE_PASS_TYPES:
                continue
            pass_locs[pid].append((x1, y1))
            if 18.0 <= y1 <= 62.0:
                central_passes += 1
            else:
                wide_passes += 1

            end_loc = pi.get("end_location")
            is_prog = False
            dxt = 0.0
            if end_loc and len(end_loc) >= 2:
                x2, y2 = float(end_loc[0]), float(end_loc[1])
                is_prog = is_progressive_pass(x1, y1, x2, y2)
                dxt = max(0.0, xt_val(x2, y2) - xt_val(x1, y1))
                if x2 >= 80.0:
                    if y2 < 18:
                        final_third_by_lane["left_wide"] += 1
                    elif y2 < 30:
                        final_third_by_lane["left_hs"] += 1
                    elif y2 <= 50:
                        final_third_by_lane["center"] += 1
                    elif y2 <= 62:
                        final_third_by_lane["right_hs"] += 1
                    else:
                        final_third_by_lane["right_wide"] += 1
            if is_prog:
                prog_counts[pid] += 1
            xt_added[pid] += dxt

            rid = pi.get("recipient", {}).get("id")
            if rid in pos_map and rid != pid:
                pair = tuple(sorted((pid, rid)))
                edges_vol[pair] = edges_vol.get(pair, 0) + 1
                if is_prog:
                    edges_prog[pair] = edges_prog.get(pair, 0) + 1
                edges_xt[pair] = edges_xt.get(pair, 0.0) + dxt

        elif tname in DEF_TYPES_ALL:
            if tname == "Duel" and ev.get("duel", {}).get("type", {}).get("name") != "Tackle":
                continue
            def_locs[pid].append((x1, y1))

    # Conservar hasta los 11 jugadores con mayor actividad de pase en la ventana
    active_ids = [pid for pid, pts in pass_locs.items() if len(pts) > 0]
    if len(active_ids) > 11:
        active_ids.sort(key=lambda pid: -len(pass_locs[pid]))
        active_ids = active_ids[:11]

    edges = [
        {
            "from": a,
            "to": b,
            "count": cnt,
            "progressive_count": edges_prog.get((a, b), 0),
            "xt_gain": round(edges_xt.get((a, b), 0.0), 4),
        }
        for (a, b), cnt in sorted(edges_vol.items(), key=lambda x: (-x[1], x[0]))
        if a in active_ids and b in active_ids and cnt >= 3
    ]

    deg, w_deg, btw, close, clust = graph_metrics(active_ids, edges)

    nodes = []
    outfield_p = []
    outfield_d = []
    all_pass_x = []
    all_def_x = []
    line_xs: dict[str, list[float]] = {"def": [], "mid": [], "att": []}
    lb_x = rb_x = None

    for pid in active_ids:
        name, position, jersey = pos_map[pid]
        ps = pass_locs[pid]
        ds = def_locs[pid]
        pxs = [p[0] for p in ps]
        pys = [p[1] for p in ps]
        all_pass_x.extend(pxs)
        all_def_x.extend([p[0] for p in ds])

        avg_x = round(statistics.mean(pxs), 1)
        avg_y = round(statistics.mean(pys), 1)
        med_x = round(statistics.median(pxs), 1)
        med_y = round(statistics.median(pys), 1)
        std_x = round(statistics.stdev(pxs), 1) if len(pxs) > 1 else 0.0
        std_y = round(statistics.stdev(pys), 1) if len(pys) > 1 else 0.0
        def_avg_x = round(statistics.mean([p[0] for p in ds]), 1) if ds else None
        def_avg_y = round(statistics.mean([p[1] for p in ds]), 1) if ds else None

        line_grp = classify_line(position)
        if position != "Goalkeeper":
            outfield_p.append((avg_x, avg_y))
            line_xs[line_grp].append(avg_x)
            if def_avg_x is not None and def_avg_y is not None:
                outfield_d.append((def_avg_x, def_avg_y))
            if position in ("Left Back", "Left Wing Back"):
                lb_x = avg_x
            elif position in ("Right Back", "Right Wing Back"):
                rb_x = avg_x

        nodes.append(
            {
                "player_id": pid,
                "name": name,
                "jersey": jersey,
                "position": position,
                "line": line_grp,
                "avg_x": avg_x,
                "avg_y": avg_y,
                "median_x": med_x,
                "median_y": med_y,
                "std_x": std_x,
                "std_y": std_y,
                "centroid_alert": std_y >= 18.0 and len(ps) >= 10,
                "passes_completed": len(ps),
                "progressive_passes": prog_counts[pid],
                "xt_added": round(xt_added[pid], 4),
                "def_actions": len(ds),
                "def_avg_x": def_avg_x,
                "def_avg_y": def_avg_y,
                "low_sample_def": len(ds) < 5,
                "delta_x_phase": round(avg_x - def_avg_x, 1) if def_avg_x is not None else None,
                "delta_y_phase": round(avg_y - def_avg_y, 1) if def_avg_y is not None else None,
                "degree": deg[pid],
                "weighted_degree": w_deg[pid],
                "betweenness": btw[pid],
                "closeness": close[pid],
                "clustering": clust[pid],
            }
        )

    nodes.sort(key=lambda n: n["avg_x"])
    # Identificar el jugador de campo más adelantado (outlier potencial de compacidad)
    outfield_nodes = [n for n in nodes if n["position"] != "Goalkeeper"]
    max_att_id = outfield_nodes[-1]["player_id"] if outfield_nodes else None
    for n in nodes:
        n["is_forward_outlier"] = n["player_id"] == max_att_id

    hull_pos_poly, hull_pos_area = compute_convex_hull(outfield_p)
    hull_def_poly, hull_def_area = compute_convex_hull(outfield_d)

    xs_sorted = sorted(p[0] for p in outfield_p)
    v_comp_pos = round(xs_sorted[-1] - xs_sorted[0], 1) if len(xs_sorted) >= 2 else 0.0
    v_comp_trimmed = round(xs_sorted[-2] - xs_sorted[0], 1) if len(xs_sorted) >= 3 else v_comp_pos
    h_spread_pos = round(max(p[1] for p in outfield_p) - min(p[1] for p in outfield_p), 1) if outfield_p else 0.0

    dxs_sorted = sorted(p[0] for p in outfield_d)
    v_comp_def = round(dxs_sorted[-1] - dxs_sorted[0], 1) if len(dxs_sorted) >= 2 else 0.0
    h_spread_def = round(max(p[1] for p in outfield_d) - min(p[1] for p in outfield_d), 1) if outfield_d else 0.0

    def_line_x = round(statistics.mean(line_xs["def"]), 1) if line_xs["def"] else None
    mid_line_x = round(statistics.mean(line_xs["mid"]), 1) if line_xs["mid"] else None
    att_line_x = round(statistics.mean(line_xs["att"]), 1) if line_xs["att"] else None

    total_p = max(1, central_passes + wide_passes)
    team_centroid_y = round(statistics.mean(p[1] for p in outfield_p), 1) if outfield_p else 40.0

    return {
        "formation_sheet": formation_sheet,
        "window_minutes": f"{start_min}-{end_min}",
        "score_in_window": score_between(events, home, away, 0, end_min),
        "open_play_passes": central_passes + wide_passes,
        "defensive_actions_count": len(all_def_x),
        "central_lane_pct": round(100.0 * central_passes / total_p, 1),
        "wide_lane_pct": round(100.0 * wide_passes / total_p, 1),
        "avg_possession_height_x": round(statistics.mean(all_pass_x), 1) if all_pass_x else 0.0,
        "avg_defensive_height_x": round(statistics.mean(all_def_x), 1) if all_def_x else 0.0,
        "defensive_line_x": def_line_x,
        "midfield_line_x": mid_line_x,
        "attack_line_x": att_line_x,
        "gap_def_mid": round(mid_line_x - def_line_x, 1) if (def_line_x and mid_line_x) else None,
        "gap_mid_att": round(att_line_x - mid_line_x, 1) if (mid_line_x and att_line_x) else None,
        "vertical_compactness_x": v_comp_pos,
        "vertical_compactness_trimmed_x": v_comp_trimmed,
        "horizontal_spread_y": h_spread_pos,
        "vertical_compactness_def_x": v_comp_def,
        "horizontal_spread_def_y": h_spread_def,
        "fullback_asymmetry_x": round(rb_x - lb_x, 1) if (lb_x is not None and rb_x is not None) else None,
        "centroid_offset_y": round(team_centroid_y - 40.0, 1),
        "final_third_by_lane": final_third_by_lane,
        "convex_hull_possession": {"area_yd2": hull_pos_area, "polygon": hull_pos_poly},
        "convex_hull_defense": {"area_yd2": hull_def_area, "polygon": hull_def_poly},
        "nodes": nodes,
        "edges": edges,
    }


def write_json(filename: str, payload: dict):
    path = OUT_DIR / filename
    with open(path, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)
    print(f"[OK] {filename:34s} ({path.stat().st_size / 1024:5.1f} KB)")
    return path


def build_2_1():
    matches = fetch_json("matches/12/27.json")
    counts = Counter()

    def job(m):
        try:
            return fetch_starting_xi_fast(m["match_id"])
        except Exception:
            return []

    with ThreadPoolExecutor(max_workers=20) as ex:
        for pairs in ex.map(job, matches):
            for _, fm in pairs:
                counts[fm] += 1

    total_entries = sum(counts.values())
    back4 = sum(c for fm, c in counts.items() if fm.startswith("4-"))
    back35 = sum(c for fm, c in counts.items() if fm.startswith("3-") or fm.startswith("5-"))

    distribution = [
        {
            "formation": fm,
            "count": cnt,
            "pct": round(100.0 * cnt / total_entries, 1),
            "family": "Back 4" if fm.startswith("4-") else "Back 3 / 5",
        }
        for fm, cnt in counts.most_common()
    ]

    # Dos partidos reales con idéntica etiqueta 4-3-3: Frosinone (3879763) vs Napoli (3879669)
    m_fros = next(m for m in matches if m["match_id"] == 3879763)
    m_nap = next(m for m in matches if m["match_id"] == 3879669)
    ev_fros = fetch_json("events/3879763.json")
    ev_nap = fetch_json("events/3879669.json")

    fros_team = extract_team_window(
        ev_fros, "Frosinone", m_fros["home_team"]["home_team_name"], m_fros["away_team"]["away_team_name"]
    )
    nap_team = extract_team_window(
        ev_nap, "Napoli", m_nap["home_team"]["home_team_name"], m_nap["away_team"]["away_team_name"]
    )

    payload = {
        "source": {
            "provider": "StatsBomb Open Data",
            "dataset_url": "https://github.com/statsbomb/open-data",
            "competition": "Serie A",
            "season": "2015/2016",
            "match_id": 3879669,
            "match_ids": [3879763, 3879669],
            "match_date": "2015-08-22 / 2016-05-15",
            "home_team": "Napoli / Sampdoria",
            "away_team": "Torino / Frosinone",
            "pitch_standard": "StatsBomb 120x80",
        },
        "season_summary": {
            "total_matches": len(matches),
            "total_team_lineups": total_entries,
            "unique_codes": len(counts),
            "back4_count": back4,
            "back4_pct": round(100.0 * back4 / total_entries, 1),
            "back35_count": back35,
            "back35_pct": round(100.0 * back35 / total_entries, 1),
            "distribution": distribution,
        },
        "contrast": {
            "shared_formation": "4-3-3",
            "teams": [
                {
                    "id": "napoli",
                    "entity": "napoli",
                    "label": "Napoli (4-3-3 · Bloque alto asociativo)",
                    "match_label": f"Napoli {m_nap['home_score']}-{m_nap['away_score']} Torino · {m_nap['match_date']} · match_id 3879669",
                    "match_id": 3879669,
                    "match_date": m_nap["match_date"],
                    "data": nap_team,
                },
                {
                    "id": "frosinone",
                    "entity": "frosinone",
                    "label": "Frosinone (4-3-3 · Bloque bajo exterior)",
                    "match_label": f"Sampdoria {m_fros['home_score']}-{m_fros['away_score']} Frosinone · {m_fros['match_date']} · match_id 3879763",
                    "match_id": 3879763,
                    "match_date": m_fros["match_date"],
                    "data": fros_team,
                },
            ],
        },
    }
    write_json("2-1-serie-a-taxonomia.json", payload)


def build_2_2():
    matches = fetch_json("matches/9/281.json")
    meta = next(m for m in matches if m["match_id"] == 3895158)
    events = fetch_json("events/3895158.json")
    home = meta["home_team"]["home_team_name"]
    away = meta["away_team"]["away_team_name"]

    payload = {
        "source": {
            "provider": "StatsBomb Open Data",
            "dataset_url": "https://github.com/statsbomb/open-data",
            "competition": meta["competition"]["competition_name"],
            "season": meta["season"]["season_name"],
            "match_id": 3895158,
            "match_date": meta["match_date"],
            "home_team": home,
            "away_team": away,
            "final_score": f"{meta['home_score']}-{meta['away_score']}",
            "pitch_standard": "StatsBomb 120x80",
        },
        "default_team": away,
        "teams": {
            away: extract_team_window(events, away, home, away),
            home: extract_team_window(events, home, home, away),
        },
    }
    write_json("2-2-bundesliga-mutacion.json", payload)


def build_2_3():
    matches = fetch_json("matches/223/282.json")
    meta = next(m for m in matches if m["match_id"] == 3939978)
    events = fetch_json("events/3939978.json")
    home = meta["home_team"]["home_team_name"]  # Peru
    away = meta["away_team"]["away_team_name"]  # Canada

    shift_ev = next(
        e
        for e in events
        if e.get("type", {}).get("name") == "Tactical Shift"
        and e.get("team", {}).get("name") == away
        and int(e.get("minute", 0)) == 45
    )

    # Ventana Pre-Shift (0-45', marcador 0-0) y Post-Shift (45-90', marcador 0-1)
    can_pre = extract_team_window(events, away, home, away, start_min=0, end_min=45)
    per_pre = extract_team_window(events, home, home, away, start_min=0, end_min=45)
    can_post = extract_team_window(
        events, away, home, away, start_min=45, end_min=90, tactics_event=shift_ev, include_subs_in_window=True
    )
    per_post = extract_team_window(
        events, home, home, away, start_min=45, end_min=90, include_subs_in_window=True
    )

    # Desplazamientos exactos de jugadores de Canadá que actuaron antes y después del Tactical Shift
    pre_map = {n["player_id"]: n for n in can_pre["nodes"]}
    post_map = {n["player_id"]: n for n in can_post["nodes"]}
    shifts_delta = []
    for pid, n1 in pre_map.items():
        if pid in post_map and n1["position"] != "Goalkeeper":
            n2 = post_map[pid]
            dx = round(n2["avg_x"] - n1["avg_x"], 1)
            dy = round(n2["avg_y"] - n1["avg_y"], 1)
            shifts_delta.append(
                {
                    "player_id": pid,
                    "name": n1["name"],
                    "pos_pre": n1["position"],
                    "pos_post": n2["position"],
                    "pre_x": n1["avg_x"],
                    "pre_y": n1["avg_y"],
                    "post_x": n2["avg_x"],
                    "post_y": n2["avg_y"],
                    "dx": dx,
                    "dy": dy,
                    "dist": round(math.hypot(dx, dy), 1),
                }
            )
    shifts_delta.sort(key=lambda x: -x["dist"])

    payload = {
        "source": {
            "provider": "StatsBomb Open Data",
            "dataset_url": "https://github.com/statsbomb/open-data",
            "competition": meta["competition"]["competition_name"],
            "season": meta["season"]["season_name"],
            "match_id": 3939978,
            "match_date": meta["match_date"],
            "home_team": home,
            "away_team": away,
            "final_score": f"{meta['home_score']}-{meta['away_score']}",
            "shift_minute": 45,
            "shift_team": away,
            "pitch_standard": "StatsBomb 120x80",
        },
        "windows": {
            "pre": {
                "label": "Pre-Shift (0–45' · 0-0)",
                "score": can_pre["score_in_window"],
                "focus": can_pre,
                "opponent": per_pre,
            },
            "post": {
                "label": "Post-Shift (45–90' · 0-1)",
                "score": can_post["score_in_window"],
                "focus": can_post,
                "opponent": per_post,
            },
        },
        "player_shifts": shifts_delta,
    }
    write_json("2-3-copa-america-shift.json", payload)


def build_2_4():
    matches = fetch_json("matches/1238/108.json")
    meta = next(m for m in matches if m["match_id"] == 3817858)
    events = fetch_json("events/3817858.json")
    home = meta["home_team"]["home_team_name"]  # Kerala Blasters
    away = meta["away_team"]["away_team_name"]  # Chennaiyin

    payload = {
        "source": {
            "provider": "StatsBomb Open Data",
            "dataset_url": "https://github.com/statsbomb/open-data",
            "competition": meta["competition"]["competition_name"],
            "season": meta["season"]["season_name"],
            "match_id": 3817858,
            "match_date": meta["match_date"],
            "home_team": home,
            "away_team": away,
            "final_score": f"{meta['home_score']}-{meta['away_score']}",
            "pitch_standard": "StatsBomb 120x80",
        },
        "teams": {
            home: extract_team_window(events, home, home, away),
            away: extract_team_window(events, away, home, away),
        },
    }
    write_json("2-4-isl-compacidad.json", payload)


def build_2_5():
    # Caso 1: UEFA Euro 2024 — Slovenia vs. Denmark (match_id 3930162, Čerin betweenness 0.367)
    m_euro = next(m for m in fetch_json("matches/55/282.json") if m["match_id"] == 3930162)
    ev_euro = fetch_json("events/3930162.json")
    h1, a1 = m_euro["home_team"]["home_team_name"], m_euro["away_team"]["away_team_name"]

    # Caso 2: Ligue 1 2015/16 — Lorient vs. Bordeaux (match_id 3829498, Jouffre std_y 28.1)
    m_l1 = next(m for m in fetch_json("matches/7/27.json") if m["match_id"] == 3829498)
    ev_l1 = fetch_json("events/3829498.json")
    h2, a2 = m_l1["home_team"]["home_team_name"], m_l1["away_team"]["away_team_name"]

    p1 = {
        "case": {
            "id": "cuello-botella",
            "label": "Caso 1 · Cuello de botella (Euro 2024)",
            "default_team": h1,
        },
        "source": {
            "provider": "StatsBomb Open Data",
            "dataset_url": "https://github.com/statsbomb/open-data",
            "competition": m_euro["competition"]["competition_name"],
            "season": m_euro["season"]["season_name"],
            "match_id": 3930162,
            "match_date": m_euro["match_date"],
            "home_team": h1,
            "away_team": a1,
            "final_score": f"{m_euro['home_score']}-{m_euro['away_score']}",
            "pitch_standard": "StatsBomb 120x80",
        },
        "teams": {
            h1: extract_team_window(ev_euro, h1, h1, a1),
            a1: extract_team_window(ev_euro, a1, h1, a1),
        },
    }

    p2 = {
        "case": {
            "id": "falacia-centroide",
            "label": "Caso 2 · Falacia del centroide (Ligue 1)",
            "default_team": h2,
        },
        "source": {
            "provider": "StatsBomb Open Data",
            "dataset_url": "https://github.com/statsbomb/open-data",
            "competition": m_l1["competition"]["competition_name"],
            "season": m_l1["season"]["season_name"],
            "match_id": 3829498,
            "match_date": m_l1["match_date"],
            "home_team": h2,
            "away_team": a2,
            "final_score": f"{m_l1['home_score']}-{m_l1['away_score']}",
            "pitch_standard": "StatsBomb 120x80",
        },
        "teams": {
            h2: extract_team_window(ev_l1, h2, h2, a2),
            a2: extract_team_window(ev_l1, a2, h2, a2),
        },
    }

    write_json("2-5-euro-2024-svn-den.json", p1)
    write_json("2-5-ligue1-2015-lor-bdx.json", p2)


def build_2_6_metrica():
    req = urllib.request.Request(METRICA_GAME2_HOME, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=30) as res:
        raw = res.read().decode("utf-8")

    lines = raw.splitlines()
    jerseys = lines[1].split(",")
    player_cols = []
    for col_idx in range(3, len(jerseys) - 2, 2):
        num = jerseys[col_idx].strip()
        if num and num != "11":
            player_cols.append((num, col_idx))
    player_cols = player_cols[:10]
    ball_idx = len(lines[2].split(",")) - 2

    # Secuencia real verificada: frames 10655..11050 (t=426.2s..442.0s), muestreada a 5 Hz (cada 5 frames -> 80 frames)
    raw_frames = []
    reader = csv.reader(lines[3:])
    for row in reader:
        period = int(row[0])
        if period != 1:
            break
        fid = int(row[1])
        if fid < 10655:
            continue
        if fid > 11050:
            break
        if fid % 5 != 0:
            continue
        t_sec = round(float(row[2]), 2)
        pts = {}
        for num, ci in player_cols:
            # Home ataca derecha->izquierda en Period 1 -> invertir a ataque izquierda->derecha 120x80
            pts[num] = (round((1.0 - float(row[ci])) * 120.0, 2), round((1.0 - float(row[ci + 1])) * 80.0, 2))
        ball = None
        if row[ball_idx] not in ("", "NaN") and row[ball_idx + 1] not in ("", "NaN"):
            ball = {
                "x": round((1.0 - float(row[ball_idx])) * 120.0, 2),
                "y": round((1.0 - float(row[ball_idx + 1])) * 80.0, 2),
            }
        raw_frames.append((fid, t_sec, pts, ball))

    p_ids = [num for num, _ in player_cols]
    # Algoritmo EM (Bialkowski et al., 2014) con algoritmo húngaro (linear_sum_assignment) en coordenadas relativas al centroide
    all_arr = np.array([[[pts[pid][0], pts[pid][1]] for pid in p_ids] for _, _, pts, _ in raw_frames])
    centroids = all_arr.mean(axis=1, keepdims=True)
    rel_arr = all_arr - centroids

    # Inicializar plantilla con el primer fotograma relativo y refinar 6 iteraciones EM
    template = rel_arr[0].copy()
    assignments = []
    for _ in range(6):
        assignments = []
        acc = np.zeros_like(template)
        for t_idx in range(len(rel_arr)):
            cost = np.sum((rel_arr[t_idx][:, None, :] - template[None, :, :]) ** 2, axis=2)
            r_ind, c_ind = linear_sum_assignment(cost)
            assignments.append((r_ind, c_ind))
            for ri, ci in zip(r_ind, c_ind):
                acc[ci] += rel_arr[t_idx][ri]
        template = acc / len(rel_arr)

    # Acumular promedios fijos por dorsal vs roles dinámicos en coordenadas absolutas 120x80
    fixed_acc = {pid: [] for pid in p_ids}
    role_acc = {r: [] for r in range(10)}
    frames_out = []

    for idx, (fid, t_sec, pts, ball) in enumerate(raw_frames):
        r_ind, c_ind = assignments[idx]
        jersey_to_role = {p_ids[ri]: int(ci) for ri, ci in zip(r_ind, c_ind)}
        frame_pts = []
        players_out = []
        for pid in p_ids:
            x, y = pts[pid]
            rid = jersey_to_role[pid]
            fixed_acc[pid].append((x, y))
            role_acc[rid].append((x, y))
            frame_pts.append((x, y))
            players_out.append({"jersey": pid, "x": round(x, 1), "y": round(y, 1), "role": rid})

        hull_poly, hull_area = compute_convex_hull(frame_pts)
        xs = [p[0] for p in frame_pts]
        ys = [p[1] for p in frame_pts]
        frames_out.append(
            {
                "frame": fid,
                "time_s": t_sec,
                "ball": ball,
                "compactness_x": round(max(xs) - min(xs), 1),
                "spread_y": round(max(ys) - min(ys), 1),
                "hull_area_yd2": hull_area,
                "hull_polygon": hull_poly,
                "players": players_out,
            }
        )

    fixed_nodes = [
        {
            "jersey": pid,
            "x": round(statistics.mean(p[0] for p in fixed_acc[pid]), 1),
            "y": round(statistics.mean(p[1] for p in fixed_acc[pid]), 1),
            "std_y": round(statistics.stdev(p[1] for p in fixed_acc[pid]), 1),
            "highlight": pid in ("3", "5"),
        }
        for pid in p_ids
    ]

    role_nodes = [
        {
            "role": r,
            "label": f"R{r + 1}",
            "x": round(statistics.mean(p[0] for p in role_acc[r]), 1),
            "y": round(statistics.mean(p[1] for p in role_acc[r]), 1),
            "std_y": round(statistics.stdev(p[1] for p in role_acc[r]), 1),
            "highlight": r in (p_ids.index("3"), p_ids.index("5")),
        }
        for r in range(10)
    ]

    f3 = next(n for n in fixed_nodes if n["jersey"] == "3")
    f5 = next(n for n in fixed_nodes if n["jersey"] == "5")
    r3 = role_nodes[p_ids.index("3")]
    r5 = role_nodes[p_ids.index("5")]

    payload = {
        "source": {
            "provider": "Metrica Sports Open Tracking Data",
            "dataset_url": "https://github.com/metrica-sports/sample-data",
            "competition": "Metrica Sample Game 2 (25 Hz)",
            "season": "Open Tracking Sample",
            "match_id": "Sample_Game_2",
            "match_date": "Period 1 · 07:06–07:22 (t = 426.2–442.0 s)",
            "home_team": "Home (10 jugadores de campo)",
            "away_team": "Away",
            "fps_native": 25,
            "fps_exported": 5,
            "pitch_standard": "StatsBomb 120x80",
        },
        "swap_summary": {
            "jerseys": ["3", "5"],
            "fixed_gap_y": round(abs(f3["y"] - f5["y"]), 1),
            "fixed_gap_dist": round(math.hypot(f3["x"] - f5["x"], f3["y"] - f5["y"]), 1),
            "dynamic_gap_y": round(abs(r3["y"] - r5["y"]), 1),
            "dynamic_gap_dist": round(math.hypot(r3["x"] - r5["x"], r3["y"] - r5["y"]), 1),
            "fixed_3": f3,
            "fixed_5": f5,
            "role_3": r3,
            "role_5": r5,
        },
        "fixed_averages": fixed_nodes,
        "dynamic_roles": role_nodes,
        "frames": frames_out,
    }
    write_json("2-6-metrica-tracking-roles.json", payload)


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    build_2_1()
    build_2_2()
    build_2_3()
    build_2_4()
    build_2_5()
    build_2_6_metrica()
    print("\nTodos los JSON del Capítulo 2 (2.1–2.6) fueron generados en public/data/cap2-formaciones/.")


if __name__ == "__main__":
    main()
