# xTactica — Estructura del Cuaderno Web (STRUCTURE.md)

## 1. Filosofía de Arquitectura: Cuaderno de Referencia (No Blog)
**xTactica** se estructura como un **cuaderno técnico de consulta permanente**, no como un blog cronológico:
- Sin fechas de publicación destacadas, sin etiquetas de categorías flotantes, sin paginación por "posts recientes".
- La unidad de contenido es la **Ficha Táctica** (entrada modular perteneciente a uno de los 5 módulos del currículum).
- La navegación siempre muestra el mapa completo de módulos en una barra lateral persistente para saltar entre conceptos como en un manual técnico.

---

## 2. Mapa de Navegación y Rutas
Header superior de una sola línea compacta:
- Izquierda: Isotipo + Wordmark `xTactica`
- Derecha: `Cuaderno` · `Pizarra 120×80` · `Glosario` · `Fuentes`

| Ruta | Tipo de vista | Propósito y contenido |
| :--- | :--- | :--- |
| `/` | **Portada del Cuaderno** | Masthead compacto (*Expected Tactics: cuaderno táctico de datos de fútbol*), índice completo de los 5 módulos en retícula de `1px` y pizarra `120×80` interactiva visible desde el primer pantallazo. |
| `/cuaderno/[modulo]/[ficha]` | **Ficha Táctica (MDX)** | Sidebar lateral con los 5 módulos + plantilla fija de 6 bloques (Pregunta → Concepto → Métrica y trampas → Caso real → Lectura de vestuario → Fuentes) + navegación Anterior/Siguiente. |
| `/pizarra` | **Laboratorio `120×80`** | Pizarra StatsBomb a ancho completo para inspeccionar capas espaciales, tiros `xG`, redes de pases y acciones defensivas del partido base sin texto editorial alrededor. |
| `/glosario` | **Índice de Métricas** | Tabla filtrable en `tabular-nums` con definiciones concisas (`xG`, `xT`, `PPDA`, `PSxG`, `Field Tilt`, `PAdj`), su trampa principal y enlace directo a su ficha en el cuaderno. |
| `/fuentes` | **Metodología y Bibliografía** | Estándar de cancha StatsBomb `120×80`, documentación de limpieza de datos abiertos y listado curado de bibliografía táctica y papers citados en todo el cuaderno. |

---

## 3. Estructura de Una Ficha Táctica (Plantilla MDX)
Todas las fichas en `src/content/cuaderno/` heredan `NotebookLayout.astro` y siguen exactamente este orden:
1. **La pregunta del analista** (`<AnalystQuestion />`): Pregunta concreta que dispara el análisis.
2. **El concepto táctico**: Explicación clara y sin relleno + diagrama en cancha StatsBomb `120×80`.
3. **La métrica y sus trampas** (`<MetricTraps />`): Qué mide, qué variables de confusión la distorsionan y cuándo falla.
4. **Caso real en datos**: Visualización interactiva sobre un partido y jugadores reales (desde `/public/data/`). Código solo si es estrictamente necesario para entender el cálculo.
5. **Lectura de vestuario** (`<DressingRoomTakeaway />`): 1–2 frases traduciendo el dato a consignas accionables para un cuerpo técnico.
6. **Fuentes y referencias** (`<SourcesFooter />`): Cita obligatoria del dataset exacto (competición, partido, proveedor) y de las referencias teóricas/papers utilizados.

---

## 4. Árbol de Carpetas del Repositorio (Astro + MDX + Python offline)

```text
xtactica/
├── BRAND.md                             # Especificación visual y de marca
├── STRUCTURE.md                         # Arquitectura de cuaderno y rutas
├── SPEC.md                              # Reglas editoriales, contratos JSON y plan MVP
├── ANTIGRAVITY_START.md                 # Prompt inicial para arrancar el agente
├── astro.config.mjs                     # output: 'static' + @astrojs/mdx + @astrojs/preact
├── package.json
├── public/
│   ├── favicon.svg                      # Isotipo oficial xTactica (256x256)
│   └── data/                            # Datos estáticos pre-calculados (cero backend)
│       └── arg-fra-2022/
│           ├── shots.json
│           ├── pass_network.json
│           └── defensive_actions.json
├── scripts/                             # Pipeline offline (ejecución local única)
│   ├── requirements.txt                 # statsbombpy, pandas, numpy
│   └── build_match_data.py              # Descarga match_id 3869685 y genera los 3 JSON
└── src/
    ├── styles/
    │   └── global.css                   # Tokens :root de BRAND.md, fuentes y filetes 1px
    ├── layouts/
    │   ├── BaseLayout.astro             # Shell global, header compacto, Google Fonts
    │   └── NotebookLayout.astro         # Sidebar de 5 módulos + contenedor de ficha + prev/next
    ├── content/
    │   ├── config.ts                    # Esquema Zod para frontmatter de fichas (módulo, orden, estado, fuentes)
    │   └── cuaderno/                    # Fichas MDX agrupadas por módulo
    │       ├── 01-fundamentos/
    │       │   └── geometria-y-zonas.mdx
    │       ├── 02-estructura/
    │       │   └── alineacion-vs-forma-real.mdx
    │       └── 03-momentos/
    │           └── creacion-y-xg.mdx
    ├── components/
    │   ├── Logo.astro                   # Isotipo SVG (variantes default / bicolor / steel)
    │   ├── Header.astro                 # Navegación superior de 1 línea
    │   ├── SidebarNav.astro             # Índice persistente de los 5 módulos y fichas
    │   ├── ModuleGrid.astro             # Retícula editorial de portada
    │   ├── notebook/                    # Bloques semánticos reutilizables en MDX
    │   │   ├── AnalystQuestion.astro
    │   │   ├── MetricTraps.astro
    │   │   ├── DressingRoomTakeaway.astro
    │   │   └── SourcesFooter.astro
    │   └── interactive/                 # Islas interactivas (Preact/React + SVG 120×80)
    │       ├── Pitch120x80.tsx          # Cancha base StatsBomb 120×80 con coordenadas en vivo
    │       ├── ZoneExplorer.tsx         # Capas: Tercios, 5 carriles, 18 zonas/Z14, Cutback
    │       ├── ShotMap.tsx              # Mapa de tiros xG + tooltip + xG Race Chart
    │       └── PassNetwork.tsx          # Red de pases + posiciones medias + selector de equipo
    └── pages/
        ├── index.astro                  # Portada del cuaderno
        ├── pizarra.astro                # Laboratorio interactivo 120×80
        ├── glosario.astro               # Tabla filtrable de métricas
        ├── fuentes.astro                # Metodología y bibliografía
        └── cuaderno/[...slug].astro     # Renderizado dinámico de fichas MDX
```
