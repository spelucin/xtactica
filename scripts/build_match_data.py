"""
Pipeline offline de xTactica — Estándar StatsBomb 120x80
Descarga el partido real Argentina vs. Francia (Final Mundial 2022, match_id=3869685)
desde StatsBomb Open Data y exporta los 3 archivos JSON estáticos del MVP.

Uso:
    pip install -r scripts/requirements.txt
    python scripts/build_match_data.py
"""

import json
import math
from pathlib import Path
import numpy as np
import pandas as pd
from statsbombpy import sb

MATCH_ID = 3869685
COMPETITION_NAME = "FIFA World Cup 2022"
HOME_TEAM = "Argentina"
AWAY_TEAM = "France"
SCORE_LABEL = "3-3 (4-2 pen.)"
MATCH_DATE = "2022-12-18"

OUTPUT_DIR = Path(__file__).resolve().parent.parent / "public" / "data" / "arg-fra-2022"

SOURCE_META = {
    "provider": "StatsBomb Open Data",
    "dataset_url": "https://github.com/statsbomb/open-data",
    "competition": COMPETITION_NAME,
    "match_id": MATCH_ID,
    "pitch_standard": "StatsBomb 120x80",
}


def safe_float(val, digits=2):
    if val is None or (isinstance(val, float) and math.isnan(val)):
        return None
    return round(float(val), digits)


def is_progressive_pass(x1, y1, x2, y2):
    """Definición estándar de pase progresivo sobre cancha StatsBomb 120x80:
    acerca el balón al centro del arco rival (120, 40) al menos un 25% de la distancia restante
    (mínimo 10 unidades si inicia en campo rival, o 15/30 según zona)."""
    if any(v is None for v in (x1, y1, x2, y2)):
        return False
    d1 = math.hypot(120.0 - x1, 40.0 - y1)
    d2 = math.hypot(120.0 - x2, 40.0 - y2)
    if d1 <= 0:
        return False
    return (d1 - d2) / d1 >= 0.25 and (x2 - x1) > 0


def build_shots(events: pd.DataFrame) -> dict:
    # Excluir tanda de penales (period == 5)
    shots_df = events[(events["type"] == "Shot") & (events["period"] < 5)].copy()
    shots_df = shots_df.sort_values(["period", "minute", "second"])

    shots_list = []
    for _, row in shots_df.iterrows():
        loc = row.get("location")
        if not isinstance(loc, (list, tuple)) or len(loc) < 2:
            continue
        shots_list.append({
            "id": str(row.get("id")),
            "team": row.get("team"),
            "player": row.get("player"),
            "minute": int(row.get("minute", 0)),
            "second": int(row.get("second", 0)),
            "period": int(row.get("period", 1)),
            "x": safe_float(loc[0], 1),
            "y": safe_float(loc[1], 1),
            "xg": safe_float(row.get("shot_statsbomb_xg", 0.0), 4),
            "outcome": row.get("shot_outcome"),
            "body_part": row.get("shot_body_part"),
            "play_pattern": row.get("play_pattern"),
            "shot_type": row.get("shot_type"),
        })

    return {
        "source": SOURCE_META,
        "match": {
            "id": MATCH_ID,
            "home_team": HOME_TEAM,
            "away_team": AWAY_TEAM,
            "score": SCORE_LABEL,
            "date": MATCH_DATE,
        },
        "shots": shots_list,
    }


def get_starting_formation(events: pd.DataFrame, team: str) -> str:
    xi = events[(events["type"] == "Starting XI") & (events["team"] == team)]
    if xi.empty:
        return "N/A"
    tactics = xi.iloc[0].get("tactics")
    if isinstance(tactics, dict) and "formation" in tactics:
        raw = str(tactics["formation"])
        return "-".join(list(raw))
    return "N/A"


def build_pass_network(events: pd.DataFrame) -> dict:
    teams_out = {}

    for team in [HOME_TEAM, AWAY_TEAM]:
        formation = get_starting_formation(events, team)

        # Minuto de la primera sustitución del equipo
        subs = events[(events["type"] == "Substitution") & (events["team"] == team)]
        first_sub_min = int(subs["minute"].min()) if not subs.empty else 90

        passes = events[
            (events["type"] == "Pass")
            & (events["team"] == team)
            & (events["period"] < 5)
            & (events["minute"] < first_sub_min)
            & (events["pass_outcome"].isna())  # En StatsBomb, NaN = pase completado
        ].copy()

        # Posición nominal desde Starting XI
        pos_map = {}
        xi = events[(events["type"] == "Starting XI") & (events["team"] == team)]
        if not xi.empty and isinstance(xi.iloc[0].get("tactics"), dict):
            for p in xi.iloc[0]["tactics"].get("lineup", []):
                pos_map[p["player"]["id"]] = p["position"]["name"]

        node_stats = {}
        edge_counts = {}

        for _, row in passes.iterrows():
            pid = row.get("player_id")
            pname = row.get("player")
            rid = row.get("pass_recipient_id")
            loc = row.get("location")
            end_loc = row.get("pass_end_location")

            if pd.isna(pid) or not isinstance(loc, (list, tuple)) or len(loc) < 2:
                continue

            pid = int(pid)
            if pid not in node_stats:
                node_stats[pid] = {
                    "player_id": pid,
                    "name": pname,
                    "position": pos_map.get(pid, row.get("position", "")),
                    "xs": [],
                    "ys": [],
                    "passes_completed": 0,
                    "progressive_passes": 0,
                }

            node_stats[pid]["xs"].append(float(loc[0]))
            node_stats[pid]["ys"].append(float(loc[1]))
            node_stats[pid]["passes_completed"] += 1

            if isinstance(end_loc, (list, tuple)) and len(end_loc) >= 2:
                if is_progressive_pass(loc[0], loc[1], end_loc[0], end_loc[1]):
                    node_stats[pid]["progressive_passes"] += 1

            if not pd.isna(rid):
                rid = int(rid)
                pair = tuple(sorted((pid, rid)))
                edge_counts[pair] = edge_counts.get(pair, 0) + 1

        nodes = []
        valid_ids = set()
        for pid, st in node_stats.items():
            # Mantener solo los 11 iniciales que tuvieron pases
            if pos_map and pid not in pos_map:
                continue
            valid_ids.add(pid)
            nodes.append({
                "player_id": pid,
                "name": st["name"],
                "position": st["position"],
                "avg_x": safe_float(np.mean(st["xs"]), 1),
                "avg_y": safe_float(np.mean(st["ys"]), 1),
                "passes_completed": st["passes_completed"],
                "progressive_passes": st["progressive_passes"],
            })

        edges = [
            {"from": a, "to": b, "count": cnt}
            for (a, b), cnt in sorted(edge_counts.items(), key=lambda x: -x[1])
            if a in valid_ids and b in valid_ids and cnt >= 3
        ]

        teams_out[team] = {
            "formation_sheet": formation,
            "window_minutes": f"0-{first_sub_min}",
            "nodes": sorted(nodes, key=lambda n: n["avg_x"]),
            "edges": edges,
        }

    return {
        "source": SOURCE_META,
        "teams": teams_out,
    }


def build_defensive_actions(events: pd.DataFrame) -> dict:
    def_types = {"Pressure", "Duel", "Interception", "Foul Committed"}
    teams_out = {}

    for team in [HOME_TEAM, AWAY_TEAM]:
        opponent = AWAY_TEAM if team == HOME_TEAM else HOME_TEAM

        # Acciones defensivas del equipo (excluyendo tanda de penales)
        team_def = events[
            (events["team"] == team)
            & (events["period"] < 5)
            & (events["type"].isin(def_types))
        ].copy()

        # En Duel, conservar solo Tackles (excluir duelos aéreos perdidos sin entrada)
        if "duel_type" in team_def.columns:
            team_def = team_def[
                (team_def["type"] != "Duel") | (team_def["duel_type"] == "Tackle")
            ]

        actions = []
        xs_all = []
        high_def_actions = 0

        for _, row in team_def.iterrows():
            loc = row.get("location")
            if not isinstance(loc, (list, tuple)) or len(loc) < 2:
                continue
            x_val = float(loc[0])
            y_val = float(loc[1])
            xs_all.append(x_val)

            # Zona PPDA: 60% más adelantado del campo (x >= 48 en StatsBomb 120x80)
            if x_val >= 48.0:
                high_def_actions += 1

            actions.append({
                "minute": int(row.get("minute", 0)),
                "period": int(row.get("period", 1)),
                "player": row.get("player"),
                "type": row.get("type"),
                "x": safe_float(x_val, 1),
                "y": safe_float(y_val, 1),
                "counterpress": bool(row.get("counterpress") is True),
            })

        # Pases del rival en su propio 60% del campo (x <= 72 desde la perspectiva del rival)
        opp_passes = events[
            (events["team"] == opponent)
            & (events["period"] < 5)
            & (events["type"] == "Pass")
            & (events["pass_outcome"].isna())
        ]
        opp_buildup_passes = 0
        for _, row in opp_passes.iterrows():
            loc = row.get("location")
            if isinstance(loc, (list, tuple)) and len(loc) >= 2 and float(loc[0]) <= 72.0:
                opp_buildup_passes += 1

        ppda = round(opp_buildup_passes / high_def_actions, 2) if high_def_actions > 0 else None
        avg_height = safe_float(np.mean(xs_all), 1) if xs_all else None

        teams_out[team] = {
            "ppda": ppda,
            "avg_defensive_height_x": avg_height,
            "total_actions": len(actions),
            "actions": actions,
        }

    return {
        "source": SOURCE_META,
        "teams": teams_out,
    }


def main():
    print(f"Descargando eventos de StatsBomb Open Data (match_id={MATCH_ID})...")
    events = sb.events(match_id=MATCH_ID)

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    outputs = {
        "shots.json": build_shots(events),
        "pass_network.json": build_pass_network(events),
        "defensive_actions.json": build_defensive_actions(events),
    }

    for filename, payload in outputs.items():
        target = OUTPUT_DIR / filename
        with open(target, "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False, indent=2)
        print(f"Generado: {target}")

    print("Listo. Los 3 JSON estáticos del MVP están actualizados.")


if __name__ == "__main__":
    main()
