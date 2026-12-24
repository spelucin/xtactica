import { withBase } from '../lib/paths';
export type GlossaryCategory =
  | 'Coordenadas'
  | 'Zonas y carriles'
  | 'Estructura'
  | 'Roles y scouting'
  | 'Finalización'
  | 'Valoración'
  | 'Defensa y bloque'
  | 'Transiciones y ABP'
  | 'Tracking 25 Hz';

export type GlossaryChapterCode = '01' | '02' | '03' | '04';

export interface GlossaryEntry {
  id: string;
  term: string;
  category: GlossaryCategory;
  chapterCode: GlossaryChapterCode;
  sheetOrder: string;
  sheetHref: string;
  definition: string;
  trap: string;
}

const CH01 = withBase('/cuaderno/geometria-de-campo-y-zonas');
const CH02 = withBase('/cuaderno/formaciones');
const CH03 = withBase('/cuaderno/roles');
const CH04 = withBase('/cuaderno/momentos-del-juego');

export const GLOSSARY_CATEGORIES: GlossaryCategory[] = [
  'Coordenadas',
  'Zonas y carriles',
  'Estructura',
  'Roles y scouting',
  'Finalización',
  'Valoración',
  'Defensa y bloque',
  'Transiciones y ABP',
  'Tracking 25 Hz',
];

export const GLOSSARY_CHAPTER_FILTERS: Array<{ value: 'all' | GlossaryChapterCode; label: string }> = [
  { value: 'all', label: 'Todos' },
  { value: '01', label: 'Cap 01' },
  { value: '02', label: 'Cap 02' },
  { value: '03', label: 'Cap 03' },
  { value: '04', label: 'Cap 04' },
];

export interface NotationEntry {
  symbol: string;
  meaning: string;
}

export const GLOSSARY_NOTATIONS: NotationEntry[] = [
  { symbol: 'n', meaning: "Tamaño real de muestra o pares (≥ 270')" },
  { symbol: 'P0–P99', meaning: 'Percentil empírico del grupo (P50 = mediana)' },
  { symbol: 'p90', meaning: 'Tasa normalizada por cada 90 minutos' },
  { symbol: "PJ · '", meaning: 'Partidos jugados y minutos reales válidos' },
  { symbol: 'Δ · σ', meaning: 'Brecha (yd, xT o pts) y dispersión estándar' },
  { symbol: 'npxG · xA', meaning: 'Goles esperados sin penal y asistencias esperadas' },
  { symbol: 'PSxG · PAdj', meaning: 'xG tras golpeo y ajuste por posesión rival' },
  { symbol: 'C_B · HS · Z14', meaning: 'Intermediación en grafo, Half-Space y Zona 14' },
];

export const GLOSSARY_ENTRIES: GlossaryEntry[] = [
  {
    id: 'statsbomb-120x80',
    term: 'StatsBomb 120×80',
    category: 'Coordenadas',
    chapterCode: '01',
    sheetOrder: '1.1',
    sheetHref: `${CH01}/coordenadas-y-proveedores`,
    definition:
      'Plano estándar en yardas con origen (0, 0) arriba a la izquierda, eje x de 0 a 120 en ataque y marcas reglamentarias exactas (área grande 102–120, penal en 108, 40).',
    trap: 'Mezclar datos de Opta (origen abajo-izquierda, 100×100) o tracking sin normalizar antes de calcular distancias o ángulos.',
  },
  {
    id: 'normalizacion-proveedores',
    term: 'Normalización de proveedores',
    category: 'Coordenadas',
    chapterCode: '01',
    sheetOrder: '1.1',
    sheetHref: `${CH01}/coordenadas-y-proveedores`,
    definition:
      'Conversión de grillas Opta/Wyscout (100×100), Understat/Metrica ([0, 1]) o tracking en metros (105×68 centrado en 0, 0) al plano único 120×80.',
    trap: 'Olvidar invertir el eje y en Opta (0.8·(100 − y)) o el sentido de ataque en el segundo tiempo de tracking refleja izquierda y derecha.',
  },
  {
    id: 'tercios-cuatro-zonas',
    term: 'Tercios horizontales y 4 zonas UEFA',
    category: 'Zonas y carriles',
    chapterCode: '01',
    sheetOrder: '1.2',
    sheetHref: `${CH01}/tercios-cuatro-zonas-y-inclinacion-de-campo`,
    definition:
      'Partición longitudinal en 3 tercios de 40 yd (defensivo, medio y final) o 4 zonas operativas de 30 yd (iniciación, creación, progresión y finalización).',
    trap: 'Tratar la presencia en el último tercio (x ≥ 80) como sinónimo automático de peligro sin comprobar penetración interior o calidad de tiro.',
  },
  {
    id: 'field-tilt',
    term: 'Field Tilt',
    category: 'Zonas y carriles',
    chapterCode: '01',
    sheetOrder: '1.2',
    sheetHref: `${CH01}/tercios-cuatro-zonas-y-inclinacion-de-campo`,
    definition:
      'Porcentaje de pases (o toques) completados en el último tercio (x ≥ 80) que corresponden a un equipo respecto al total combinado de ambos en sus respectivos últimos tercios.',
    trap: 'Leerlo sin contexto de marcador (Game State) o mezclar informes que usan pases con otros que usan toques totales.',
  },
  {
    id: 'cinco-carriles-half-spaces',
    term: '5 carriles verticales y Half-Spaces',
    category: 'Zonas y carriles',
    chapterCode: '01',
    sheetOrder: '1.3',
    sheetHref: `${CH01}/carriles-espacios-intermedios-y-20-zonas`,
    definition:
      'Proyección de los bordes del área grande (y = 18, 62) y chica (y = 30, 50) en cinco pasillos; los half-spaces (y: 18–30 y 50–62) maximizan visión diagonal y dilemas defensivos.',
    trap: 'Dividir 80 yd en cinco franjas iguales de 16 yd desalinea los carriles frente a las líneas reales del área.',
  },
  {
    id: 'cuadricula-20-zonas',
    term: 'Cuadrícula de 20 zonas (5×4)',
    category: 'Zonas y carriles',
    chapterCode: '01',
    sheetOrder: '1.3',
    sheetHref: `${CH01}/carriles-espacios-intermedios-y-20-zonas`,
    definition:
      'Intersección de los 5 carriles verticales con 4 franjas longitudinales (Juego de Posición): máximo 2 jugadores en la misma línea horizontal y 3 en el mismo carril vertical.',
    trap: 'Abandonar las bandas exteriores (y < 18 o y > 62): sin amplitud fijada, el rival cierra el carril central y anula los half-spaces.',
  },
  {
    id: 'modelo-18-zonas-zona-14',
    term: 'Modelo de 18 zonas y Zona 14',
    category: 'Zonas y carriles',
    chapterCode: '01',
    sheetOrder: '1.4',
    sheetHref: `${CH01}/18-zonas-y-zona-14`,
    definition:
      'Matriz 6×3 (columnas cada 20 yd) en variante equidistante (y: 26.7–53.3) o táctica alineada al área (y: 18–62); Zona 14 (x: 80–100 central) es la frontal clave para el último pase.',
    trap: 'Usar Zona 14 como zona de remate en lugar de filtración rápida, o comparar estudios sin declarar si usan la variante equidistante o táctica.',
  },
  {
    id: 'zonas-13-15-de-bruyne',
    term: 'Zonas 13 y 15 (Zona De Bruyne)',
    category: 'Zonas y carriles',
    chapterCode: '01',
    sheetOrder: '1.4',
    sheetHref: `${CH01}/18-zonas-y-zona-14`,
    definition:
      'Casillas adyacentes a Zona 14 (x: 80–100) en su cruce con los half-spaces; la Zona De Bruyne (x: 88–104, y: 50–64) habilita centros tensos entre arquero y defensores.',
    trap: 'Evaluar la creatividad solo por acciones dentro de Zona 14 cuando los bloques modernos desplazan al pasador hacia los pasillos 13 y 15.',
  },
  {
    id: 'area-chica',
    term: 'Área chica (6-Yard Box)',
    category: 'Finalización',
    chapterCode: '01',
    sheetOrder: '1.5',
    sheetHref: `${CH01}/microzonas-del-area`,
    definition:
      'Rectángulo inmediato a la línea de gol (x: 114–120, y: 30–50) de remates al primer toque, rebotes y dominio aéreo del arquero; máximo xG medio por disparo (> 0.35–0.60).',
    trap: 'Extrapolar muestras mínimas de goles en área chica sin revisar la generación previa de volumen y entradas al corredor central.',
  },
  {
    id: 'zona-dorada',
    term: 'Zona Dorada (Danger Zone)',
    category: 'Finalización',
    chapterCode: '01',
    sheetOrder: '1.5',
    sheetHref: `${CH01}/microzonas-del-area`,
    definition:
      'Corredor central del área alineado con los postes (x: 102–114, y: 30–50), donde cercanía y ángulo abierto concentran la mayor proporción de goles sin penal.',
    trap: 'Agrupar todos los «tiros dentro del área» en una sola cifra, diluyendo la enorme brecha entre la Zona Dorada y los flancos laterales.',
  },
  {
    id: 'cutback',
    term: 'Cutback (pase atrás)',
    category: 'Finalización',
    chapterCode: '01',
    sheetOrder: '1.5',
    sheetHref: `${CH01}/microzonas-del-area`,
    definition:
      'Llegada a línea de fondo dentro del área (x: 112–120, y: 18–30 o 50–62) para descargar raso atrás hacia (108, 40) con los defensores corriendo hacia su propio arco.',
    trap: 'Equiparar centros aéreos desde banda (≈ 1–2% de conversión en jugada abierta) con descargas rasas desde línea de fondo.',
  },
  {
    id: 'angulos-muertos-xg',
    term: 'Ángulos muertos, Medialuna y xG',
    category: 'Finalización',
    chapterCode: '01',
    sheetOrder: '1.5',
    sheetHref: `${CH01}/microzonas-del-area`,
    definition:
      'Los flancos del área (x: 102–112 lateral) y la medialuna (x: 94–102 central) registran caída fuerte del ángulo útil y bajo xG (< 0.03–0.10) frente a disparos centrales.',
    trap: 'Evaluar la puntería de un delantero con pocos partidos de xG o ignorar altura del balón, parte del cuerpo y presión defensiva.',
  },
  {
    id: 'maup',
    term: 'MAUP (Unidad de Área Modificable)',
    category: 'Valoración',
    chapterCode: '01',
    sheetOrder: '1.6',
    sheetHref: `${CH01}/maup-y-amenaza-esperada`,
    definition:
      'Sesgo de estadística espacial (Openshaw, 1984) por el cual los conteos cambian bruscamente según dónde se traza el borde de una zona fija (p. ej., x = 101.4 frente a x = 102).',
    trap: 'Tomar filtros binarios («dentro/fuera del área» o «en Zona 14») como verdad absoluta sin complementar con superficies más finas o continuas.',
  },
  {
    id: 'expected-threat',
    term: 'Expected Threat (xT y ΔxT)',
    category: 'Valoración',
    chapterCode: '01',
    sheetOrder: '1.6',
    sheetHref: `${CH01}/maup-y-amenaza-esperada`,
    definition:
      'Valoración espacial mediante cadenas de Markov sobre una grilla 12×8 (Rudd, 2011; Singh, 2018); mide el impacto de pases y conducciones por ΔxT = xT_fin − xT_inicio.',
    trap: 'Solo ve la posición del balón: ignora a los 22 jugadores en cancha y no penaliza pérdidas peligrosas en transición.',
  },
  {
    id: 'ppda-altura-defensiva',
    term: 'PPDA y altura defensiva media',
    category: 'Defensa y bloque',
    chapterCode: '01',
    sheetOrder: '1.7',
    sheetHref: `${CH01}/espacio-defensivo-bloque-y-seguimiento`,
    definition:
      'PPDA (Trainor, 2014) divide pases rivales permitidos en su 60% (x_rival ≤ 72) entre acciones defensivas propias en el 60% adelantado (x ≥ 48); la altura media promedia x defensivo.',
    trap: 'Interpretar PPDA bajo como sinónimo de buena defensa: mide intensidad presional, no si el equipo protege bien su espalda.',
  },
  {
    id: 'compacidad-convex-hull',
    term: 'Compacidad (Δx, Δy) y Convex Hull',
    category: 'Defensa y bloque',
    chapterCode: '01',
    sheetOrder: '1.7',
    sheetHref: `${CH01}/espacio-defensivo-bloque-y-seguimiento`,
    definition:
      'Distancia longitudinal (Δx) y amplitud (Δy) del bloque rival/propio, y polígono convexo mínimo que encierra a los 10 jugadores de campo (excluyendo arquero).',
    trap: 'Incluir al arquero distorsiona el área del polígono; además, calcular Convex Hull sobre posiciones medias comprime los extremos reales.',
  },
  {
    id: 'packing',
    term: 'Packing (superación de rivales)',
    category: 'Defensa y bloque',
    chapterCode: '01',
    sheetOrder: '1.7',
    sheetHref: `${CH01}/espacio-defensivo-bloque-y-seguimiento`,
    definition:
      'Métrica (Reinartz & Hegeler, Impect 2016) que cuantifica cuántos rivales —y específicamente defensores— quedan eliminados detrás de la línea del balón tras un pase o conducción.',
    trap: 'Contar rivales superados sin distinguir entre eliminar a un delantero en salida o romper la última línea defensiva.',
  },
  {
    id: 'voronoi-regiones-dominantes',
    term: 'Voronoi y regiones dominantes',
    category: 'Tracking 25 Hz',
    chapterCode: '01',
    sheetOrder: '1.7',
    sheetHref: `${CH01}/espacio-defensivo-bloque-y-seguimiento`,
    definition:
      'Teselación que asigna cada punto (x, y) al futbolista más cercano en distancia euclidiana o en tiempo mínimo de llegada incorporando velocidad y aceleración (Taki & Hasegawa, 2000).',
    trap: 'Confundir un Voronoi ilustrativo sobre posiciones medias de event data con regiones dinámicas reales calculadas a 25 Hz.',
  },
  {
    id: 'pitch-control-epv',
    term: 'Pitch Control y EPV (Wide Open Spaces)',
    category: 'Tracking 25 Hz',
    chapterCode: '01',
    sheetOrder: '1.7',
    sheetHref: `${CH01}/espacio-defensivo-bloque-y-seguimiento`,
    definition:
      'Probabilidad físico-probabilística de controlar el balón en cada (x, y) (Spearman, 2018) combinada con valor esperado de posesión (Fernández, Bornn & Cervone, 2018–2019) para medir creación de espacio sin balón.',
    trap: 'Exige tracking óptico sincronizado de los 22 futbolistas y el balón a 25 Hz; no es reproducible fielmente solo con event data.',
  },
  {
    id: 'modelo-juego-vs-formacion',
    term: 'Modelo de juego vs. formación',
    category: 'Estructura',
    chapterCode: '02',
    sheetOrder: '2.1',
    sheetHref: `${CH02}/taxonomia-y-familias`,
    definition:
      'El modelo de juego reúne los principios estables de identidad a lo largo de la temporada; la formación (Starting XI) es solo la foto inicial antes de que la estructura mute con y sin balón.',
    trap: 'Agrupar partidos por el código de planilla (GROUP BY formation) como si una etiqueta fija explicara cómo ataca o defiende un equipo.',
  },
  {
    id: 'familias-back4-back35',
    term: 'Pirámide (2-3-5), WM (3-2-2-3) y familias Back 4 / Back 3-5',
    category: 'Estructura',
    chapterCode: '02',
    sheetOrder: '2.1',
    sheetHref: `${CH02}/taxonomia-y-familias`,
    definition:
      'Agrupación de los más de 20 códigos nominales en dos familias defensivas base (línea de 4 y línea de 3/5) más formas emergentes con balón (3-2-5, 2-3-5) que rescatan la geometría histórica de cinco carriles.',
    trap: 'Separar códigos sinónimos dependientes del etiquetador (p. ej. 4-3-3 vs. 4-1-4-1) o sacar conclusiones en categorías con muestra mínima (n < 15).',
  },
  {
    id: 'mutacion-rest-defense',
    term: 'Mutación con/sin balón y Rest Defense',
    category: 'Estructura',
    chapterCode: '02',
    sheetOrder: '2.2',
    sheetHref: `${CH02}/mutacion-con-y-sin-balon`,
    definition:
      'Doble estructura sistemática en posesión y sin balón demostrada en tracking (Bialkowski, 2014; Shaw, 2019), más la vigilancia ofensiva (3+2 / 2+3) que queda detrás del balón al atacar.',
    trap: 'Inferir la estructura defensiva desde una red de pases o fiarse de centroides defensivos calculados con menos de 5 acciones (n_def < 5).',
  },
  {
    id: 'emparejamiento-hombre-libre',
    term: 'Emparejamiento en espejo y hombre libre (+1)',
    category: 'Estructura',
    chapterCode: '02',
    sheetOrder: '2.3',
    sheetHref: `${CH02}/emparejamientos-y-cambios`,
    definition:
      'Interacción geométrica entre dos dibujos enfrentados (p. ej. 3-4-2-1 vs. 3-5-2) superpuestos en 120×80 invirtiendo al rival a (120−x, 80−y) para localizar dónde sobra un jugador.',
    trap: 'Evaluar una formación aislada en pizarra blanca sin considerar si la asimetría lateral responde a plan propio o al empuje rival.',
  },
  {
    id: 'tactical-shift-game-state',
    term: 'Tactical Shift, asimetría lateral y Game State',
    category: 'Estructura',
    chapterCode: '02',
    sheetOrder: '2.3',
    sheetHref: `${CH02}/emparejamientos-y-cambios`,
    definition:
      'Cambio sostenido de dibujo durante el partido (evaluado en ventanas Pre/Post-Shift), brecha de laterales (x_LD − x_LI) y registro obligatorio del marcador parcial (score_in_window).',
    trap: 'Promediar eventos a través de un cambio de esquema o comparar alturas de bloque sin controlar por marcador (Game State).',
  },
  {
    id: 'compacidad-recortada',
    term: 'Compacidad recortada y Zwischenlinienraum',
    category: 'Defensa y bloque',
    chapterCode: '02',
    sheetOrder: '2.4',
    sheetHref: `${CH02}/lineas-compacidad-y-envolvente-convexa`,
    definition:
      'Profundidad longitudinal (Δx) excluyendo al arquero y al punta más adelantado para neutralizar outliers, junto a la distancia directa entre línea defensiva y mediocampo (espacio entre líneas).',
    trap: 'Incluir al arquero o a un delantero descolgado dispara Δx en más de 10–25 yardas y oculta que los otros nueve futbolistas defienden en bloque ultracompacto.',
  },
  {
    id: 'red-pases-grafos',
    term: 'Red de pases (Degree, Betweenness, Closeness, Clustering)',
    category: 'Estructura',
    chapterCode: '02',
    sheetOrder: '2.5',
    sheetHref: `${CH02}/redes-de-pases-y-grafos`,
    definition:
      'Grafo en juego abierto sobre ventana limpia; Degree mide volumen, Betweenness (C_B) detecta cuellos de botella, Closeness/Clustering miden triangulación y ponderar aristas por ΔxT aísla la progresión real.',
    trap: 'Incluir balón parado o confundir la arista más gruesa (pases horizontales entre centrales) con el corredor ofensivo más peligroso.',
  },
  {
    id: 'falacia-centroide',
    term: 'Falacia del centroide (Elipses σ y Mediana)',
    category: 'Estructura',
    chapterCode: '02',
    sheetOrder: '2.5',
    sheetHref: `${CH02}/redes-de-pases-y-grafos`,
    definition:
      'Distorsión al promediar coordenadas de un jugador que rota entre bandas o alturas: su media cae en tierra de nadie. Las elipses (σx, σy) alertan cuando σy ≥ 18 yd frente a la mediana.',
    trap: 'Leer (avg_x, avg_y) como ubicación real sin revisar dispersión ni contrastar media contra mediana dentro de una ventana limpia.',
  },
  {
    id: 'algoritmo-hungaro-wasserstein-cnn',
    term: 'Algoritmo húngaro (EM), Wasserstein y CNN por fase',
    category: 'Tracking 25 Hz',
    chapterCode: '02',
    sheetOrder: '2.6',
    sheetHref: `${CH02}/deteccion-automatica-y-seguimiento`,
    definition:
      'Tres generaciones de detección automática en tracking 25 Hz: asignación dinámica de roles sin dorsal fijo (Bialkowski, 2014), agrupamiento por distancia de Wasserstein (Shaw, 2019) y CNN por fase (Bauer, 2023).',
    trap: 'Promediar tracking por número de dorsal ante permutas laterales colapsa a ambos jugadores sobre la misma franja central y borra la amplitud del equipo.',
  },
  {
    id: 'posicion-vs-rol-vs-perfil',
    term: 'Posición nominal vs. Rol táctico vs. Perfil',
    category: 'Roles y scouting',
    chapterCode: '03',
    sheetOrder: '3.1',
    sheetHref: `${CH03}/posiciones-frente-a-roles`,
    definition:
      'La posición nominal es la etiqueta de planilla (p. ej. Right Back); el rol táctico son las responsabilidades espaciales/funcionales con y sin balón; el perfil reúne los atributos del individuo.',
    trap: 'Ejecutar GROUP BY position en scouting o radares mezcla roles opuestos (Carrilero Profundo vs. Lateral Invertido vs. Lateral Posicional) y descarta al especialista buscado.',
  },
  {
    id: 'clasificacion-roles-4-capas',
    term: 'Sistemas de clasificación de roles (dorsales, léxico, 3 ejes y 4 capas)',
    category: 'Roles y scouting',
    chapterCode: '03',
    sheetOrder: '3.2',
    sheetHref: `${CH03}/anatomia-de-un-rol`,
    definition:
      'Marco para clasificar cualquier rol sin ambigüedad: pasar de dorsales y jerga táctica a 3 ejes medibles (espacial 120×80, funcional p90 y fase) documentados en 4 capas (función, dilema, KDE y radar).',
    trap: 'Evaluar un rol con la plantilla métrica de otro o tratar las categorías tácticas como compartimentos rígidos en lugar de un continuo conductual.',
  },
  {
    id: 'asimetria-bandas-zona-derecha',
    term: 'Asimetría de bandas y zona derecha (y > 50)',
    category: 'Roles y scouting',
    chapterCode: '03',
    sheetOrder: '3.2',
    sheetHref: `${CH03}/anatomia-de-un-rol`,
    definition:
      'Diferencias estratégicas del costado derecho: escasez de zurdos (~20% de plantilla), centros con rosca cerrada (inswingers) frente a cutbacks a pierna natural y acoplamiento obligatorio extremo–lateral en y > 62.',
    trap: 'Promediar coordenada y cruda entre extremos izquierdos (y < 25) y derechos (y > 50) o medir amplitud sin usar |y − 40| oculta la separación real entre banda y half-space.',
  },
  {
    id: 'mapa-calor-kde',
    term: 'Mapa de calor KDE (30×20 en 120×80)',
    category: 'Roles y scouting',
    chapterCode: '03',
    sheetOrder: '3.2',
    sheetHref: `${CH03}/anatomia-de-un-rol`,
    definition:
      'Estimación de densidad suavizada por núcleo gaussiano (celdas 4×4 yd, σ = 1.35, normalizada a [0, 1]) en escala térmica perceptual (frío → caliente), separando fases Con balón y Sin balón con mediana y elipse σ.',
    trap: 'Usar paletas arcoíris/jet crea fronteras artificiales, y mezclar balón parado o acciones defensivas en un solo mapa distorsiona por completo la huella ofensiva.',
  },
  {
    id: 'radar-percentiles-p90',
    term: 'Radar de percentiles (6 ejes) y valor bruto p90',
    category: 'Roles y scouting',
    chapterCode: '03',
    sheetOrder: '3.3',
    sheetHref: `${CH03}/dosier-global-de-roles`,
    definition:
      'Polígono hexagonal con 6 métricas específicas por posición nominal puntuadas en percentil empírico (1–99) frente a un grupo de pares real (≥ 270 min), siempre emparejado con p90 bruto y mediana.',
    trap: 'Confundir un polígono más grande con un jugador superior o leer un P85 sin comprobar el valor bruto p90 ni el tamaño de muestra.',
  },
  {
    id: 'peer-group-clustering',
    term: 'Grupo de pares (Peer Group) y clustering conductual',
    category: 'Roles y scouting',
    chapterCode: '03',
    sheetOrder: '3.4',
    sheetHref: `${CH03}/grupos-de-pares-y-trampas`,
    definition:
      'Conjunto de referencia con el que se calcula un percentil; el clustering conductual (z-scores + k-means/PCA) agrupa jugadores por comportamiento espacial/métrico real y no por etiqueta nominal.',
    trap: 'Comparar un torneo corto de 4–6 partidos contra una liga completa de 30 jornadas sin advertir la mayor varianza muestral en npxG y xA.',
  },
  {
    id: 'roles-hibridos-team-style',
    term: 'Roles híbridos y Team-Style Bias',
    category: 'Roles y scouting',
    chapterCode: '03',
    sheetOrder: '3.4',
    sheetHref: `${CH03}/grupos-de-pares-y-trampas`,
    definition:
      'Roles que cambian de perfil entre posesión y defensa (central exterior conducidor, lateral posicional tercer central) y sesgo introducido por la posesión y altura media del equipo.',
    trap: 'Atribuir al talento individual volúmenes p90 de pase o acciones defensivas que dependen en gran medida del dominio territorial del equipo.',
  },
  {
    id: 'pase-rompe-lineas-progresivas',
    term: 'Pase rompe-líneas y acciones progresivas',
    category: 'Valoración',
    chapterCode: '04',
    sheetOrder: '4.1',
    sheetHref: `${CH04}/salida-y-progresion`,
    definition:
      'Pases y conducciones en juego abierto que reducen al menos 10 yardas la distancia hacia la portería rival (120, 40) o introducen el balón en el área, diferenciando avance real de circulación horizontal.',
    trap: 'Medir solo pases progresivos invisibiliza la ruptura por conducción de centrales exteriores e interiores.',
  },
  {
    id: 'capas-datos-event-tracking',
    term: 'Capas de datos (Event Data vs. Tracking 25 Hz)',
    category: 'Tracking 25 Hz',
    chapterCode: '04',
    sheetOrder: '4.1',
    sheetHref: `${CH04}/salida-y-progresion`,
    definition:
      'Distinción metodológica entre datos de eventos con balón (StatsBomb) y coordenadas continuas de los 22 jugadores a 25 Hz: los desmarques y arrastres sin balón no suman ΔxT en event data.',
    trap: 'Asumir que todo el valor táctico de una posesión queda capturado por quien dio el pase y olvidar a quien fijó o arrastró al defensor.',
  },
  {
    id: 'expected-goals-xg-npxg',
    term: 'Expected Goals (xG y npxG)',
    category: 'Finalización',
    chapterCode: '04',
    sheetOrder: '4.2',
    sheetHref: `${CH04}/creacion-y-finalizacion`,
    definition:
      'Probabilidad estimada de gol previa al remate según distancia, ángulo, golpeo, patrón y oposición; npxG excluye penales (~0.78 xG) y npxG/tiro separa calidad media de volumen bruto.',
    trap: 'Equiparar 1.5 xG de 25 remates lejanos con 1.5 xG de 5 ocasiones claras, o mezclar penales accidentales en el balance creativo.',
  },
  {
    id: 'expected-assists-xa-xag',
    term: 'Expected Assists (xA y xAG)',
    category: 'Finalización',
    chapterCode: '04',
    sheetOrder: '4.2',
    sheetHref: `${CH04}/creacion-y-finalizacion`,
    definition:
      'Asigna al pasador el valor xG del tiro habilitado para aislar la calidad del último pase de la puntería posterior del rematador (xAG filtra estrictamente pases que culminan en disparo).',
    trap: 'Evaluar la creatividad de un pasador solo por asistencias reales, muy expuestas al acierto o fallo del delantero en muestras cortas.',
  },
  {
    id: 'psxg-post-shot',
    term: 'PSxG (Post-Shot Expected Goals)',
    category: 'Finalización',
    chapterCode: '04',
    sheetOrder: '4.2',
    sheetHref: `${CH04}/creacion-y-finalizacion`,
    definition:
      'Probabilidad de gol calculada después del golpeo sobre tiros dirigidos a puerta incorporando velocidad y colocación; PSxG − Goles evalúa al arquero y PSxG − xG la ejecución del tirador.',
    trap: 'Juzgar el rendimiento de un arquero usando xG previo al golpeo en un solo partido, sin distinguir mala puntería rival de paradas reales.',
  },
  {
    id: 'varianza-finalizacion-monte-carlo',
    term: 'Varianza de finalización y simulación Monte Carlo (xPts)',
    category: 'Finalización',
    chapterCode: '04',
    sheetOrder: '4.2',
    sheetHref: `${CH04}/creacion-y-finalizacion`,
    definition:
      'En un deporte de marcador bajo, la varianza Σ p_i(1 − p_i) provoca desvíos frecuentes entre proceso y resultado; simular 10,000 partidos Bernoulli desde los tiros estima probabilidades y puntos esperados (xPts).',
    trap: 'Cambiar un plan táctico tras una derrota de un solo partido donde el equipo dominó claramente el npxG y la simulación Monte Carlo.',
  },
  {
    id: 'sombra-cobertura-triggers',
    term: 'Sombra de cobertura (Cover Shadow) y disparadores de presión',
    category: 'Defensa y bloque',
    chapterCode: '04',
    sheetOrder: '4.3',
    sheetHref: `${CH04}/organizacion-defensiva-y-ppda`,
    definition:
      'Cono espacial detrás de un presionador que anula una línea de pase mientras acosa al poseedor, coordinado por disparadores colectivos (pase a banda, control de espaldas o pase atrás).',
    trap: 'Ignorar a los mediocentros y puntas que cierran líneas de pase por colocación porque esa acción preventiva no genera entrada ni intercepción en event data.',
  },
  {
    id: 'recuperacion-alta-high-turnover',
    term: 'Recuperación alta (High Turnover)',
    category: 'Defensa y bloque',
    chapterCode: '04',
    sheetOrder: '4.3',
    sheetHref: `${CH04}/organizacion-defensiva-y-ppda`,
    definition:
      'Robo o intercepción ejecutada en el último tercio rival (x ≥ 80 en StatsBomb 120×80), evaluada junto a cuántas secuencias derivan en remate dentro de los 15 segundos posteriores.',
    trap: 'Celebrar un PPDA muy bajo sin verificar si la presión alta realmente produce robos productivos en x ≥ 80.',
  },
  {
    id: 'padj-ajuste-posesion',
    term: 'PAdj (Ajuste por posesión defensivo)',
    category: 'Defensa y bloque',
    chapterCode: '04',
    sheetOrder: '4.3',
    sheetHref: `${CH04}/organizacion-defensiva-y-ppda`,
    definition:
      'Reescalado de entradas, intercepciones, bloqueos y despejes a un escenario neutral de 50% de posesión rival (acciones × 50 / posesión rival %) para eliminar la distorsión de volumen defensivo.',
    trap: 'Comparar defensores de equipos con 74% y 26% de posesión por volumen bruto o p90 sin ajustar por exposición sin balón.',
  },
  {
    id: 'contrapresion-faltas-tacticas',
    term: 'Contrapresión (Gegenpressing) y faltas tácticas',
    category: 'Transiciones y ABP',
    chapterCode: '04',
    sheetOrder: '4.4',
    sheetHref: `${CH04}/transiciones-y-estado-del-marcador`,
    definition:
      'Presión inmediata en los 5 segundos posteriores a una pérdida (atributo counterpress en StatsBomb) combinada con vigilancia ofensiva (3+2 / 2+3) o falta táctica antes de x = 60 para frenar el contraataque.',
    trap: 'Promediar tasas de contrapresión sobre los 90 minutos sin segmentar por Game State (empate, ventaja y desventaja).',
  },
  {
    id: 'velocidad-directa-transicion',
    term: 'Velocidad directa y ventana de transición (10–15 s)',
    category: 'Transiciones y ABP',
    chapterCode: '04',
    sheetOrder: '4.4',
    sheetHref: `${CH04}/transiciones-y-estado-del-marcador`,
    definition:
      'Avance longitudinal neto hacia el arco rival dividido por los segundos transcurridos (yd/s) y balance de xG generado/concedido dentro de los 10–15 s posteriores a una recuperación viva en juego abierto.',
    trap: 'Contar reinicios tras saque de banda o falta como transiciones rápidas aunque el bloque rival ya esté ordenado.',
  },
  {
    id: 'acciones-balon-parado-abp',
    term: 'Acciones a balón parado (ABP) y contaminación de datasets',
    category: 'Transiciones y ABP',
    chapterCode: '04',
    sheetOrder: '4.5',
    sheetHref: `${CH04}/balon-parado-abp`,
    definition:
      'Córners (cerrado, abierto, corto), tiros libres y saques de banda evaluados en carril separado del juego abierto bajo corte directo (≤12 s) para no distorsionar redes de pases ni mapas de calor.',
    trap: 'Confiar en la etiqueta persistente play_pattern de StatsBomb sin ventana temporal infla artificialmente la cuota de ABP (de 32.7% real a 57.1% en ISL 2021/22).',
  },
];
