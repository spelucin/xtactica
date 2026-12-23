#!/usr/bin/env python3
"""
xTactica — Paso 2 Capítulo 3: Pipeline completo de Heatmaps KDE (30×20 en 120×80),
Radar Charts de percentiles reales (6 ejes por posición) y Scatter de grupos de pares.

Exporta dos JSON estáticos en `public/data/cap3-roles/`:
  1. `roles_dossier.json`     — 18 perfiles reales con KDE on_ball/off_ball, percentiles y ficha 4 capas.
  2. `role_scatter_pool.json` — nube real completa de pares (>= 270 min) por posición nominal.

Uso:
    python3 scripts/build_cap3_roles.py
"""

from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor, as_completed
import json
import math
from pathlib import Path
import statistics
import urllib.request

import numpy as np
from scipy.ndimage import gaussian_filter
from scipy.stats import percentileofscore

SB_BASE = "https://raw.githubusercontent.com/statsbomb/open-data/master/data"
USER_AGENT = "xTacticaCap3Builder/1.0 (https://github.com/xtactica; static-notebook-build)"

ROOT = Path(__file__).resolve().parent.parent
CACHE_DIR = ROOT / ".cache" / "statsbomb"
OUT_DIR = ROOT / "public" / "data" / "cap3-roles"
OUT_DIR.mkdir(parents=True, exist_ok=True)
(CACHE_DIR / "matches").mkdir(parents=True, exist_ok=True)
(CACHE_DIR / "events").mkdir(parents=True, exist_ok=True)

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

# Mapeo canónico de las 25 posiciones StatsBomb hacia 6 grupos nominales
STATSBOMB_TO_GROUP = {
    "Goalkeeper": "GK",
    "Center Back": "CB",
    "Left Center Back": "CB",
    "Right Center Back": "CB",
    "Left Back": "FB",
    "Right Back": "FB",
    "Left Wing Back": "FB",
    "Right Wing Back": "FB",
    "Center Defensive Midfield": "MF",
    "Left Defensive Midfield": "MF",
    "Right Defensive Midfield": "MF",
    "Center Midfield": "MF",
    "Left Center Midfield": "MF",
    "Right Center Midfield": "MF",
    "Center Attacking Midfield": "MF",
    "Left Attacking Midfield": "MF",
    "Right Attacking Midfield": "MF",
    "Left Wing": "W",
    "Right Wing": "W",
    "Left Midfield": "W",
    "Right Midfield": "W",
    "Center Forward": "ST",
    "Left Center Forward": "ST",
    "Right Center Forward": "ST",
    "Secondary Striker": "ST",
}

# Competiciones del pool real de pares (8 competiciones 100% masculinas; 424 partidos totales)
PEER_POOL_SPECS = [
    {"comp": "FIFA World Cup", "season": "2022", "team_filter": None, "label": "Mundial 2022"},
    {"comp": "African Cup of Nations", "season": "2023", "team_filter": None, "label": "AFCON 2023"},
    {"comp": "Copa America", "season": "2024", "team_filter": None, "label": "Copa América 2024"},
    {"comp": "UEFA Euro", "season": "2024", "team_filter": None, "label": "Euro 2024"},
    {"comp": "Indian Super league", "season": "2021/2022", "team_filter": None, "label": "Indian Super League 2021/22"},
    {"comp": "1. Bundesliga", "season": "2023/2024", "team_filter": "Bayer Leverkusen", "label": "1. Bundesliga 2023/24 (Leverkusen)"},
    {"comp": "La Liga", "season": "2015/2016", "team_filter": "Barcelona", "label": "La Liga 2015/16 (Barcelona)"},
    {"comp": "Premier League", "season": "2015/2016", "team_filter": "Liverpool", "label": "Premier League 2015/16 (Liverpool)"},
]

POS_LABELS_ES = {
    "GK": "Arquero (GK)",
    "CB": "Defensa central (CB)",
    "FB": "Lateral / Carrilero (FB)",
    "MF": "Mediocampista (MF)",
    "W": "Extremo (W)",
    "ST": "Delantero centro (ST)",
}

# Definición de los 6 ejes del radar por posición nominal
RADAR_AXES = {
    "GK": [
        ("sweeper_actions_p90", "Acc. fuera del área", "p90"),
        ("median_action_x", "Altura media (med. x)", "yd"),
        ("short_pass_pct", "Pases cortos (<25 yd)", "%"),
        ("pass_accuracy_pct", "Precisión de pase", "%"),
        ("saves_p90", "Paradas", "p90"),
        ("xg_prevented_sot_p90", "xG prev. a puerta", "p90"),
    ],
    "CB": [
        ("passes_completed_p90", "Pases completados", "p90"),
        ("progressive_passes_p90", "Pases progresivos", "p90"),
        ("progressive_carries_p90", "Cond. progresivas", "p90"),
        ("median_on_ball_x", "Altura con balón (x)", "yd"),
        ("clearances_blocks_p90", "Despejes + Bloqueos", "p90"),
        ("aerials_interceptions_p90", "Aéreos + Interc.", "p90"),
    ],
    "FB": [
        ("progressive_passes_p90", "Pases progresivos", "p90"),
        ("progressive_carries_p90", "Cond. progresivas", "p90"),
        ("box_entries_crosses_p90", "Entr. área / Centros", "p90"),
        ("interior_touch_pct", "% Toques interiores", "%"),
        ("final_third_touches_p90", "Toques último tercio", "p90"),
        ("defensive_actions_p90", "Acciones defensivas", "p90"),
    ],
    "MF": [
        ("passes_completed_p90", "Pases completados", "p90"),
        ("progressive_passes_p90", "Pases progresivos", "p90"),
        ("progressive_carries_p90", "Cond. progresivas", "p90"),
        ("xa_p90", "xA (pases clave)", "p90"),
        ("zone14_box_touches_p90", "Toques Z14 + Área", "p90"),
        ("defensive_work_p90", "Recup. + Int. + Pres.", "p90"),
    ],
    "W": [
        ("non_pen_shots_p90", "Remates sin penal", "p90"),
        ("npxg_p90", "npxG", "p90"),
        ("xa_p90", "xA", "p90"),
        ("dribbles_attempted_p90", "Regates intentados", "p90"),
        ("box_touches_p90", "Toques en área rival", "p90"),
        ("avg_width_from_center", "Amplitud |y − 40|", "yd"),
    ],
    "ST": [
        ("npxg_p90", "npxG", "p90"),
        ("npxg_per_shot", "npxG / Tiro", "xG"),
        ("box_touch_share_pct", "% Toques en área", "%"),
        ("middle_third_touches_p90", "Toques tercio medio", "p90"),
        ("prog_passes_plus_xa_p90", "Pases prog. + xA", "p90"),
        ("aerial_duels_p90", "Duelos aéreos", "p90"),
    ],
}

# Configuración de scatter plots para 3.4 (ST, FB, CB, MF)
SCATTER_CONFIGS = {
    "ST": {
        "x_key": "middle_third_touches_p90",
        "x_label": "Toques en tercio medio p90 (descenso a generar)",
        "y_key": "box_touch_share_pct",
        "y_label": "% Toques dentro del área rival (fijación de remate)",
        "size_key": "aerial_duels_p90",
        "size_label": "Duelos aéreos p90",
    },
    "FB": {
        "x_key": "interior_touch_pct",
        "x_label": "% Toques en carriles interiores (half-spaces + centro)",
        "y_key": "final_third_touches_p90",
        "y_label": "Toques en el último tercio p90 (profundidad ofensiva)",
        "size_key": "box_entries_crosses_p90",
        "size_label": "Entradas al área / centros p90",
    },
    "CB": {
        "x_key": "progressive_actions_p90",
        "x_label": "Pases + conducciones progresivas p90 (salida activa)",
        "y_key": "clearances_blocks_p90",
        "y_label": "Despejes + bloqueos p90 (defensa de área)",
        "size_key": "median_on_ball_x",
        "size_label": "Altura media con balón (x)",
    },
    "MF": {
        "x_key": "zone14_box_touches_p90",
        "x_label": "Toques en Zona 14 + área rival p90 (altura creativa)",
        "y_key": "defensive_work_p90",
        "y_label": "Recuperaciones + intercepciones + presiones p90",
        "size_key": "passes_completed_p90",
        "size_label": "Pases completados p90",
    },
    "W": {
        "x_key": "avg_width_from_center",
        "x_label": "Amplitud media |y − 40| en yd (interior vs. línea de cal)",
        "y_key": "npxg_p90",
        "y_label": "Amenaza de gol sin penal (npxG p90)",
        "size_key": "dribbles_attempted_p90",
        "size_label": "Regates intentados p90",
    },
}

# Metadatos editoriales (4 capas anatómicas + banderas) para los 18 roles verificados
ROLE_EDITORIAL = {
    "gk-sweeper": {
        "display_name": "Ronwen Williams",
        "role_short": "Arquero Líbero",
        "role_name_es": "Arquero Líbero (Sweeper-Keeper)",
        "pos_group": "GK",
        "comp": "African Cup of Nations",
        "season": "2023",
        "comp_label": "AFCON 2023",
        "team_query": "South Africa",
        "team_es": "Sudáfrica",
        "region": "CAF · Sudáfrica",
        "confederation": "CAF",
        "gender": "M",
        "entity": "south-africa",
        "valid_positions": {"Goalkeeper"},
        "function_es": "Actúa como undécimo jugador de campo en inicio de juego y como líbero adelantado para cortar balones a la espalda de una línea defensiva alta.",
        "tactical_dilemma_es": "Si el rival presiona hombre a hombre a los centrales, el arquero líbero crea el +1 libre en salida; si el rival espera en bloque medio, su posición adelantada anula los envíos largos al espacio.",
        "trap_es": "En StatsBomb Open Data solo existe xG previo al tiro (no PSxG post-tiro comercial): el xG prevenido a puerta depende mucho de la calidad de remates recibidos en torneos cortos.",
        "dressing_room_es": "Contra un arquero líbero, presionar directo al portero con el 9 suele regalar líneas de pase limpias; conviene orientar la carrera con sombra de cobertura hacia su pierna menos hábil y cerrar el pase corto al pivote.",
    },
    "gk-shot-stopper": {
        "display_name": "Camilo Vargas",
        "role_short": "Atajador de Línea",
        "role_name_es": "Atajador de Línea (Shot-Stopper)",
        "pos_group": "GK",
        "comp": "Copa America",
        "season": "2024",
        "comp_label": "Copa América 2024",
        "team_query": "Colombia",
        "team_es": "Colombia",
        "region": "CONMEBOL · Colombia",
        "confederation": "CONMEBOL",
        "gender": "M",
        "entity": "colombia",
        "valid_positions": {"Goalkeeper"},
        "function_es": "Prioriza la protección de los tres palos y la lectura del disparo dentro del área chica, eligiendo envíos más directos o conservadores en reinicios.",
        "tactical_dilemma_es": "Maximiza la estabilidad en remates a quemarropa y centros cerrados, pero reduce la capacidad del equipo para sostener una línea defensiva adelantada lejos de su propia área.",
        "trap_es": "Un bajo volumen de paradas p90 en un equipo dominante (como Colombia en Copa América) no implica mal rendimiento: refleja pocos tiros concedidos, no falta de reflejos.",
        "dressing_room_es": "Ante un atajador clavado en su línea chica, atacar el espacio entre la línea defensiva y el punto de penal con balones filtrados a la espalda genera duelos limpios sin salida anticipada del portero.",
    },
    "cb-ball-playing": {
        "display_name": "Joachim Andersen",
        "role_short": "Central Organizador",
        "role_name_es": "Central Líbero / Organizador (Ball-Playing CB)",
        "pos_group": "CB",
        "comp": "UEFA Euro",
        "season": "2024",
        "comp_label": "Euro 2024",
        "team_query": "Denmark",
        "team_es": "Dinamarca",
        "region": "UEFA · Dinamarca",
        "confederation": "UEFA",
        "gender": "M",
        "entity": "denmark",
        "valid_positions": {"Center Back", "Left Center Back", "Right Center Back"},
        "function_es": "Dirige la primera fase de construcción desde el eje de la línea defensiva, fijando la presión rival para filtrar pases progresivos largos y diagonales que rompen la primera línea.",
        "tactical_dilemma_es": "Si el delantero rival salta a presionarlo, libera al central vecino o al pivote; si lo dejan pensar con balón, selecciona pases verticales y cambios de orientación al lado débil.",
        "trap_es": "Un alto volumen de pases completados p90 puede inflarse por circulación lateral segura entre centrales si no se verifica junto a pases progresivos y altura media.",
        "dressing_room_es": "Cuando el organizador central es el cerebro de la salida, cerrar su línea de pase diagonal y forzar que descargue hacia el central más débil técnicamente ralentiza toda la progresión.",
    },
    "cb-wide-carrying": {
        "display_name": "Piero Hincapié",
        "role_short": "Central Conducidor",
        "role_name_es": "Central Exterior Conducidor (Wide / Carrying CB)",
        "pos_group": "CB",
        "comp": "1. Bundesliga",
        "season": "2023/2024",
        "comp_label": "1. Bundesliga 2023/24 (Leverkusen)",
        "team_query": "Bayer Leverkusen",
        "team_es": "Bayer Leverkusen",
        "region": "CONMEBOL · Ecuador",
        "confederation": "CONMEBOL",
        "gender": "M",
        "entity": "ecuador",
        "valid_positions": {"Center Back", "Left Center Back", "Right Center Back"},
        "function_es": "Actúa como central exterior en línea de tres, dividiendo rivales mediante conducciones progresivas por el half-space y llegando a alturas propias de un lateral.",
        "tactical_dilemma_es": "Al saltar en conducción hacia el tercio medio-final, obliga a saltar al extremo o interior rival y fabrica superioridad 2v1 sobre el carril exterior.",
        "trap_es": "Su radar parece el de un lateral ofensivo por el estilo dominante del Leverkusen; en otro bloque bajo sus conducciones y su altura media caerían drásticamente (team-style bias).",
        "dressing_room_es": "Frenar a un central conducidor exige asignar un marcador concreto en cuanto cruza la divisoria y lanzar la transición directa a su espalda al recuperar el balón.",
    },
    "cb-stopper": {
        "display_name": "William Troost-Ekong",
        "role_short": "Central Marcador",
        "role_name_es": "Central Marcador (Stopper CB)",
        "pos_group": "CB",
        "comp": "African Cup of Nations",
        "season": "2023",
        "comp_label": "AFCON 2023",
        "team_query": "Nigeria",
        "team_es": "Nigeria",
        "region": "CAF · Nigeria",
        "confederation": "CAF",
        "gender": "M",
        "entity": "nigeria",
        "valid_positions": {"Center Back", "Left Center Back", "Right Center Back"},
        "function_es": "Prioriza el duelo físico directo, la protección del área chica, los despejes y el dominio aéreo frente a centros y juego directo del adversario.",
        "tactical_dilemma_es": "Gana contundencia en bloque medio-bajo y duelos en área propia, pero cede iniciativa en salida combinativa y exige un socio cercano para progresar con balón.",
        "trap_es": "Las cifras altas de despejes y bloqueos dependen fuertemente de cuánta posesión cede el equipo: un bloque bajo acumula más despejes que uno que presiona en campo rival.",
        "dressing_room_es": "En lugar de bombardear con centros frontales a un stopper dominante por arriba, conviene sacarlo de su zona mediante apoyos de cara y atacar el espacio que deja con rupturas diagonales.",
    },
    "fb-overlapping": {
        "display_name": "Achraf Hakimi",
        "role_short": "Carrilero Profundo",
        "role_name_es": "Carrilero Profundo (Overlapping WB)",
        "pos_group": "FB",
        "comp": "FIFA World Cup",
        "season": "2022",
        "comp_label": "Mundial 2022",
        "team_query": "Morocco",
        "team_es": "Marruecos",
        "region": "CAF · Marruecos",
        "confederation": "CAF",
        "gender": "M",
        "entity": "morocco",
        "valid_positions": {"Right Back", "Right Wing Back"},
        "function_es": "Asegura amplitud máxima pegado a la banda derecha, doblando por fuera al extremo mediante conducciones largas y centros o entradas al área desde línea de fondo.",
        "tactical_dilemma_es": "Fija al lateral izquierdo rival y obliga al extremo contrario a recorrer 60 yardas hacia atrás; si el extremo no baja, genera superioridades 2v1 continuas en banda.",
        "trap_es": "En un equipo de bloque bajo y transición como Marruecos 2022, su mediana de x parece moderada pese a su explosividad en banda: hay que mirar su dispersión std_x y sus conducciones progresivas.",
        "dressing_room_es": "Cuando el lateral rival ataca siempre por fuera, colocar un extremo rápido listo para atacar el corredor libre a su espalda convierte cada recuperación en una ocasión clara.",
    },
    "fb-inverted": {
        "display_name": "Dani Alves",
        "role_short": "Lateral Invertido",
        "role_name_es": "Lateral Invertido (Inverted FB)",
        "pos_group": "FB",
        "comp": "La Liga",
        "season": "2015/2016",
        "comp_label": "La Liga 2015/16 (Barcelona)",
        "team_query": "Barcelona",
        "team_es": "FC Barcelona",
        "region": "CONMEBOL · Brasil",
        "confederation": "CONMEBOL",
        "gender": "M",
        "entity": "brazil",
        "valid_positions": {"Right Back", "Right Wing Back"},
        "function_es": "Abandona el carril exterior para cerrarse hacia el half-space derecho y el mediocampo, actuando como un interior extra para filtrar pases progresivos y sostener la presión tras pérdida.",
        "tactical_dilemma_es": "Crea superioridad numérica interior (3v2 o 4v3) y obliga a elegir entre soltar la banda al extremo o dejar libre al lateral por dentro con visión de todo el campo.",
        "trap_es": "Compara solo su porcentaje de toques interiores junto a la altura media: algunos laterales defensivos también tocan por dentro pero en su propio tercio, no en campo rival.",
        "dressing_room_es": "Ante un lateral invertido, el extremo rival no debe perseguirlo ciegamente hasta el mediocentro si eso deja libre la salida al central; conviene traspasar su marca al interior más cercano.",
    },
    "fb-stay-at-home": {
        "display_name": "Alistair Johnston",
        "role_short": "Lateral Posicional",
        "role_name_es": "Lateral Posicional (Stay-at-Home FB)",
        "pos_group": "FB",
        "comp": "Copa America",
        "season": "2024",
        "comp_label": "Copa América 2024",
        "team_query": "Canada",
        "team_es": "Canadá",
        "region": "CONCACAF · Canadá",
        "confederation": "CONCACAF",
        "gender": "M",
        "entity": "canada",
        "valid_positions": {"Right Back", "Right Wing Back"},
        "function_es": "Equilibra la estructura defensiva formando línea de tres en vigilancia (rest defense) mientras el lateral opuesto (Alphonso Davies) se proyecta hasta última línea.",
        "tactical_dilemma_es": "Blinda el costado derecho frente a transiciones rivales y reduce la exposición de los centrales, sacrificando desborde y volumen de llegadas propias al área rival.",
        "trap_es": "Evaluar a un lateral posicional con el mismo radar ofensivo de un carrilero lo penaliza injustamente: su valor está en proteger la vigilancia y en las acciones defensivas sin perder orden.",
        "dressing_room_es": "Frente a un lateral posicional asimétrico, volcar la presión sobre su lado es menos rentable para robar en transición que atacar la espalda del costado opuesto mucho más adelantado.",
    },
    "mf-regista": {
        "display_name": "Ahmed Jahouh",
        "role_short": "Pivote Organizador",
        "role_name_es": "Pivote Organizador (Regista / DLP)",
        "pos_group": "MF",
        "comp": "Indian Super league",
        "season": "2021/2022",
        "comp_label": "Indian Super League 2021/22",
        "team_query": "Mumbai City",
        "team_es": "Mumbai City",
        "region": "CAF · Marruecos (ISL)",
        "confederation": "CAF",
        "gender": "M",
        "entity": "morocco",
        "valid_positions": {"Center Defensive Midfield", "Left Defensive Midfield", "Right Defensive Midfield", "Center Midfield", "Left Center Midfield", "Right Center Midfield"},
        "function_es": "Marca el ritmo de posesión desde la base del mediocampo, recibiendo perfilado bajo presión para lanzar pases progresivos verticales y cambios de orientación precisos sin pisar el área rival.",
        "tactical_dilemma_es": "Si lo dejas girar de frente, rompe líneas con un solo pase; si mandas a un mediapunta a fijarlo individualmente, abres un espacio directo entre líneas a su espalda.",
        "trap_es": "Su escasa presencia en Zona 14 o en el área rival no indica falta de creatividad: su impacto nace 25 yardas más atrás, en pases progresivos y construcción desde la base.",
        "dressing_room_es": "La forma más económica de apagar a un regista es ponerlo en sombra de cobertura del delantero centro durante la salida rival, obligando a los centrales a jugar por fuera.",
    },
    "mf-destroyer": {
        "display_name": "Sofyan Amrabat",
        "role_short": "Pivote Destructor",
        "role_name_es": "Pivote Destructor (Destroyer / Anchor)",
        "pos_group": "MF",
        "comp": "FIFA World Cup",
        "season": "2022",
        "comp_label": "Mundial 2022",
        "team_query": "Morocco",
        "team_es": "Marruecos",
        "region": "CAF · Marruecos",
        "confederation": "CAF",
        "gender": "M",
        "entity": "morocco",
        "valid_positions": {"Center Defensive Midfield", "Left Defensive Midfield", "Right Defensive Midfield", "Center Midfield", "Left Center Midfield", "Right Center Midfield"},
        "function_es": "Ancla el carril central por delante de los centrales, barriendo recepciones entre líneas, cerrando la Zona 14 rival y liderando las recuperaciones y presiones.",
        "tactical_dilemma_es": "Cierra el pasillo central más peligroso y sostiene al equipo sin balón, pero al ocupar alturas bajas rara vez suma llegadas a Zona 14 o asistencias directas.",
        "trap_es": "Las acciones defensivas p90 se disparan en equipos sin posesión (Marruecos promedió bloques profundos en 2022); sin contexto de posesión se sobreestima su volumen frente a pivotes de equipos dominadores.",
        "dressing_room_es": "Contra un pivote destructor que persigue al mediapunta, mover al 10 hacia los half-spaces lo saca del eje y abre el pase frontal al delantero que viene a apoyar.",
    },
    "mf-box-to-box": {
        "display_name": "Franck Kessié",
        "role_short": "Box-to-Box",
        "role_name_es": "Interior de Ida y Vuelta (Box-to-Box 8)",
        "pos_group": "MF",
        "comp": "African Cup of Nations",
        "season": "2023",
        "comp_label": "AFCON 2023",
        "team_query": "Côte d'Ivoire",
        "team_es": "Costa de Marfil",
        "region": "CAF · Costa de Marfil",
        "confederation": "CAF",
        "gender": "M",
        "entity": "ivory-coast",
        "valid_positions": {"Center Defensive Midfield", "Left Defensive Midfield", "Right Defensive Midfield", "Center Midfield", "Left Center Midfield", "Right Center Midfield", "Center Attacking Midfield"},
        "function_es": "Conecta ambas áreas con recorrido longitudinal extenso: sostiene duelos y coberturas en campo propio y llega desde segunda línea al borde del área rival.",
        "tactical_dilemma_es": "Al alternar apoyo en salida con llegadas tardías al área, obliga a los mediocentros rivales a seguir carreras largas y genera desajustes en los rechaces.",
        "trap_es": "Al repartir sus intervenciones entre defensa y ataque, su mediana espacial cae en el centro del campo (x ≈ 55–56) ocultando su gran dispersión longitudinal (std_x alta).",
        "dressing_room_es": "El peligro real de un box-to-box aparece cuando los centrales fijan al 9 y nadie sigue su llegada tardía al punto de penal en centros o cutbacks.",
    },
    "mf-mezzala": {
        "display_name": "Florian Wirtz",
        "role_short": "Mezzala (Half-Space)",
        "role_name_es": "Interior de Half-Space (Mezzala)",
        "pos_group": "MF",
        "comp": "1. Bundesliga",
        "season": "2023/2024",
        "comp_label": "1. Bundesliga 2023/24 (Leverkusen)",
        "team_query": "Bayer Leverkusen",
        "team_es": "Bayer Leverkusen",
        "region": "UEFA · Alemania",
        "confederation": "UEFA",
        "gender": "M",
        "entity": "germany",
        "valid_positions": {"Center Midfield", "Left Center Midfield", "Right Center Midfield", "Center Attacking Midfield", "Left Attacking Midfield", "Right Attacking Midfield"},
        "function_es": "Opera en el half-space entre el carrilero y el delantero centro, acelerando posesiones mediante conducciones progresivas diagonales, recepciones entre líneas en Zona 14 y último pase.",
        "tactical_dilemma_es": "Se instala en el ángulo muerto entre lateral, central y pivote rival: quien salta a taparlo deja inmediatamente libre el carril exterior o el pasillo de gol.",
        "trap_es": "En un bloque dominante con altísima contrapresión como el Leverkusen 2023/24, sus cifras de Zona 14 y trabajo defensivo se benefician del volumen ofensivo del equipo (team-style bias).",
        "dressing_room_es": "Para contener a un mezzala de half-space, el lateral y el central del costado deben acordar con anticipación quién absorbe su giro entre líneas para no regalar rupturas interiores.",
    },
    "mf-classic-10": {
        "display_name": "James Rodríguez",
        "role_short": "Enganche (10)",
        "role_name_es": "Enganche de Zona 14 (Classic 10)",
        "pos_group": "MF",
        "comp": "Copa America",
        "season": "2024",
        "comp_label": "Copa América 2024",
        "team_query": "Colombia",
        "team_es": "Colombia",
        "region": "CONMEBOL · Colombia",
        "confederation": "CONMEBOL",
        "gender": "M",
        "entity": "colombia",
        "valid_positions": {"Center Attacking Midfield", "Left Attacking Midfield", "Right Attacking Midfield", "Right Midfield", "Left Midfield", "Right Wing", "Left Wing", "Right Center Midfield", "Left Center Midfield"},
        "function_es": "Flota libremente entre líneas alrededor de Zona 14 y los pasillos interiores buscando perfilarse para habilitar desmarques con pases clave y asistencias esperadas (xA).",
        "tactical_dilemma_es": "Exige vigilancia constante de un pivote para no dejarle tiempo ni espacio de giro, pero si lo persiguen en exceso atrae marcas y vacía carriles para los extremos.",
        "trap_es": "Su xA en datos agregados puede incluir balón parado si no se limpia; aquí aislamos juego abierto en heatmaps y mantenemos clara la separación frente a su bajo volumen defensivo.",
        "dressing_room_es": "Un enganche clásico sufre cuando el bloque rival comprime la distancia defensa–mediocampo por debajo de 12 yardas y le obliga a bajar al círculo central para recibir.",
    },
    "w-touchline": {
        "display_name": "Nico Williams",
        "role_short": "Extremo Cal (Izq.)",
        "role_name_es": "Extremo de Línea de Cal Izq. (Touchline LW)",
        "pos_group": "W",
        "comp": "UEFA Euro",
        "season": "2024",
        "comp_label": "Euro 2024",
        "team_query": "Spain",
        "team_es": "España",
        "region": "UEFA · España",
        "confederation": "UEFA",
        "gender": "M",
        "entity": "spain",
        "valid_positions": {"Right Wing", "Left Wing", "Right Midfield", "Left Midfield"},
        "function_es": "Estira el campo pegado a la línea de cal izquierda para aislar duelos 1v1 exteriores, desequilibrar por regate y surtir centros tensos o pases atrás hacia el área.",
        "tactical_dilemma_es": "Si el lateral rival recibe ayuda del interior, se libera el half-space cercano; si queda solo en 1v1 abierto en banda, gana línea de fondo o recorta hacia dentro con ventaja dinámica.",
        "trap_es": "En torneos cortos de 6 partidos (~500 min), indicadores de estilo como amplitud |y − 40| y regates intentados se estabilizan rápido, pero npxG y xA mantienen mayor varianza muestral.",
        "dressing_room_es": "Contra un extremo de cal, escalonar al lateral con una cobertura cercana del interior o mediocentro evita el 1v1 abierto y fuerza conducciones hacia la línea de banda.",
    },
    "w-inside-forward": {
        "display_name": "Ademola Lookman",
        "role_short": "Delantero Int. (Izq.)",
        "role_name_es": "Delantero Interior Izq. (Inside Forward LW)",
        "pos_group": "W",
        "comp": "African Cup of Nations",
        "season": "2023",
        "comp_label": "AFCON 2023",
        "team_query": "Nigeria",
        "team_es": "Nigeria",
        "region": "CAF · Nigeria",
        "confederation": "CAF",
        "gender": "M",
        "entity": "nigeria",
        "valid_positions": {"Left Wing", "Right Wing", "Left Attacking Midfield", "Right Attacking Midfield", "Left Center Forward", "Right Center Forward"},
        "function_es": "Parte desde el costado izquierdo pero ataca el half-space y el área como segundo delantero, priorizando remates sin penal, desmarques diagonales y ataques al segundo palo.",
        "tactical_dilemma_es": "Al meterse por dentro, libera el carril exterior para el carrilero y genera un dilema directo al central lateral sobre si salir de zona o ceder el disparo.",
        "trap_es": "Agruparlo en un mismo saco con extremos de línea de cal oculta que su amplitud media |y − 40| es mucho menor y que su perfil de tiro se asemeja al de un delantero.",
        "dressing_room_es": "Cerrar el pase diagonal desde el lado contrario hacia la espalda del lateral opuesto desactiva la mayoría de las rupturas de un delantero interior al área.",
    },
    "w-rw-touchline": {
        "display_name": "Ousmane Dembélé",
        "role_short": "Extremo Cal (Der.)",
        "role_name_es": "Extremo de Cal Derecha (Right Touchline Winger)",
        "pos_group": "W",
        "comp": "FIFA World Cup",
        "season": "2022",
        "comp_label": "Mundial 2022",
        "team_query": "France",
        "team_es": "Francia",
        "region": "UEFA · Francia",
        "confederation": "UEFA",
        "gender": "M",
        "entity": "france",
        "valid_positions": {"Right Wing", "Right Midfield"},
        "function_es": "Ancla la máxima amplitud del equipo sobre la línea de cal derecha (y > 62) para fijar al lateral izquierdo rival, desbordar por ambos perfiles y generar asistencias/centros rasos sin invadir la zona de remate del 9.",
        "tactical_dilemma_es": "Al mantener la banda derecha ocupada de forma permanente, evita que la defensa rival bascule hacia el costado izquierdo (lado fuerte) y abre duelos 1v1 aislados en el lado débil.",
        "trap_es": "Un npxG p90 muy bajo no implica falta de peligro ofensivo: en un extremo de amplitud extrema que sostiene el lado débil, su impacto se mide por amplitud |y − 40|, regates, entradas al área y xA.",
        "dressing_room_es": "Cuando un extremo derecho fija la cal con perfil ambidiestro, el lateral izquierdo necesita cobertura interior para impedir el centro rápido sin regalar la línea de fondo; al mismo tiempo su lateral derecho (Koundé) suele quedar como tercer central en vigilancia.",
    },
    "w-rw-inverted": {
        "display_name": "Lamine Yamal",
        "role_short": "Invertido (Der.)",
        "role_name_es": "Extremo Invertido Creativo Der. (Inverted RW)",
        "pos_group": "W",
        "comp": "UEFA Euro",
        "season": "2024",
        "comp_label": "Euro 2024",
        "team_query": "Spain",
        "team_es": "España",
        "region": "UEFA · España",
        "confederation": "UEFA",
        "gender": "M",
        "entity": "spain",
        "valid_positions": {"Right Wing", "Right Midfield"},
        "function_es": "Zurdo escaso a pierna cambiada en banda derecha: recibe abierto sobre la cal (y ≈ 69) para fijar al lateral izquierdo, recorta hacia el half-space derecho sobre su pie hábil y alterna regate 1v1, centros cerrados al segundo palo (inswingers) y remate con rosca.",
        "tactical_dilemma_es": "Si el lateral izquierdo le tapa el perfil interior, gana la línea de fondo o descarga al doblaje exterior del lateral derecho; si le concede medio metro hacia adentro, entrega pases tensos al segundo palo entre arquero y centrales.",
        "trap_es": "En la banda derecha los zurdos a pie cambiado son una minoría estructural (~20% de los futbolistas son zurdos): medir su valor solo por tiros oculta que su mayor ventaja suele ser el pase diagonal cerrado (xA) hacia el lado opuesto.",
        "dressing_room_es": "Frente a un extremo zurdo en derecha, orientar el perfil defensivo hacia la banda exterior y colocar una ayuda del interior izquierdo sobre el borde del half-space (y = 50–62) corta su ángulo de pase y disparo hacia el segundo palo.",
    },
    "w-rw-playmaker": {
        "display_name": "Lionel Messi",
        "role_short": "Creador HS (Der.)",
        "role_name_es": "Creador de Half-Space Der. (Right Wide Playmaker)",
        "pos_group": "W",
        "comp": "La Liga",
        "season": "2015/2016",
        "comp_label": "La Liga 2015/16 (Barcelona)",
        "team_query": "Barcelona",
        "team_es": "FC Barcelona",
        "region": "CONMEBOL · Argentina",
        "confederation": "CONMEBOL",
        "gender": "M",
        "entity": "argentina",
        "valid_positions": {"Right Wing", "Right Midfield", "Right Attacking Midfield"},
        "function_es": "Arranca nominalmente como extremo derecho pero abandona por completo la línea de cal (y ≈ 51) para organizar desde el half-space derecho y la frontal de Zona 14, combinando creación (xA), conducción interior y definición (npxG) mientras libera toda la banda derecha para su lateral.",
        "tactical_dilemma_es": "Si el lateral izquierdo rival lo persigue hacia el centro, deja toda la banda derecha vacía para el lateral ofensivo (Dani Alves); si el lateral izquierdo mantiene su zona, el creador recibe en superioridad numérica entre líneas.",
        "trap_es": "Agruparlo en el mismo grupo W que un extremo de cal derecha (Dembélé, y = 72.6) produce casi 22 yardas de brecha lateral real bajo idéntica etiqueta Right Wing; además su producción extrema de liga dominante exige leer forma espacial antes que volumen crudo.",
        "dressing_room_es": "Un creador de half-space derecho exige acoplamiento estructural inmediato: o tu lateral derecho cubre toda la amplitud ofensiva (y > 62) o el equipo colapsa por el centro perdiendo estiramiento horizontal.",
    },
    "st-target-man": {
        "display_name": "Salomón Rondón",
        "role_short": "Target Man",
        "role_name_es": "Delantero de Referencia (Target Man)",
        "pos_group": "ST",
        "comp": "Copa America",
        "season": "2024",
        "comp_label": "Copa América 2024",
        "team_query": "Venezuela",
        "team_es": "Venezuela",
        "region": "CONMEBOL · Venezuela",
        "confederation": "CONMEBOL",
        "gender": "M",
        "entity": "venezuela",
        "valid_positions": {"Center Forward", "Left Center Forward", "Right Center Forward"},
        "function_es": "Fija a los dos centrales rivales por el eje central, ofrece una salida aérea directa bajo presión, descarga de espaldas y ataca el área en centros.",
        "tactical_dilemma_es": "Permite al equipo saltar la presión alta rival sin arriesgar en corto y hunde a la última línea contraria para habilitar segundas jugadas a sus volantes.",
        "trap_es": "Un alto número de duelos aéreos p90 refleja tanto su capacidad física como el estilo directo de su equipo; conviene contrastar también su porcentaje de éxito y calidad de tiro.",
        "dressing_room_es": "Más importante que ganar cada duelo aéreo al target man es ganar la segunda jugada: rodear la caída del balón con los dos mediocentros neutraliza sus descargas de cara.",
    },
    "st-poacher": {
        "display_name": "Luis Suárez",
        "role_short": "Cazagoles (Poacher)",
        "role_name_es": "Cazagoles / Rematador (Poacher)",
        "pos_group": "ST",
        "comp": "La Liga",
        "season": "2015/2016",
        "comp_label": "La Liga 2015/16 (Barcelona)",
        "team_query": "Barcelona",
        "team_es": "FC Barcelona",
        "region": "CONMEBOL · Uruguay",
        "confederation": "CONMEBOL",
        "gender": "M",
        "entity": "uruguay",
        "valid_positions": {"Center Forward", "Left Center Forward", "Right Center Forward"},
        "function_es": "Vive sobre la última línea defensiva y dentro del área chica/Zona Dorada, minimizando toques lejos del arco para maximizar volumen y calidad de remate (npxG y npxG/tiro).",
        "tactical_dilemma_es": "Su amenaza constante sobre el límite del fuera de juego impide a la defensa adelantar líneas y castiga cualquier desajuste mínimo en centros rasos y pases filtrados.",
        "trap_es": "Tener menos toques en el tercio medio o pocos duelos aéreos no es un defecto en un poacher: es la señal exacta de que optimiza su posición para atacar el área en los últimos 18 metros.",
        "dressing_room_es": "No se neutraliza a un cazagoles únicamente marcándolo en el área chica: hay que cortar el suministro de pases filtrados y centros tensos desde los half-spaces.",
    },
    "st-false-9": {
        "display_name": "Roberto Firmino",
        "role_short": "Falso 9",
        "role_name_es": "Falso 9 (False 9)",
        "pos_group": "ST",
        "comp": "Premier League",
        "season": "2015/2016",
        "comp_label": "Premier League 2015/16 (Liverpool)",
        "team_query": "Liverpool",
        "team_es": "Liverpool",
        "region": "CONMEBOL · Brasil",
        "confederation": "CONMEBOL",
        "gender": "M",
        "entity": "brazil",
        "valid_positions": {"Center Forward", "Left Center Forward", "Right Center Forward", "Center Attacking Midfield"},
        "function_es": "Parte como delantero centro en la planilla pero desciende sistemáticamente al tercio medio y Zona 14 para generar superioridad en mediocampo, asociarse y activar las rupturas de extremos.",
        "tactical_dilemma_es": "Crea el dilema clásico del Falso 9: si un central salta a seguirlo al mediocampo, deja un hueco enorme en la última línea para los extremos; si el central se queda, el Falso 9 recibe libre de frente.",
        "trap_es": "Juzgar a un Falso 9 solo por goles o % de toques en el área lo hace parecer un «9 discreto», ocultando su enorme producción en tercio medio, pases progresivos, xA y presión sin balón.",
        "dressing_room_es": "La respuesta estándar al Falso 9 es no sacar al central de su línea: entregarlo al pivote defensivo cuando desciende y mantener a la zaga protegiendo la espalda frente a los extremos.",
    },
}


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


def is_progressive(x1: float, y1: float, x2: float, y2: float, min_dist: float = 0.0) -> bool:
    if x2 <= x1:
        return False
    if min_dist > 0 and math.hypot(x2 - x1, y2 - y1) < min_dist:
        return False
    d1 = math.hypot(120.0 - x1, 40.0 - y1)
    d2 = math.hypot(120.0 - x2, 40.0 - y2)
    return d1 > 0 and (d1 - d2) / d1 >= 0.25


def is_in_box(x: float, y: float) -> bool:
    return x >= 102.0 and 18.0 <= y <= 62.0


def is_in_zone14(x: float, y: float) -> bool:
    return 80.0 <= x <= 100.0 and 26.7 <= y <= 53.3


def make_accumulator():
    return {
        "name": "",
        "team": "",
        "comp_label": "",
        "matches": 0,
        "minutes": 0.0,
        "pos_counts": Counter(),
        # Métricas brutas acumuladas
        "passes_completed": 0,
        "passes_attempted": 0,
        "short_passes_att": 0,
        "progressive_passes": 0,
        "progressive_carries": 0,
        "box_entries_crosses": 0,
        "on_ball_total": 0,
        "interior_touches": 0,
        "final_third_touches": 0,
        "middle_third_touches": 0,
        "box_touches": 0,
        "zone14_box_touches": 0,
        "width_sum": 0.0,
        "on_ball_xs": [],
        "gk_action_xs": [],
        "sweeper_actions": 0,
        "saves": 0,
        "sot_xg_faced": 0.0,
        "goals_conceded": 0,
        "clearances_blocks": 0,
        "aerial_duels": 0,
        "interceptions": 0,
        "defensive_actions": 0,
        "defensive_work": 0,
        "non_pen_shots": 0,
        "npxg": 0.0,
        "xa": 0.0,
        "key_passes": 0,
        "dribbles_attempted": 0,
    }


def extract_match_player_stats(events: list[dict], comp_label: str, team_filter: str | None = None):
    """Extrae minutos, posición mayoritaria y conteos de métricas para todos los jugadores de un partido."""
    max_min = 90.0
    for ev in events:
        if ev.get("period", 1) < 5:
            m = ev.get("minute", 0) + ev.get("second", 0) / 60.0
            if m > max_min:
                max_min = m

    # Mapeo shot_id -> statsbomb_xg (excluyendo penales y period 5)
    shot_xg_map = {}
    opp_sot_by_team = defaultdict(list)  # attacking_team -> list of (minute, xg, is_goal, is_save)

    for ev in events:
        if ev.get("period", 1) == 5:
            continue
        if (ev.get("type") or {}).get("name") == "Shot":
            sh = ev.get("shot") or {}
            stype = (sh.get("type") or {}).get("name", "")
            xg = float(sh.get("statsbomb_xg") or 0.0)
            if stype != "Penalty":
                shot_xg_map[ev["id"]] = xg
            outcome = (sh.get("outcome") or {}).get("name", "")
            if outcome in {"Goal", "Saved", "Saved to Post"}:
                m = ev.get("minute", 0) + ev.get("second", 0) / 60.0
                tname = (ev.get("team") or {}).get("name", "")
                opp_sot_by_team[tname].append((m, xg, outcome == "Goal", outcome in {"Saved", "Saved to Post"}))

    # Intervalos de minutos jugados por jugador
    intervals = {}  # pid -> {name, team, start, end, start_pos}
    teams_in_match = set()
    for ev in events:
        if ev.get("period", 1) == 5:
            continue
        etype = (ev.get("type") or {}).get("name")
        tname = (ev.get("team") or {}).get("name", "")
        if etype == "Starting XI":
            teams_in_match.add(tname)
            for item in (ev.get("tactics") or {}).get("lineup", []):
                p = item["player"]
                intervals[p["id"]] = {
                    "name": p["name"],
                    "team": tname,
                    "start": 0.0,
                    "end": max_min,
                    "start_pos": (item.get("position") or {}).get("name", ""),
                }
        elif etype == "Substitution":
            m = ev.get("minute", 0) + ev.get("second", 0) / 60.0
            out_p = ev.get("player") or {}
            in_p = (ev.get("substitution") or {}).get("replacement") or {}
            if out_p.get("id") in intervals:
                intervals[out_p["id"]]["end"] = m
            if in_p.get("id"):
                intervals[in_p["id"]] = {
                    "name": in_p["name"],
                    "team": tname,
                    "start": m,
                    "end": max_min,
                    "start_pos": (ev.get("position") or {}).get("name", ""),
                }

    # Filtrar equipo si corresponde (p. ej. solo Bayer Leverkusen, Barcelona o Liverpool)
    valid_pids = set()
    for pid, info in intervals.items():
        mins = max(0.0, info["end"] - info["start"])
        if mins < 15.0:
            continue
        if team_filter and team_filter.lower() not in info["team"].lower():
            continue
        valid_pids.add(pid)

    per_player = {pid: make_accumulator() for pid in valid_pids}
    for pid in valid_pids:
        info = intervals[pid]
        acc = per_player[pid]
        acc["name"] = info["name"]
        acc["team"] = info["team"]
        acc["comp_label"] = comp_label
        acc["matches"] = 1
        acc["minutes"] = max(0.0, info["end"] - info["start"])

    # Procesar eventos
    for ev in events:
        if ev.get("period", 1) == 5:
            continue
        p = ev.get("player") or {}
        pid = p.get("id")
        if pid not in per_player:
            continue

        acc = per_player[pid]
        pos = (ev.get("position") or {}).get("name")
        if pos:
            acc["pos_counts"][pos] += 1

        etype = (ev.get("type") or {}).get("name", "")
        loc = ev.get("location")
        has_loc = bool(loc and len(loc) >= 2)
        x = float(loc[0]) if has_loc else None
        y = float(loc[1]) if has_loc else None
        open_play = is_open_play(ev)

        # GK height & sweeper actions (x > 18 fuera del área propia)
        if pos == "Goalkeeper" and has_loc:
            if etype in (ON_BALL_TYPES | OFF_BALL_TYPES) and (open_play or etype in OFF_BALL_TYPES):
                acc["gk_action_xs"].append(x)
                if x > 18.0:
                    acc["sweeper_actions"] += 1

        # On-ball open play touches & spatial stats
        if etype in ON_BALL_TYPES and open_play and has_loc:
            acc["on_ball_total"] += 1
            acc["on_ball_xs"].append(x)
            acc["width_sum"] += abs(y - 40.0)
            if 18.0 <= y <= 62.0:
                acc["interior_touches"] += 1
            if x >= 80.0:
                acc["final_third_touches"] += 1
            elif x >= 40.0:
                acc["middle_third_touches"] += 1
            if is_in_box(x, y):
                acc["box_touches"] += 1
                acc["zone14_box_touches"] += 1
            elif is_in_zone14(x, y):
                acc["zone14_box_touches"] += 1

        # Passes
        if etype == "Pass":
            ps = ev.get("pass") or {}
            ptype = (ps.get("type") or {}).get("name", "")
            is_completed = ps.get("outcome") is None
            plen = float(ps.get("length") or 0.0)
            if ptype not in {"Kick Off", "Throw-in"}:
                acc["passes_attempted"] += 1
                if plen < 25.0:
                    acc["short_passes_att"] += 1
                if is_completed:
                    acc["passes_completed"] += 1
            if open_play and is_completed and has_loc:
                eloc = ps.get("end_location")
                if eloc and len(eloc) >= 2:
                    ex, ey = float(eloc[0]), float(eloc[1])
                    if is_progressive(x, y, ex, ey):
                        acc["progressive_passes"] += 1
                    if is_in_box(ex, ey) and not is_in_box(x, y):
                        acc["box_entries_crosses"] += 1
                    elif ps.get("cross"):
                        acc["box_entries_crosses"] += 1
            elif open_play and ps.get("cross"):
                acc["box_entries_crosses"] += 1

            # Assisted shot xA (solo juego abierto + jugadas reales, usando shot_xg_map)
            asid = ps.get("assisted_shot_id")
            if asid and asid in shot_xg_map:
                acc["xa"] += shot_xg_map[asid]
                acc["key_passes"] += 1

            if ps.get("aerial_won"):
                acc["aerial_duels"] += 1

        # Carries
        elif etype == "Carry" and open_play and has_loc:
            eloc = (ev.get("carry") or {}).get("end_location")
            if eloc and len(eloc) >= 2:
                ex, ey = float(eloc[0]), float(eloc[1])
                if is_progressive(x, y, ex, ey, min_dist=5.0):
                    acc["progressive_carries"] += 1
                if is_in_box(ex, ey) and not is_in_box(x, y):
                    acc["box_entries_crosses"] += 1

        # Dribbles
        elif etype == "Dribble" and open_play:
            acc["dribbles_attempted"] += 1

        # Shots (non-penalty)
        elif etype == "Shot":
            sh = ev.get("shot") or {}
            if (sh.get("type") or {}).get("name") != "Penalty":
                acc["non_pen_shots"] += 1
                acc["npxg"] += float(sh.get("statsbomb_xg") or 0.0)
            if sh.get("aerial_won"):
                acc["aerial_duels"] += 1

        # Defensive events
        elif etype == "Clearance":
            acc["clearances_blocks"] += 1
            acc["defensive_actions"] += 1
            if (ev.get("clearance") or {}).get("aerial_won"):
                acc["aerial_duels"] += 1
        elif etype == "Block":
            acc["clearances_blocks"] += 1
            acc["defensive_actions"] += 1
        elif etype == "Interception":
            acc["interceptions"] += 1
            acc["defensive_actions"] += 1
            acc["defensive_work"] += 1
        elif etype == "Ball Recovery":
            acc["defensive_work"] += 1
        elif etype == "Pressure":
            acc["defensive_actions"] += 1
            acc["defensive_work"] += 1
        elif etype == "Duel":
            acc["defensive_actions"] += 1
            dtype = ((ev.get("duel") or {}).get("type") or {}).get("name", "")
            if dtype == "Aerial Lost":
                acc["aerial_duels"] += 1
        elif etype == "Miscontrol":
            if (ev.get("miscontrol") or {}).get("aerial_won"):
                acc["aerial_duels"] += 1

    # Asignar tiros a puerta enfrentados (saves, xG faced, goals conceded) al arquero en cancha
    for pid in valid_pids:
        acc = per_player[pid]
        major_pos = acc["pos_counts"].most_common(1)[0][0] if acc["pos_counts"] else intervals[pid]["start_pos"]
        acc["major_pos"] = major_pos
        if major_pos == "Goalkeeper":
            my_team = acc["team"]
            s_min, e_min = intervals[pid]["start"], intervals[pid]["end"]
            for opp_team, shots in opp_sot_by_team.items():
                if opp_team == my_team:
                    continue
                for (m, xg, is_goal, is_save) in shots:
                    if s_min <= m <= e_min:
                        acc["sot_xg_faced"] += xg
                        if is_goal:
                            acc["goals_conceded"] += 1
                        if is_save:
                            acc["saves"] += 1

    return per_player


def merge_acc(dst: dict, src: dict):
    if not dst["name"]:
        dst["name"] = src["name"]
        dst["team"] = src["team"]
        dst["comp_label"] = src["comp_label"]
    dst["matches"] += src["matches"]
    dst["minutes"] += src["minutes"]
    dst["pos_counts"].update(src["pos_counts"])
    for k in (
        "passes_completed",
        "passes_attempted",
        "short_passes_att",
        "progressive_passes",
        "progressive_carries",
        "box_entries_crosses",
        "on_ball_total",
        "interior_touches",
        "final_third_touches",
        "middle_third_touches",
        "box_touches",
        "zone14_box_touches",
        "width_sum",
        "sweeper_actions",
        "saves",
        "sot_xg_faced",
        "goals_conceded",
        "clearances_blocks",
        "aerial_duels",
        "interceptions",
        "defensive_actions",
        "defensive_work",
        "non_pen_shots",
        "npxg",
        "xa",
        "key_passes",
        "dribbles_attempted",
    ):
        dst[k] += src[k]
    dst["on_ball_xs"].extend(src["on_ball_xs"])
    dst["gk_action_xs"].extend(src["gk_action_xs"])


def compute_metrics_p90(acc: dict) -> dict:
    m90 = max(acc["minutes"] / 90.0, 1e-6)
    ob = max(acc["on_ball_total"], 1)
    pa = max(acc["passes_attempted"], 1)
    prog_passes_p90 = acc["progressive_passes"] / m90
    prog_carries_p90 = acc["progressive_carries"] / m90
    xa_p90 = acc["xa"] / m90
    npxg_p90 = acc["npxg"] / m90
    return {
        # GK
        "sweeper_actions_p90": round(acc["sweeper_actions"] / m90, 2),
        "median_action_x": round(float(np.median(acc["gk_action_xs"])), 1) if acc["gk_action_xs"] else 0.0,
        "short_pass_pct": round(100.0 * acc["short_passes_att"] / pa, 1),
        "pass_accuracy_pct": round(100.0 * acc["passes_completed"] / pa, 1),
        "saves_p90": round(acc["saves"] / m90, 2),
        "xg_prevented_sot_p90": round((acc["sot_xg_faced"] - acc["goals_conceded"]) / m90, 2),
        # CB / FB / MF / W / ST
        "passes_completed_p90": round(acc["passes_completed"] / m90, 2),
        "progressive_passes_p90": round(prog_passes_p90, 2),
        "progressive_carries_p90": round(prog_carries_p90, 2),
        "progressive_actions_p90": round(prog_passes_p90 + prog_carries_p90, 2),
        "median_on_ball_x": round(float(np.median(acc["on_ball_xs"])), 1) if acc["on_ball_xs"] else 0.0,
        "clearances_blocks_p90": round(acc["clearances_blocks"] / m90, 2),
        "aerials_interceptions_p90": round((acc["aerial_duels"] + acc["interceptions"]) / m90, 2),
        "box_entries_crosses_p90": round(acc["box_entries_crosses"] / m90, 2),
        "interior_touch_pct": round(100.0 * acc["interior_touches"] / ob, 1),
        "final_third_touches_p90": round(acc["final_third_touches"] / m90, 2),
        "defensive_actions_p90": round(acc["defensive_actions"] / m90, 2),
        "xa_p90": round(xa_p90, 3),
        "key_passes_p90": round(acc["key_passes"] / m90, 2),
        "zone14_box_touches_p90": round(acc["zone14_box_touches"] / m90, 2),
        "defensive_work_p90": round(acc["defensive_work"] / m90, 2),
        "non_pen_shots_p90": round(acc["non_pen_shots"] / m90, 2),
        "npxg_p90": round(npxg_p90, 3),
        "npxg_per_shot": round(acc["npxg"] / acc["non_pen_shots"], 3) if acc["non_pen_shots"] > 0 else 0.0,
        "dribbles_attempted_p90": round(acc["dribbles_attempted"] / m90, 2),
        "box_touches_p90": round(acc["box_touches"] / m90, 2),
        "box_touch_share_pct": round(100.0 * acc["box_touches"] / ob, 1),
        "avg_width_from_center": round(acc["width_sum"] / ob, 1),
        "middle_third_touches_p90": round(acc["middle_third_touches"] / m90, 2),
        "prog_passes_plus_xa_p90": round(prog_passes_p90 + xa_p90, 2),
        "aerial_duels_p90": round(acc["aerial_duels"] / m90, 2),
    }


def compute_kde_grid(pts: list[tuple[float, float]], cols: int = 30, rows: int = 20, sigma: float = 1.35):
    """Calcula grilla KDE suavizada 30×20 (celdas de 4×4 yd en 120×80), normalizada a [0, 1]."""
    grid = np.zeros((rows, cols), dtype=np.float64)
    for x, y in pts:
        cx = min(cols - 1, max(0, int(x / (120.0 / cols))))
        ry = min(rows - 1, max(0, int(y / (80.0 / rows))))
        grid[ry, cx] += 1.0
    smooth = gaussian_filter(grid, sigma=sigma, mode="nearest")
    mx = float(smooth.max())
    if mx > 0:
        smooth = smooth / mx
    return [[round(float(v), 3) for v in row] for row in smooth]


def summarize_spatial(pts: list[tuple[float, float]], minutes: float):
    n = len(pts)
    m90 = max(minutes / 90.0, 1e-6)
    if n == 0:
        return {
            "event_count": 0,
            "events_p90": 0.0,
            "median_x": 0.0,
            "median_y": 0.0,
            "std_x": 0.0,
            "std_y": 0.0,
            "zone_shares": {
                "defensive_third": 0.0,
                "middle_third": 0.0,
                "final_third": 0.0,
                "wide_lanes": 0.0,
                "half_spaces": 0.0,
                "central_corridor": 0.0,
                "zone_14": 0.0,
                "penalty_box": 0.0,
            },
            "kde_grid": compute_kde_grid([]),
        }
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    def_t = sum(1 for x in xs if x < 40.0)
    mid_t = sum(1 for x in xs if 40.0 <= x < 80.0)
    fin_t = sum(1 for x in xs if x >= 80.0)
    wide = sum(1 for y in ys if y < 18.0 or y > 62.0)
    hs = sum(1 for y in ys if (18.0 <= y < 30.0) or (50.0 < y <= 62.0))
    cent = sum(1 for y in ys if 30.0 <= y <= 50.0)
    z14 = sum(1 for x, y in pts if is_in_zone14(x, y))
    box = sum(1 for x, y in pts if is_in_box(x, y))

    return {
        "event_count": n,
        "events_p90": round(n / m90, 1),
        "median_x": round(float(np.median(xs)), 1),
        "median_y": round(float(np.median(ys)), 1),
        "std_x": round(float(np.std(xs)), 1),
        "std_y": round(float(np.std(ys)), 1),
        "zone_shares": {
            "defensive_third": round(100.0 * def_t / n, 1),
            "middle_third": round(100.0 * mid_t / n, 1),
            "final_third": round(100.0 * fin_t / n, 1),
            "wide_lanes": round(100.0 * wide / n, 1),
            "half_spaces": round(100.0 * hs / n, 1),
            "central_corridor": round(100.0 * cent / n, 1),
            "zone_14": round(100.0 * z14 / n, 1),
            "penalty_box": round(100.0 * box / n, 1),
        },
        "kde_grid": compute_kde_grid(pts),
    }


def extract_featured_player(match_ids: list[int], player_id: int, valid_positions: set[str], comp_label: str):
    """Recopila exactamente los partidos válidos, eventos KDE on/off-ball y métricas de un perfil destacado."""
    acc = make_accumulator()
    on_pts = []
    off_pts = []
    used_match_ids = []

    for mid in match_ids:
        events = get_events(mid)
        per_p = extract_match_player_stats(events, comp_label)
        if player_id not in per_p:
            continue
        pstat = per_p[player_id]
        if pstat["major_pos"] not in valid_positions:
            continue
        merge_acc(acc, pstat)
        used_match_ids.append(mid)

        for ev in events:
            if ev.get("period", 1) == 5:
                continue
            p = ev.get("player") or {}
            if p.get("id") != player_id:
                continue
            loc = ev.get("location")
            if not loc or len(loc) < 2:
                continue
            etype = (ev.get("type") or {}).get("name", "")
            x, y = float(loc[0]), float(loc[1])
            if etype in ON_BALL_TYPES and is_open_play(ev):
                on_pts.append((x, y))
            elif etype in OFF_BALL_TYPES:
                off_pts.append((x, y))

    return acc, on_pts, off_pts, used_match_ids


def build_dynamic_signatures(pos_group: str, on_sp: dict, off_sp: dict, radar_list: list[dict], metrics: dict):
    """Construye firmas espacial y numérica 100% respaldadas por los valores reales del JSON."""
    zs = on_sp["zone_shares"]
    spatial = (
        f"Con balón opera en mediana ({on_sp['median_x']:.1f}, {on_sp['median_y']:.1f}) "
        f"(dispersión ±{on_sp['std_x']:.1f}, ±{on_sp['std_y']:.1f} yd): "
        f"{zs['defensive_third']:.1f}% en tercio defensivo, {zs['middle_third']:.1f}% en tercio medio y "
        f"{zs['final_third']:.1f}% en tercio final; sin balón su mediana se sitúa en "
        f"({off_sp['median_x']:.1f}, {off_sp['median_y']:.1f})."
    )
    top_axes = sorted(radar_list, key=lambda r: r["percentile"], reverse=True)[:3]
    low_axis = min(radar_list, key=lambda r: r["percentile"])
    top_str = ", ".join(
        f"{a['label_es']} (P{a['percentile']}, {a['raw_p90']} {a['unit']})" for a in top_axes
    )
    data_sig = (
        f"Sus picos frente al grupo de pares {pos_group} están en {top_str}; "
        f"su eje más contenido es {low_axis['label_es']} (P{low_axis['percentile']}, {low_axis['raw_p90']} {low_axis['unit']})."
    )
    return spatial, data_sig


def main():
    verified_path = CACHE_DIR / "cap3_verified_roster.json"
    if not verified_path.exists():
        raise FileNotFoundError("Ejecuta primero `python3 scripts/verify_cap3_players.py`.")
    verified_roster = {r["role_id"]: r for r in json.load(open(verified_path, encoding="utf-8"))}

    comps = get_competitions()

    # 1. Reunir todos los partidos del pool real de pares y cachearlos en paralelo
    pool_match_jobs = []  # list of (match_id, comp_label, team_filter, comp_name, season_name)
    comp_match_ids = {}   # (comp_name, season_name, team_filter) -> [match_ids]

    for spec in PEER_POOL_SPECS:
        cid, sid = find_comp_season(comps, spec["comp"], spec["season"])
        matches = get_matches(cid, sid)
        tf = spec["team_filter"]
        if tf:
            matches = [
                m for m in matches
                if tf.lower() in m["home_team"]["home_team_name"].lower()
                or tf.lower() in m["away_team"]["away_team_name"].lower()
            ]
        mids = [m["match_id"] for m in matches]
        comp_match_ids[(spec["comp"], spec["season"], tf)] = mids
        for mid in mids:
            pool_match_jobs.append((mid, spec["label"], tf, spec["comp"], spec["season"]))

    unique_mids = sorted({j[0] for j in pool_match_jobs})
    missing = [mid for mid in unique_mids if not (CACHE_DIR / "events" / f"{mid}.json").exists()]
    print(f"Pool total: {len(unique_mids)} partidos reales ({len(unique_mids) - len(missing)} ya en caché, {len(missing)} por descargar)...")

    if missing:
        done = 0
        with ThreadPoolExecutor(max_workers=16) as ex:
            futs = {ex.submit(get_events, mid): mid for mid in missing}
            for fut in as_completed(futs):
                fut.result()
                done += 1
                if done % 40 == 0 or done == len(missing):
                    print(f"  Descargados {done}/{len(missing)} partidos...")

    # 2. Agregar estadísticas de TODOS los jugadores del pool (por jugador + competición)
    print("Procesando estadísticas p90 de todos los jugadores del pool real...")
    peer_accs = {}  # (player_id, comp_label) -> acc

    for (mid, comp_label, tf, _, _) in pool_match_jobs:
        events = get_events(mid)
        per_p = extract_match_player_stats(events, comp_label, team_filter=tf)
        for pid, pstat in per_p.items():
            key = (pid, comp_label)
            if key not in peer_accs:
                peer_accs[key] = make_accumulator()
            merge_acc(peer_accs[key], pstat)

    # Clasificar pares con >= 270 minutos en las 6 posiciones nominales
    peer_groups = defaultdict(list)  # pos_group -> list of dict
    for (pid, comp_label), acc in peer_accs.items():
        if acc["minutes"] < 270.0:
            continue
        if not acc["pos_counts"]:
            continue
        # Elegir grupo nominal mayoritario ponderado por eventos
        group_votes = Counter()
        for pos_name, cnt in acc["pos_counts"].items():
            g = STATSBOMB_TO_GROUP.get(pos_name)
            if g:
                group_votes[g] += cnt
        if not group_votes:
            continue
        major_group = group_votes.most_common(1)[0][0]
        metrics = compute_metrics_p90(acc)
        peer_groups[major_group].append({
            "player_id": pid,
            "name": acc["name"],
            "team": acc["team"],
            "comp_label": comp_label,
            "minutes": round(acc["minutes"], 1),
            "matches": acc["matches"],
            "metrics": metrics,
        })

    print("\nTamaños reales de grupos de pares (>= 270 min):")
    for g in ("GK", "CB", "FB", "MF", "W", "ST"):
        print(f"  {g}: n = {len(peer_groups[g])}")

    # 3. Construir los 18 perfiles destacados con KDE 30×20 + percentiles exactos
    roles_out = []
    featured_lookup = {}  # (player_id, comp_label, pos_group) -> role_id

    print("\nCalculando KDE 30×20 y percentiles de los 18 perfiles...")
    for role_id, ed in ROLE_EDITORIAL.items():
        vinfo = verified_roster[role_id]
        pid = vinfo["player_id"]
        pos_group = ed["pos_group"]

        # Obtener partidos de su equipo en esa competición
        cid, sid = find_comp_season(comps, ed["comp"], ed["season"])
        matches = get_matches(cid, sid)
        t_low = ed["team_query"].lower()
        mids = [
            m["match_id"] for m in matches
            if t_low in m["home_team"]["home_team_name"].lower()
            or t_low in m["away_team"]["away_team_name"].lower()
        ]

        acc, on_pts, off_pts, used_mids = extract_featured_player(
            mids, pid, ed["valid_positions"], ed["comp_label"]
        )
        metrics = compute_metrics_p90(acc)
        on_spatial = summarize_spatial(on_pts, acc["minutes"])
        off_spatial = summarize_spatial(off_pts, acc["minutes"])

        # Calcular percentiles contra su grupo de pares real (kind='rank', clamped 1..99)
        peers = peer_groups[pos_group]
        radar = []
        for (mkey, label_es, unit) in RADAR_AXES[pos_group]:
            peer_vals = [p["metrics"][mkey] for p in peers]
            raw_val = metrics[mkey]
            pct = int(round(float(percentileofscore(peer_vals, raw_val, kind="rank"))))
            pct = max(1, min(99, pct))
            peer_med = round(float(np.median(peer_vals)), 3 if unit in ("xG",) or mkey in ("xa_p90", "npxg_p90") else 2)
            radar.append({
                "key": mkey,
                "label_es": label_es,
                "raw_p90": raw_val,
                "unit": unit,
                "percentile": pct,
                "peer_median": peer_med,
            })

        spatial_sig, data_sig = build_dynamic_signatures(pos_group, on_spatial, off_spatial, radar, metrics)
        featured_lookup[(pid, ed["comp_label"], pos_group)] = role_id

        role_obj = {
            "role_id": role_id,
            "pos_group": pos_group,
            "pos_label_es": POS_LABELS_ES[pos_group],
            "role_short": ed["role_short"],
            "role_name_es": ed["role_name_es"],
            "player_id": pid,
            "player_name": ed["display_name"],
            "statsbomb_name": acc["name"],
            "team": ed["team_es"],
            "team_statsbomb": acc["team"],
            "region": ed["region"],
            "confederation": ed["confederation"],
            "gender": ed["gender"],
            "entity": ed["entity"],
            "competition": ed["comp_label"],
            "matches_count": acc["matches"],
            "match_ids": used_mids,
            "minutes_played": round(acc["minutes"], 1),
            "peer_group_n": len(peers),
            "spatial_summary": {
                "on_ball": on_spatial,
                "off_ball": off_spatial,
            },
            "radar": radar,
            "metrics_p90": metrics,
            "anatomy": {
                "function_es": ed["function_es"],
                "tactical_dilemma_es": ed["tactical_dilemma_es"],
                "spatial_signature_es": spatial_sig,
                "data_signature_es": data_sig,
                "trap_es": ed["trap_es"],
                "dressing_room_es": ed["dressing_room_es"],
            },
        }
        roles_out.append(role_obj)
        radar_brief = " | ".join(f"{r['key'][:10]}:P{r['percentile']}({r['raw_p90']})" for r in radar)
        print(f"  [{pos_group}] {ed['display_name']:<18} ({acc['minutes']:.0f}') -> {radar_brief}")

    # 4. Construir JSON 1: roles_dossier.json
    dossier = {
        "source": {
            "provider": "StatsBomb Open Data",
            "dataset_url": "https://github.com/statsbomb/open-data",
            "competition": f"Pool multicomp. masculino (8 competiciones · {len(unique_mids)} partidos)",
            "season": "2015/16 – 2024",
            "match_id": f"{len(unique_mids)} partidos verificados",
            "pitch_standard": "StatsBomb 120x80",
        },
        "grid": {
            "cols": 30,
            "rows": 20,
            "cell_width_yd": 4.0,
            "cell_height_yd": 4.0,
            "kde_sigma": 1.35,
        },
        "peer_group_meta": {
            "min_minutes": 270,
            "total_matches": len(unique_mids),
            "competitions": [s["label"] for s in PEER_POOL_SPECS],
            "counts_by_position": {g: len(peer_groups[g]) for g in ("GK", "CB", "FB", "MF", "W", "ST")},
        },
        "roles": roles_out,
    }

    dossier_path = OUT_DIR / "roles_dossier.json"
    with open(dossier_path, "w", encoding="utf-8") as f:
        json.dump(dossier, f, ensure_ascii=False, separators=(",", ":"))

    # 5. Construir JSON 2: role_scatter_pool.json (ST, FB, CB, MF)
    role_by_id = {r["role_id"]: r for r in roles_out}
    scatter_positions = {}
    for g, cfg in SCATTER_CONFIGS.items():
        points = []
        included_featured = set()
        for p in peer_groups[g]:
            fid = featured_lookup.get((p["player_id"], p["comp_label"], g))
            # Si es destacado, usar las métricas exactas filtradas por su posición válida del dosier
            if fid:
                r = role_by_id[fid]
                m = r["metrics_p90"]
                included_featured.add(fid)
                points.append({
                    "player_id": r["player_id"],
                    "name": r["player_name"],
                    "team": r["team"],
                    "competition": r["competition"],
                    "minutes": r["minutes_played"],
                    "x": m[cfg["x_key"]],
                    "y": m[cfg["y_key"]],
                    "size": m[cfg["size_key"]],
                    "featured_role_id": fid,
                    "role_short": r["role_short"],
                })
            else:
                m = p["metrics"]
                points.append({
                    "player_id": p["player_id"],
                    "name": p["name"],
                    "team": p["team"],
                    "competition": p["comp_label"],
                    "minutes": p["minutes"],
                    "x": m[cfg["x_key"]],
                    "y": m[cfg["y_key"]],
                    "size": m[cfg["size_key"]],
                    "featured_role_id": None,
                    "role_short": None,
                })

        # Garantizar que todos los perfiles destacados de esa posición aparezcan aunque hayan jugado
        # en otra posición mayoritaria o tengan 253 min
        for r in roles_out:
            if r["pos_group"] == g and r["role_id"] not in included_featured:
                m = r["metrics_p90"]
                points.append({
                    "player_id": r["player_id"],
                    "name": r["player_name"],
                    "team": r["team"],
                    "competition": r["competition"],
                    "minutes": r["minutes_played"],
                    "x": m[cfg["x_key"]],
                    "y": m[cfg["y_key"]],
                    "size": m[cfg["size_key"]],
                    "featured_role_id": r["role_id"],
                    "role_short": r["role_short"],
                })

        scatter_positions[g] = {
            "pos_label_es": POS_LABELS_ES[g],
            "peer_n": len(peer_groups[g]),
            "x_key": cfg["x_key"],
            "x_label": cfg["x_label"],
            "y_key": cfg["y_key"],
            "y_label": cfg["y_label"],
            "size_key": cfg["size_key"],
            "size_label": cfg["size_label"],
            "x_median": round(float(np.median([pt["x"] for pt in points])), 2),
            "y_median": round(float(np.median([pt["y"] for pt in points])), 2),
            "points": points,
        }

    scatter_out = {
        "source": dossier["source"],
        "peer_group_meta": dossier["peer_group_meta"],
        "positions": scatter_positions,
    }
    scatter_path = OUT_DIR / "role_scatter_pool.json"
    with open(scatter_path, "w", encoding="utf-8") as f:
        json.dump(scatter_out, f, ensure_ascii=False, separators=(",", ":"))

    print(f"\n[OK] Exportado {dossier_path} ({dossier_path.stat().st_size / 1024:.1f} KB)")
    print(f"[OK] Exportado {scatter_path} ({scatter_path.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
