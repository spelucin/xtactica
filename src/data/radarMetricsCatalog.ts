import type { PosGroup } from '../components/interactive/roleTypes';

export interface RadarMetricSpec {
  key: string;
  label: string;
  unit: string;
  definition: string;
  separates: string;
}

export const POS_RADAR_SUMMARIES: Record<PosGroup, string> = {
  GK: 'Combina radio de acción adelantado (líbero), perfil de distribución con el pie y rendimiento bajo palos.',
  CB: 'Contrasta capacidad de salida limpia (pases y conducciones progresivas + altura) frente al volumen defensivo de área.',
  FB: 'Separa amplitud exterior, penetración al área y cierre hacia carriles interiores frente a tareas de contención.',
  MF: 'Distingue organización desde la base, conducción en half-spaces, creación en Zona 14 y trabajo defensivo sin balón.',
  W: 'Aísla amenaza directa de gol (tiros/npxG), creación (xA), desborde 1v1 y cercanía real a la línea de cal (|y − 40|).',
  ST: 'Diferencia volumen y calidad de remate en área frente a apoyos asociativos en tercio medio y juego aéreo.',
};

export const RADAR_METRICS_CATALOG: Record<PosGroup, RadarMetricSpec[]> = {
  GK: [
    {
      key: 'sweeper_actions_p90',
      label: 'Acc. fuera del área',
      unit: 'p90',
      definition:
        'Acciones defensivas o de arquero registradas por delante del área grande (x > 18 yd) cada 90 minutos.',
      separates: 'Dispara en Arquero Líbero frente a Atajador de Línea.',
    },
    {
      key: 'median_action_x',
      label: 'Altura media (med. x)',
      unit: 'yd',
      definition:
        'Mediana en yardas sobre el eje longitudinal x de todas las intervenciones del arquero en 120×80.',
      separates: 'Mide cuánto adelanta su posición de partida para cubrir la espalda de centrales.',
    },
    {
      key: 'short_pass_pct',
      label: 'Pases cortos (<25 yd)',
      unit: '%',
      definition:
        'Porcentaje de pases del arquero cuya distancia euclidiana es inferior a 25 yardas.',
      separates: 'Diferencia salidas asociativas en corto frente a envíos directos en largo.',
    },
    {
      key: 'pass_accuracy_pct',
      label: 'Precisión de pase',
      unit: '%',
      definition:
        'Porcentaje de pases completados por el arquero sobre el total de pases intentados.',
      separates: 'Refleja fiabilidad en inicio de juego (correlacionada con la longitud media del pase).',
    },
    {
      key: 'saves_p90',
      label: 'Paradas',
      unit: 'p90',
      definition:
        'Atajadas contabilizadas en eventos Goal Keeper cada 90 minutos (sensible al volumen de tiros que concede el equipo).',
      separates: 'Indica carga reactiva bajo palos en bloques que conceden más remates.',
    },
    {
      key: 'xg_prevented_sot_p90',
      label: 'xG prev. a puerta',
      unit: 'p90',
      definition:
        'Suma del xG previo al tiro de los remates a puerta enfrentados menos los goles encajados, normalizado p90 (StatsBomb Open Data no incluye PSxG comercial).',
      separates: 'Aproxima rendimiento de atajada ajustado por la ubicación de los disparos recibidos.',
    },
  ],
  CB: [
    {
      key: 'passes_completed_p90',
      label: 'Pases completados',
      unit: 'p90',
      definition: 'Volumen de pases completados en juego abierto por cada 90 minutos.',
      separates: 'Elevado en centrales de equipos dominantes y organizadores; bajo en marcadores de bloque bajo.',
    },
    {
      key: 'progressive_passes_p90',
      label: 'Pases progresivos',
      unit: 'p90',
      definition:
        'Pases completados en juego abierto que acercan el balón significativamente hacia el arco rival rompiendo líneas de presión.',
      separates: 'Eje clave del Central Organizador (Ball-Playing CB).',
    },
    {
      key: 'progressive_carries_p90',
      label: 'Cond. progresivas',
      unit: 'p90',
      definition:
        'Conducciones en juego abierto que ganan metros sustanciales hacia la portería rival.',
      separates: 'Distingue al Central Exterior Conducidor (Wide / Carrying CB) que divide saltando líneas.',
    },
    {
      key: 'median_on_ball_x',
      label: 'Altura con balón (x)',
      unit: 'yd',
      definition:
        'Coordenada x mediana de las acciones con balón del central en 120×80 (60 yd = mediocampo).',
      separates: 'Separa defensas instaladas cerca de mediocampo frente a zagas hundidas en bloque bajo.',
    },
    {
      key: 'clearances_blocks_p90',
      label: 'Despejes + Bloqueos',
      unit: 'p90',
      definition: 'Suma de despejes y bloqueos de remate o pase registrados cada 90 minutos.',
      separates: 'Firma clásica del Central Marcador (Stopper) que protege el área chica.',
    },
    {
      key: 'aerials_interceptions_p90',
      label: 'Aéreos + Interc.',
      unit: 'p90',
      definition: 'Duelos aéreos disputados más intercepciones anticipativas por cada 90 minutos.',
      separates: 'Evalúa dominio físico por alto y capacidad de lectura para cortar pases.',
    },
  ],
  FB: [
    {
      key: 'progressive_passes_p90',
      label: 'Pases progresivos',
      unit: 'p90',
      definition: 'Pases completados en juego abierto que hacen avanzar el ataque hacia campo rival.',
      separates: 'Alto en laterales asociativos o invertidos que inician ataques desde altura media.',
    },
    {
      key: 'progressive_carries_p90',
      label: 'Cond. progresivas',
      unit: 'p90',
      definition: 'Conducciones en juego abierto ganando terreno hacia la meta rival.',
      separates: 'Firma del Carrilero Profundo que acelera por banda en transición o ataque posicional.',
    },
    {
      key: 'box_entries_crosses_p90',
      label: 'Entr. área / Centros',
      unit: 'p90',
      definition:
        'Pases o centros en juego abierto que entran al área rival (x ≥ 102, y ∈ [18, 62]) por 90 minutos.',
      separates: 'Mide producción directa de último tercio desde el costado o half-space.',
    },
    {
      key: 'interior_touch_pct',
      label: '% Toques interiores',
      unit: '%',
      definition:
        'Porcentaje de acciones con balón dentro de los tres carriles interiores (y ∈ [18, 62]: ambos half-spaces y centro).',
      separates: 'Separa al Lateral Invertido o cierre interior del Carrilero pegado a la cal.',
    },
    {
      key: 'final_third_touches_p90',
      label: 'Toques último tercio',
      unit: 'p90',
      definition: 'Acciones con balón registradas en el tercio ofensivo (x ≥ 80 yd) cada 90 minutos.',
      separates: 'Distingue laterales proyectados arriba de un Lateral Posicional (Stay-at-Home).',
    },
    {
      key: 'defensive_actions_p90',
      label: 'Acciones defensivas',
      unit: 'p90',
      definition:
        'Suma de presiones, duelos defensivos, intercepciones, bloqueos, recuperaciones y despejes p90.',
      separates: 'Destaca carga de contención y cierre defensivo en banda o tercer central.',
    },
  ],
  MF: [
    {
      key: 'passes_completed_p90',
      label: 'Pases completados',
      unit: 'p90',
      definition: 'Total de pases completados en juego abierto por 90 minutos.',
      separates: 'Dispara en Pivotes Organizadores (Regista) que actúan como eje de circulación.',
    },
    {
      key: 'progressive_passes_p90',
      label: 'Pases progresivos',
      unit: 'p90',
      definition: 'Pases completados que rompen líneas acercando el balón al arco rival.',
      separates: 'Distingue pasadores verticales (Regista / Enganche) de pivotes conservadores.',
    },
    {
      key: 'progressive_carries_p90',
      label: 'Cond. progresivas',
      unit: 'p90',
      definition: 'Conducciones en juego abierto que avanzan el balón hacia campo contrario.',
      separates: 'Firma de Interiores de Half-Space (Mezzala) y Box-to-Box que rompen conduciendo.',
    },
    {
      key: 'xa_p90',
      label: 'xA (pases clave)',
      unit: 'p90',
      definition:
        'Expected Assists: suma del xG de todos los disparos asistidos directamente por el pase del jugador (vía pass_assisted_shot_id).',
      separates: 'Eleva a Enganches de Zona 14 y Mezzalas creativos frente a pivotes de base.',
    },
    {
      key: 'zone14_box_touches_p90',
      label: 'Toques Z14 + Área',
      unit: 'p90',
      definition:
        'Acciones con balón en Zona 14 (x ∈ [80, 100], y ∈ [26.7, 53.3]) y dentro del área rival p90.',
      separates: 'Separa llegadores e interiores ofensivos de pivotes de contención (P2 en destructores).',
    },
    {
      key: 'defensive_work_p90',
      label: 'Recup. + Int. + Pres.',
      unit: 'p90',
      definition:
        'Suma de recuperaciones de balón, intercepciones y presiones registradas por 90 minutos.',
      separates: 'Cuantifica volumen sin balón de Pivotes Destructores y Box-to-Box frente a mediapuntas libres.',
    },
  ],
  W: [
    {
      key: 'non_pen_shots_p90',
      label: 'Remates sin penal',
      unit: 'p90',
      definition: 'Número de disparos intentados excluyendo penales cada 90 minutos.',
      separates: 'Separa Delanteros Interiores y goleadores de banda frente a extremos centradores.',
    },
    {
      key: 'npxg_p90',
      label: 'npxG',
      unit: 'p90',
      definition: 'Goles esperados sin penales acumulados en juego abierto y balón parado p90.',
      separates: 'Mide calidad + volumen de finalización (máximo en diagonales al área).',
    },
    {
      key: 'xa_p90',
      label: 'xA',
      unit: 'p90',
      definition: 'Suma del xG de los remates generados por los pases clave del extremo p90.',
      separates: 'Identifica creadores exteriores e invertidos capaces de habilitar ocasiones claras.',
    },
    {
      key: 'dribbles_attempted_p90',
      label: 'Regates intentados',
      unit: 'p90',
      definition: 'Intentos de regate 1v1 (evento Dribble) registrados cada 90 minutos.',
      separates: 'Firma de Extremos de Línea de Cal y desequilibradores que fijan dobles marcas.',
    },
    {
      key: 'box_touches_p90',
      label: 'Toques en área rival',
      unit: 'p90',
      definition: 'Intervenciones con balón dentro del área grande rival (x ≥ 102, y ∈ [18, 62]) p90.',
      separates: 'Distingue extremos que pisan área para rematar/descargar de creadores más retrasados.',
    },
    {
      key: 'avg_width_from_center',
      label: 'Amplitud |y − 40|',
      unit: 'yd',
      definition:
        'Distancia media en yardas respecto al eje central del campo (y = 40); funciona igual para banda izquierda (y < 40) y derecha (y > 40).',
      separates: 'Separa limpiamente Extremos de Cal (>26 yd) de Creadores/Delanteros Interiores (<20 yd).',
    },
  ],
  ST: [
    {
      key: 'npxg_p90',
      label: 'npxG',
      unit: 'p90',
      definition: 'Goles esperados sin penales generados por el delantero cada 90 minutos.',
      separates: 'Máximo en Cazagoles (Poacher) y rematadores puros dentro del área.',
    },
    {
      key: 'npxg_per_shot',
      label: 'npxG / Tiro',
      unit: 'xG',
      definition: 'Calidad media de cada remate sin penal (npxG dividido entre tiros sin penal).',
      separates: 'Identifica delanteros que seleccionan tiros dentro de la Zona Dorada y área chica.',
    },
    {
      key: 'box_touch_share_pct',
      label: '% Toques en área',
      unit: '%',
      definition:
        'Proporción de todas las acciones con balón del delantero que ocurren dentro del área rival.',
      separates: 'Separa claramente al Cazagoles (>20%) del Falso 9 que baja a recibir fuera.',
    },
    {
      key: 'middle_third_touches_p90',
      label: 'Toques tercio medio',
      unit: 'p90',
      definition: 'Acciones con balón registradas en la franja central del campo (x ∈ [40, 80]) p90.',
      separates: 'Eje distintivo del Falso 9 asociativo que abandona la última línea.',
    },
    {
      key: 'prog_passes_plus_xa_p90',
      label: 'Pases prog. + xA',
      unit: 'p90',
      definition:
        'Índice compuesto de pases progresivos completados más xA generado cada 90 minutos.',
      separates: 'Destaca delanteros conectores capaces de activar a extremos entrando por dentro.',
    },
    {
      key: 'aerial_duels_p90',
      label: 'Duelos aéreos',
      unit: 'p90',
      definition: 'Disputas aéreas contabilizadas por 90 minutos en envíos largos y centros.',
      separates: 'Firma inconfundible del Delantero de Referencia (Target Man).',
    },
  ],
};
