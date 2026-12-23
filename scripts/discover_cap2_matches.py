#!/usr/bin/env python3
"""
xTactica — Paso 1: Descubrimiento programático para el Capítulo 2 completo (2.1 a 2.6).

Explora StatsBomb Open Data (competiciones masculinas distintas y no-cliché) y
Metrica Sports Open Tracking Data (25 Hz) aplicando las reglas estrictas de limpieza:
  - Excluir pases de balón parado (Corner, Free Kick, Throw-in, Goal Kick, Kick Off) e incompletos.
  - Ventana limpia por equipo: [0, min(primera sustitución, primer Tactical Shift)).
  - Registrar score_in_window para controlar Game State.
  - Prohibido Argentina vs. Francia (2022), finales obvias o Barcelona/Real Madrid.

Uso:
    python3 scripts/discover_cap2_matches.py
"""

from collections import Counter, deque
from concurrent.futures import ThreadPoolExecutor
import csv
import io
import json
import math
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
USER_AGENT = "xTacticaCap2Discovery/2.0 (https://github.com/xtactica; static-notebook-build)"

SET_PIECE_PASS_TYPES = {"Corner", "Free Kick", "Throw-in", "Goal Kick", "Kick Off"}
DEF_TYPES_ALL = {"Pressure", "Duel", "Interception", "Block"}
EXCLUDED_TEAMS = {"Barcelona", "Real Madrid"}


def fetch_json(rel_path: str):
    req = urllib.request.Request(f"{SB_BASE}/{rel_path}", headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=25) as res:
        return json.loads(res.read().decode("utf-8"))


def fetch_starting_xi_fast(match_id: int) -> list[tuple[str, str]]:
    """Lee solo los primeros ~16 KB del JSON de eventos vía HTTP Range para extraer ambos Starting XI."""
    req = urllib.request.Request(
        f"{SB_BASE}/events/{match_id}.json",
        headers={"User-Agent": USER_AGENT, "Range": "bytes=0-18431"},
    )
    with urllib.request.urlopen(req, timeout=20) as res:
        chunk = res.read().decode("utf-8", errors="ignore")

    teams = re.findall(r'"team"\s*:\s*\{\s*"id"\s*:\s*\d+\s*,\s*"name"\s*:\s*"([^"]+)"', chunk)
    forms = re.findall(r'"formation"\s*:\s*(\d+)', chunk)
    out = []
    for tm, fm in zip(teams[:2], forms[:2]):
        out.append((tm, "-".join(list(fm))))
    return out


def convex_hull_area(pts: list[tuple[float, float]]) -> float:
    unique = sorted(set((round(x, 2), round(y, 2)) for x, y in pts))
    if len(unique) < 3:
        return 0.0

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
    return round(abs(area) / 2.0, 1)


def compute_betweenness(node_ids: list[int], edges: list[tuple[int, int, int]]) -> dict[int, float]:
    adj = {nid: [] for nid in node_ids}
    for a, b, _ in edges:
        if a in adj and b in adj:
            adj[a].append(b)
            adj[b].append(a)
    cb = {nid: 0.0 for nid in node_ids}
    n = len(node_ids)
    if n < 3:
        return cb
    for s in node_ids:
        stack = []
        pred = {v: [] for v in node_ids}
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
        delta = {v: 0.0 for v in node_ids}
        while stack:
            w = stack.pop()
            for v in pred[w]:
                if sigma[w] > 0:
                    delta[v] += (sigma[v] / sigma[w]) * (1.0 + delta[w])
            if w != s:
                cb[w] += delta[w]
    scale = (n - 1) * (n - 2)
    return {nid: round(val / scale, 3) for nid, val in cb.items()}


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


def filter_eligible(matches: list[dict]) -> list[dict]:
    out = []
    for m in matches:
        stage = (m.get("competition_stage") or {}).get("name", "")
        h = m["home_team"]["home_team_name"]
        a = m["away_team"]["away_team_name"]
        if "Final" in stage and not any(k in stage for k in ("Semi", "Quarter", "16")):
            continue
        if h in EXCLUDED_TEAMS or a in EXCLUDED_TEAMS:
            continue
        if {h, a} == {"Argentina", "France"}:
            continue
        out.append(m)
    return out


def analyze_team_window(events: list[dict], team: str, home: str, away: str):
    xi = [e for e in events if e.get("type", {}).get("name") == "Starting XI" and e.get("team", {}).get("name") == team]
    if not xi:
        return None
    tact = xi[0]["tactics"]
    form = "-".join(list(str(tact["formation"])))
    pos_map = {p["player"]["id"]: (p["player"]["name"], p["position"]["name"]) for p in tact["lineup"]}

    subs = [e["minute"] for e in events if e.get("type", {}).get("name") == "Substitution" and e.get("team", {}).get("name") == team and e.get("period", 1) < 5]
    shifts = [
        (e["minute"], "-".join(list(str(e.get("tactics", {}).get("formation", "")))))
        for e in events
        if e.get("type", {}).get("name") == "Tactical Shift"
        and e.get("team", {}).get("name") == team
        and e.get("period", 1) < 5
    ]
    first_sub = min(subs) if subs else 90
    first_shift = shifts[0][0] if shifts else 90
    cutoff = min(first_sub, first_shift)
    if cutoff < 35:
        return None

    p_locs = {pid: [] for pid in pos_map}
    d_locs = {pid: [] for pid in pos_map}
    edges = {}
    central_passes = 0
    total_passes = 0

    for ev in events:
        if ev.get("period", 1) >= 5 or ev.get("minute", 0) >= cutoff or ev.get("team", {}).get("name") != team:
            continue
        pid = ev.get("player", {}).get("id")
        loc = ev.get("location")
        if pid not in pos_map or not loc or len(loc) < 2:
            continue
        x, y = float(loc[0]), float(loc[1])
        tname = ev["type"]["name"]
        if tname == "Pass":
            pi = ev.get("pass", {})
            if pi.get("outcome") is not None:
                continue
            if pi.get("type", {}).get("name") in SET_PIECE_PASS_TYPES:
                continue
            p_locs[pid].append((x, y))
            total_passes += 1
            if 18.0 <= y <= 62.0:
                central_passes += 1
            rid = pi.get("recipient", {}).get("id")
            if rid in pos_map and rid != pid:
                pair = tuple(sorted((pid, rid)))
                edges[pair] = edges.get(pair, 0) + 1
        elif tname in DEF_TYPES_ALL:
            if tname == "Duel" and ev.get("duel", {}).get("type", {}).get("name") != "Tackle":
                continue
            d_locs[pid].append((x, y))

    if total_passes < 110:
        return None

    outfield_p = []
    outfield_d = []
    def_line_xs = []
    max_shift_player = (0.0, "", "", 0.0, 0.0, 0)
    max_std_y_player = (0.0, "", "", 0.0, 0.0, 0)
    valid_ids = [pid for pid, pts in p_locs.items() if len(pts) > 0]
    edge_list = [(a, b, c) for (a, b), c in edges.items() if a in valid_ids and b in valid_ids and c >= 3]
    btw = compute_betweenness(valid_ids, edge_list)
    deg = {pid: 0 for pid in valid_ids}
    for a, b, _ in edge_list:
        deg[a] += 1
        deg[b] += 1

    best_btw = (0.0, "", "", 0, 0)
    for pid in valid_ids:
        name, pos = pos_map[pid]
        ps = p_locs[pid]
        ds = d_locs[pid]
        ax = statistics.mean([p[0] for p in ps])
        ay = statistics.mean([p[1] for p in ps])
        my = statistics.median([p[1] for p in ps])
        sy = statistics.stdev([p[1] for p in ps]) if len(ps) > 1 else 0.0

        if pos != "Goalkeeper":
            outfield_p.append((ax, ay))
            if any(k in pos for k in ("Center Back", "Left Back", "Right Back")):
                def_line_xs.append(ax)
            if len(ps) >= 12 and sy > max_std_y_player[0]:
                max_std_y_player = (round(sy, 1), name, pos, round(ay, 1), round(my, 1), len(ps))
            if btw[pid] > best_btw[0] and any(k in pos for k in ("Midfield", "Back")):
                best_btw = (btw[pid], name, pos, deg[pid], len(ps))
            if len(ds) >= 8:
                dx = statistics.mean([p[0] for p in ds])
                dy = statistics.mean([p[1] for p in ds])
                outfield_d.append((dx, dy))
                gap = abs(ax - dx)
                if gap > max_shift_player[0]:
                    max_shift_player = (round(gap, 1), name, pos, round(ax, 1), round(dx, 1), len(ds))
            elif len(ds) >= 3:
                outfield_d.append((statistics.mean([p[0] for p in ds]), statistics.mean([p[1] for p in ds])))

    if len(outfield_p) < 9:
        return None

    all_def_x = [p[0] for pts in d_locs.values() for p in pts]
    all_pass_x = [p[0] for pts in p_locs.values() for p in pts]
    if len(all_def_x) < 25:
        return None

    xs_sorted = sorted(p[0] for p in outfield_p)
    v_comp = round(xs_sorted[-1] - xs_sorted[0], 1)
    v_comp_trimmed = round(xs_sorted[-2] - xs_sorted[0], 1) if len(xs_sorted) >= 3 else v_comp
    h_spread = round(max(p[1] for p in outfield_p) - min(p[1] for p in outfield_p), 1)
    hull_p = convex_hull_area(outfield_p)
    hull_d = convex_hull_area(outfield_d) if len(outfield_d) >= 5 else 0.0

    return {
        "team": team,
        "form": form,
        "window": f"0-{cutoff}",
        "cutoff": cutoff,
        "score": score_between(events, home, away, 0, cutoff),
        "passes": total_passes,
        "defs": len(all_def_x),
        "central_pct": round(100.0 * central_passes / total_passes, 1),
        "pass_x": round(statistics.mean(all_pass_x), 1),
        "def_x": round(statistics.mean(all_def_x), 1),
        "def_line_x": round(statistics.mean(def_line_xs), 1) if def_line_xs else 0.0,
        "v_comp": v_comp,
        "v_comp_trimmed": v_comp_trimmed,
        "h_spread": h_spread,
        "hull_p": hull_p,
        "hull_d": hull_d,
        "max_shift_player": max_shift_player,
        "max_std_y_player": max_std_y_player,
        "best_btw": best_btw,
        "shifts": shifts,
    }


def discover_2_1_serie_a():
    print("\n================ 2.1 · SERIE A 2015/16 (TEMPORADA COMPLETA) ================")
    matches = fetch_json("matches/12/27.json")
    print(f"Total partidos Serie A 2015/16: {len(matches)}")

    counts = Counter()
    team_form_matches = {}

    def job(m):
        try:
            pairs = fetch_starting_xi_fast(m["match_id"])
            return (m, pairs)
        except Exception:
            return (m, [])

    with ThreadPoolExecutor(max_workers=20) as ex:
        for m, pairs in ex.map(job, matches):
            for tm, fm in pairs:
                counts[fm] += 1
                team_form_matches.setdefault(fm, []).append((m, tm))

    print(f"Registros Starting XI: {sum(counts.values())} | Códigos únicos: {len(counts)}")
    print("Top 8 formaciones:", counts.most_common(8))

    # Contrastar 2 equipos con el código más frecuente (ej. 4-3-3 o 3-5-2 o 4-2-3-1)
    top_code = counts.most_common(1)[0][0]
    sample_pool = [x for x in team_form_matches[top_code] if x[0]["home_team"]["home_team_name"] not in EXCLUDED_TEAMS]
    step = max(1, len(sample_pool) // 24)
    sampled = sample_pool[::step][:24]

    ev_cache = {}
    def eval_pair(item):
        m, tm = item
        mid = m["match_id"]
        if mid not in ev_cache:
            ev_cache[mid] = fetch_json(f"events/{mid}.json")
        r = analyze_team_window(ev_cache[mid], tm, m["home_team"]["home_team_name"], m["away_team"]["away_team_name"])
        if r and r["form"] == top_code:
            return (m, r)
        return None

    rows = []
    with ThreadPoolExecutor(max_workers=8) as ex:
        for res in ex.map(eval_pair, sampled):
            if res:
                rows.append(res)

    rows.sort(key=lambda x: x[1]["def_x"])
    print(f"\nContraste 'Misma etiqueta ({top_code}), distinto fútbol' (extremos en altura defensiva / amplitud):")
    for label, pair in [("Bloque más bajo", rows[:3]), ("Bloque más alto", rows[-3:])]:
        print(f"  -- {label} --")
        for m, r in pair:
            print(
                f"    mid={m['match_id']} | {m['match_date']} | {m['home_team']['home_team_name']} vs. {m['away_team']['away_team_name']} | "
                f"TEAM={r['team']} ({r['form']}) | win={r['window']}' ({r['score']}) | "
                f"pos_x={r['pass_x']} def_x={r['def_x']} | Δy={r['h_spread']} | central={r['central_pct']}%"
            )


def discover_2_2_bundesliga24():
    print("\n================ 2.2 · 1. BUNDESLIGA 2023/24 (CON BALÓN VS. SIN BALÓN) ================")
    matches = filter_eligible(fetch_json("matches/9/281.json"))
    step = max(1, len(matches) // 16)
    sampled = matches[::step][:16]

    def job(m):
        ev = fetch_json(f"events/{m['match_id']}.json")
        out = []
        for tm in (m["home_team"]["home_team_name"], m["away_team"]["away_team_name"]):
            r = analyze_team_window(ev, tm, m["home_team"]["home_team_name"], m["away_team"]["away_team_name"])
            if r and r["max_shift_player"][0] >= 12.0:
                out.append((m, r))
        return out

    found = []
    with ThreadPoolExecutor(max_workers=8) as ex:
        for chunk in ex.map(job, sampled):
            found.extend(chunk)

    found.sort(key=lambda x: -(x[1]["max_shift_player"][0] + abs(x[1]["pass_x"] - x[1]["def_x"])))
    for m, r in found[:5]:
        gap = round(r["pass_x"] - r["def_x"], 1)
        print(
            f"  mid={m['match_id']} | {m['match_date']} | {m['home_team']['home_team_name']} vs. {m['away_team']['away_team_name']} | "
            f"TEAM={r['team']} ({r['form']}) | win={r['window']}' ({r['score']}) | "
            f"pos_x={r['pass_x']} vs def_x={r['def_x']} (Δ={gap:+.1f}) | top_mover={r['max_shift_player']}"
        )


def discover_2_3_tactical_shifts():
    print("\n================ 2.3 · COPA AMÉRICA 2024 & AFCON 2023 (TACTICAL SHIFTS) ================")
    pool = []
    for cid, sid, lim in [(223, 282, 22), (1267, 107, 22)]:
        ms = filter_eligible(fetch_json(f"matches/{cid}/{sid}.json"))
        step = max(1, len(ms) // lim)
        pool.extend(ms[::step][:lim])

    def job(m):
        ev = fetch_json(f"events/{m['match_id']}.json")
        home = m["home_team"]["home_team_name"]
        away = m["away_team"]["away_team_name"]
        hits = []
        for team in (home, away):
            xi = [e for e in ev if e.get("type", {}).get("name") == "Starting XI" and e.get("team", {}).get("name") == team]
            if not xi:
                continue
            f0 = "-".join(list(str(xi[0]["tactics"]["formation"])))
            shifts = [
                (int(e["minute"]), "-".join(list(str(e["tactics"]["formation"]))))
                for e in ev
                if e.get("type", {}).get("name") == "Tactical Shift"
                and e.get("team", {}).get("name") == team
                and e.get("period", 1) < 5
            ]
            for smin, f1 in shifts:
                if 20 <= smin <= 65 and f1 != f0:
                    # Comprobar ventana limpia post-shift >= 20 min antes de siguiente shift
                    next_shifts = [m2 for m2, _ in shifts if m2 > smin]
                    end_post = min(next_shifts) if next_shifts else 90
                    if end_post - smin >= 20:
                        sc_pre = score_between(ev, home, away, 0, smin)
                        sc_post = score_between(ev, home, away, 0, end_post)
                        hits.append((m, team, f0, f1, smin, end_post, sc_pre, sc_post))
                        break
        return hits

    hits = []
    with ThreadPoolExecutor(max_workers=8) as ex:
        for h in ex.map(job, pool):
            hits.extend(h)

    hits.sort(key=lambda x: -min(x[4], x[5] - x[4]))
    for m, team, f0, f1, smin, end_post, sc_pre, sc_post in hits[:6]:
        print(
            f"  {m['competition']['competition_name']} ({m['season']['season_name']}) | {m['match_date']} | mid={m['match_id']} | "
            f"{m['home_team']['home_team_name']} vs. {m['away_team']['away_team_name']} | "
            f"TEAM={team}: {f0} -> {f1} al min {smin}' | pre 0-{smin}' ({sc_pre}) / post {smin}-{end_post}' ({sc_post})"
        )


def discover_2_4_compactness():
    print("\n================ 2.4 · INDIAN SUPER LEAGUE 2021/22 (COMPACIDAD Y CONVEX HULL) ================")
    matches = filter_eligible(fetch_json("matches/1238/108.json"))
    step = max(1, len(matches) // 24)
    sampled = matches[::step][:24]

    def job(m):
        ev = fetch_json(f"events/{m['match_id']}.json")
        home = m["home_team"]["home_team_name"]
        away = m["away_team"]["away_team_name"]
        r1 = analyze_team_window(ev, home, home, away)
        r2 = analyze_team_window(ev, away, home, away)
        if r1 and r2:
            contrast = abs(r1["def_x"] - r2["def_x"]) + abs(r1["hull_p"] - r2["hull_p"]) / 100.0
            return (contrast, m, r1, r2)
        return None

    pairs = []
    with ThreadPoolExecutor(max_workers=8) as ex:
        for res in ex.map(job, sampled):
            if res:
                pairs.append(res)

    pairs.sort(key=lambda x: -x[0])
    for score, m, r1, r2 in pairs[:5]:
        print(
            f"  mid={m['match_id']} | {m['match_date']} | {r1['team']} ({r1['form']}, {r1['window']}', {r1['score']}) "
            f"[def_x={r1['def_x']}, def_line={r1['def_line_x']}, Δx={r1['v_comp']} (rec {r1['v_comp_trimmed']}), Δy={r1['h_spread']}, hull_p={r1['hull_p']}, hull_d={r1['hull_d']}] "
            f"VS {r2['team']} ({r2['form']}, {r2['window']}') "
            f"[def_x={r2['def_x']}, def_line={r2['def_line_x']}, Δx={r2['v_comp']} (rec {r2['v_comp_trimmed']}), Δy={r2['h_spread']}, hull_p={r2['hull_p']}, hull_d={r2['hull_d']}]"
        )


def discover_2_5_graphs_and_centroid():
    print("\n================ 2.5 · LIGUE 1 2015/16 & UEFA EURO 2024 (GRAFOS Y FALACIA DEL CENTROIDE) ================")
    pool = []
    for cid, sid, lim in [(7, 27, 14), (55, 282, 16)]:
        ms = filter_eligible(fetch_json(f"matches/{cid}/{sid}.json"))
        step = max(1, len(ms) // lim)
        pool.extend(ms[::step][:lim])

    def job(m):
        ev = fetch_json(f"events/{m['match_id']}.json")
        out = []
        for tm in (m["home_team"]["home_team_name"], m["away_team"]["away_team_name"]):
            r = analyze_team_window(ev, tm, m["home_team"]["home_team_name"], m["away_team"]["away_team_name"])
            if r:
                out.append((m, r))
        return out

    rows = []
    with ThreadPoolExecutor(max_workers=8) as ex:
        for chunk in ex.map(job, pool):
            rows.extend(chunk)

    print("  -- Top Caso 1: Cuello de botella estructural (Betweenness) --")
    for m, r in sorted(rows, key=lambda x: -x[1]["best_btw"][0])[:4]:
        print(
            f"    {m['competition']['competition_name']} ({m['season']['season_name']}) | {m['match_date']} | mid={m['match_id']} | "
            f"{m['home_team']['home_team_name']} vs. {m['away_team']['away_team_name']} | TEAM={r['team']} ({r['form']}, {r['window']}', {r['score']}) | "
            f"hub={r['best_btw']} | passes={r['passes']}"
        )

    print("  -- Top Caso 2: Falacia del centroide (pico alto de σ_y con >=12 pases) --")
    for m, r in sorted(rows, key=lambda x: -x[1]["max_std_y_player"][0])[:4]:
        print(
            f"    {m['competition']['competition_name']} ({m['season']['season_name']}) | {m['match_date']} | mid={m['match_id']} | "
            f"{m['home_team']['home_team_name']} vs. {m['away_team']['away_team_name']} | TEAM={r['team']} ({r['form']}, {r['window']}', {r['score']}) | "
            f"outlier_std_y={r['max_std_y_player']} | passes={r['passes']}"
        )


def discover_2_6_metrica_tracking():
    print("\n================ 2.6 · METRICA SPORTS SAMPLE_GAME_2 (TRACKING 25 HZ) ================")
    req = urllib.request.Request(METRICA_GAME2_HOME, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=30) as res:
        raw = res.read().decode("utf-8")

    lines = raw.splitlines()
    jerseys = lines[1].split(",")
    # Identificar columnas de los 10 jugadores de campo titulares (excluir arquero Player11)
    player_cols = []
    for col_idx in range(3, len(jerseys) - 2, 2):
        num = jerseys[col_idx].strip()
        if num and num != "11":
            player_cols.append((num, col_idx))

    # Muestrear a 5 Hz (cada 5 fotogramas) sobre el primer tiempo para detectar un intercambio lateral nítido
    frames = []
    reader = csv.reader(lines[3:])
    for row in reader:
        if int(row[0]) != 1:
            break
        frame_id = int(row[1])
        if frame_id % 5 != 0:
            continue
        t_sec = float(row[2])
        pts = {}
        valid = True
        for num, ci in player_cols[:10]:
            xs, ys = row[ci], row[ci + 1]
            if xs in ("", "NaN") or ys in ("", "NaN"):
                valid = False
                break
            # Normalización Metrica [0,1]x[0,1] -> StatsBomb 120x80 (en 1.er tiempo Home ataca derecha->izquierda, invertir para izquierda->derecha)
            x_sb = (1.0 - float(xs)) * 120.0
            y_sb = (1.0 - float(ys)) * 80.0
            pts[num] = (x_sb, y_sb)
        if valid and len(pts) == 10:
            frames.append((frame_id, t_sec, pts))

    print(f"Fotogramas limpios 1.er tiempo muestreados a 5 Hz: {len(frames)}")
    # Buscar ventana de 16 s (80 frames a 5 Hz) donde un par de jugadores intercambie claramente su eje y (cruce real)
    best = None
    win = 80
    for start in range(0, len(frames) - win, 10):
        seg = frames[start : start + win]
        p_ids = list(seg[0][2].keys())
        # Verificar pares que cruzan y se separan al menos 15 yd en sentido opuesto
        for i in range(len(p_ids)):
            for j in range(i + 1, len(p_ids)):
                a, b = p_ids[i], p_ids[j]
                y_a0 = statistics.mean(f[2][a][1] for f in seg[:10])
                y_b0 = statistics.mean(f[2][b][1] for f in seg[:10])
                y_a1 = statistics.mean(f[2][a][1] for f in seg[-10:])
                y_b1 = statistics.mean(f[2][b][1] for f in seg[-10:])
                # Cruce real: signo opuesto de (y_a - y_b) al inicio vs final y gran desplazamiento
                if (y_a0 - y_b0) * (y_a1 - y_b1) < 0:
                    swap_mag = min(abs(y_a0 - y_b0), abs(y_a1 - y_b1)) + abs(y_a1 - y_a0) * 0.35 + abs(y_b1 - y_b0) * 0.35
                    if best is None or swap_mag > best[0]:
                        best = (swap_mag, start, a, b, y_a0, y_b0, y_a1, y_b1)

    if best:
        mag, start, a, b, ya0, yb0, ya1, yb1 = best
        seg = frames[start : start + win]
        p_ids = list(seg[0][2].keys())
        # Probar algoritmo húngaro (linear_sum_assignment) frente a promedio fijo
        template = np.array([seg[0][2][pid] for pid in p_ids])
        role_acc = [[] for _ in range(10)]
        for _, _, pts in seg:
            arr = np.array([pts[pid] for pid in p_ids])
            c_mat = np.sum((arr[:, None, :] - template[None, :, :]) ** 2, axis=2)
            row_ind, col_ind = linear_sum_assignment(c_mat)
            for r_i, c_i in zip(row_ind, col_ind):
                role_acc[c_i].append(arr[r_i])
        fixed_a_y = statistics.mean(f[2][a][1] for f in seg)
        fixed_b_y = statistics.mean(f[2][b][1] for f in seg)
        ia, ib = p_ids.index(a), p_ids.index(b)
        dyn_a_y = float(np.mean([p[1] for p in role_acc[ia]]))
        dyn_b_y = float(np.mean([p[1] for p in role_acc[ib]]))
        print(
            f"  Secuencia real hallada: t={seg[0][1]:.1f}s -> {seg[-1][1]:.1f}s (frames {seg[0][0]}-{seg[-1][0]}) | "
            f"Intercambio Dorsal #{a} (y: {ya0:.1f}->{ya1:.1f}) <-> Dorsal #{b} (y: {yb0:.1f}->{yb1:.1f})"
        )
        print(
            f"  Colapso promedio fijo: |y_#{a} - y_#{b}| = {abs(fixed_a_y - fixed_b_y):.1f} yd "
            f"(y={fixed_a_y:.1f} vs {fixed_b_y:.1f}) | "
            f"Separación algoritmo húngaro: |y_rolA - y_rolB| = {abs(dyn_a_y - dyn_b_y):.1f} yd "
            f"(y={dyn_a_y:.1f} vs {dyn_b_y:.1f})"
        )


def main():
    discover_2_1_serie_a()
    discover_2_2_bundesliga24()
    discover_2_3_tactical_shifts()
    discover_2_4_compactness()
    discover_2_5_graphs_and_centroid()
    discover_2_6_metrica_tracking()


if __name__ == "__main__":
    main()
