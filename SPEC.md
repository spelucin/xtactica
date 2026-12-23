# xTactica — Especificación Técnica Inicial (SPEC.md)

## 1. Resumen del Proyecto
Construir **xTactica** (*Expected Tactics: cuaderno táctico de datos de fútbol*), una aplicación web estática de referencia diseñada como **cuaderno técnico** (no blog, no Jupyter Notebook) para analistas de datos que ya saben limpiar y analizar información pero necesitan dominar la táctica del fútbol, sus métricas y qué preguntas hacerle a los datos.

- **Documentos obligatorios:** Leer y cumplir estrictamente `BRAND.md` (diseño visual) y `STRUCTURE.md` (arquitectura de cuaderno) antes de escribir código.
- **Arquitectura:** 100% estática (`output: 'static'`). Sin backend, sin base de datos y sin scraping en tiempo de ejecución. Los datos se descargan y pre-procesan una sola vez en local mediante Python hacia `/public/data/`.
- **Idioma principal:** Español (manteniendo siglas y métricas estándar de la industria: `xG`, `xT`, `PPDA`, `PSxG`, `Field Tilt`, `PAdj`).

---

## 2. Reglas Editoriales y Técnicas No Negociables
Estas 4 reglas aplican a todas las fichas, gráficos, textos y archivos de datos sin excepción:

1. **Ejemplos 100% reales siempre (jugadores reales, partidos reales):**
   - Prohibido usar jugadores inventados ("Jugador A"), partidos ficticios o datasets sintéticos en las fichas publicadas.
   - Todo concepto táctico y toda visualización debe apoyarse en un partido real verificable, con nombres reales de jugadores, equipos, competición, fecha y minuto exacto.
2. **Citar fuentes obligatoriamente en todo el cuaderno:**
   - Cada ficha MDX debe cerrar con el componente `<SourcesFooter />` citando: (a) la fuente exacta de los datos (proveedor, competición, partido y `match_id` si aplica) y (b) las fuentes teóricas/académicas que respaldan el concepto o la métrica.
   - Cada archivo JSON en `/public/data/` debe incluir un objeto `source` con proveedor, licencia/origen y `match_id`, y los gráficos deben mostrar una línea discreta de atribución al pie.
3. **Un único estándar de campo en toda la web — StatsBomb `120×80`:**
   - Todas las canchas SVG, diagramas tácticos, coordenadas `(x, y)` y datasets internos deben usar exclusivamente el sistema de coordenadas **StatsBomb `120×80`** (eje `x` de `0` a `120` de izquierda a derecha en sentido de ataque; eje `y` de `0` a `80` de banda superior a banda inferior).
   - Si en el futuro se incorpora un dato de otro proveedor (ej. Opta `100×100` o Understat `0–1`), se normaliza a `120×80` en el pipeline de Python antes de exportar el JSON; nunca en el frontend.
4. **Mostrar código solo cuando sea estrictamente necesario:**
   - El foco del cuaderno es el criterio táctico y analítico, no ser un tutorial de programación.
   - No incluir bloques de código de relleno (imports, carga de CSV, boilerplate de gráficos). Mostrar código únicamente cuando una fórmula, transformación espacial o regla de cálculo sea difícil de comprender solo con texto/diagramas, y mantenerlo breve y colapsable o secundario frente al análisis táctico.

---

## 3. Stack Tecnológico
- **Framework:** Astro (`output: 'static'`) + `@astrojs/mdx` + TypeScript.
- **Islas interactivas:** `@astrojs/preact` (o `@astrojs/react`) renderizando SVG nativo (`viewBox="0 0 120 80"`).
- **Estilos:** CSS nativo con variables `:root` exactas de `BRAND.md` (modo oscuro exclusivo `#0A0D0B`, verde `#3B9E62`, rojo `#E84C3D`, `border-radius: 0px`, filetes `1px`, fuentes `Anybody` y `Golos Text` con `tabular-nums`).
- **Pipeline de datos offline (`/scripts`):** Python 3 (`statsbombpy`, `pandas`, `numpy`) ejecutado localmente para generar los JSON estáticos en `/public/data/`.
- **Despliegue:** Listo para Vercel, Netlify, Cloudflare Pages o GitHub Pages.

---

## 4. Currículum Completo del Cuaderno (5 Módulos)
El índice del cuaderno y la barra lateral deben listar los 5 módulos completos. Las fichas fuera del MVP se muestran como *próximamente* (no clickeables, sin enlaces rotos):

1. **Módulo 1 — Fundamentos de Datos de Fútbol y Trampas Estadísticas**
   - Las 3 capas de datos: Event data, Tracking data (25Hz) y datos físicos.
   - **Geometría de cancha y binning espacial (`120×80`)** — Tercios, 5 carriles (*half-spaces*), 18 zonas (Zona 14) y Golden/Cutback Zones. *(MVP)*
   - Normalización y contexto: `p90`, estadísticas ajustadas por posesión (`PAdj`) y Game State.
   - Trampas estadísticas: tamaño muestral, varianza de finalización, sesgo de estilo de equipo y sesgo de supervivencia.

2. **Módulo 2 — Estructura, Formas y Roles de Jugadores**
   - Modelo de juego vs. formación vs. estrategia.
   - **Alineación en papel vs. forma real** — Por qué un `4-3-3` es `3-2-5` con balón y `4-4-2` sin balón; redes de pases y posiciones medias. *(MVP)*
   - Líneas, compacidad vertical/horizontal y recepción entre líneas.
   - Posiciones nominales vs. roles tácticos (central salidor vs. marcador, lateral invertido vs. profundo, pivote posicional vs. destructor, falso 9 vs. rematador).

3. **Módulo 3 — Los 4 Momentos del Juego y Balón Parado (ABP)**
   - Organización ofensiva (salida y progresión): `xT`, pases/conducciones progresivas, Field Tilt, tempo.
   - **Organización ofensiva (creación y finalización)** — `xG`, `xA`/`xAG`, `PSxG`, calidad vs. volumen de tiro. *(MVP)*
   - Organización defensiva (presión y bloques): bloques alto/medio/bajo, triggers, sombras de cobertura, `PPDA`, altura defensiva.
   - Transiciones: presión tras pérdida (*gegenpressing*), vigilancia ofensiva (*rest defense*), faltas tácticas.
   - Balón parado (ABP): córners, tiros libres, saques de banda y `xG` a balón parado.

4. **Módulo 4 — Mecánicas Tácticas y Modelos de Valoración**
   - Tipos de superioridad (numérica, posicional, cualitativa, dinámica).
   - Manipulación del espacio: amplitud, profundidad, fijación, sobrecargar para aislar, tercer hombre.
   - Modelos de valoración por acción: `xT`, `VAEP`, `OBV`, Packing.
   - Analítica de arqueros: `PSxG - GA`, acciones de arquero líbero, centros reclamados y distribución.

5. **Módulo 5 — Flujos de Trabajo del Analista**
   - Revisión post-partido (proceso vs. resultado).
   - Análisis de oposición pre-partido (patrones repetibles en 3–5 partidos).
   - Scouting y reclutamiento por datos (filtros por rol, curvas de edad, radares de percentiles).
   - Traducción a lenguaje de vestuario (convertir datos en 3–4 consignas accionables).

---

## 5. Contrato de Datos Estáticos (`/public/data/arg-fra-2022/`)
Partido real base del MVP: **Argentina vs. Francia — Final Copa Mundial FIFA 2022** (`2022-12-18`), StatsBomb Open Data `match_id: 3869685` (estándar `120×80`, ataque izquierda → derecha).

### 5.1 `shots.json`
```json
{
  "source": {
    "provider": "StatsBomb Open Data",
    "dataset_url": "https://github.com/statsbomb/open-data",
    "competition": "FIFA World Cup 2022",
    "match_id": 3869685,
    "pitch_standard": "StatsBomb 120x80"
  },
  "match": {
    "id": 3869685,
    "home_team": "Argentina",
    "away_team": "France",
    "score": "3-3 (4-2 pen.)",
    "date": "2022-12-18"
  },
  "shots": [
    {
      "id": "uuid",
      "team": "Argentina",
      "player": "Lionel Andrés Messi Cuccittini",
      "minute": 22,
      "second": 36,
      "period": 1,
      "x": 108.0,
      "y": 40.0,
      "xg": 0.7835,
      "outcome": "Goal",
      "body_part": "Left Foot",
      "play_pattern": "Other",
      "shot_type": "Penalty"
    }
  ]
}
```
*(Nota: Excluir la tanda de penales `period == 5` en el mapa de tiros del partido regular + prórroga).*

### 5.2 `pass_network.json`
```json
{
  "source": {
    "provider": "StatsBomb Open Data",
    "dataset_url": "https://github.com/statsbomb/open-data",
    "competition": "FIFA World Cup 2022",
    "match_id": 3869685,
    "pitch_standard": "StatsBomb 120x80"
  },
  "teams": {
    "Argentina": {
      "formation_sheet": "4-3-3",
      "window_minutes": "0-63",
      "nodes": [
        {
          "player_id": 5503,
          "name": "Lionel Messi",
          "position": "Right Wing",
          "avg_x": 76.4,
          "avg_y": 54.2,
          "passes_completed": 34,
          "progressive_passes": 7
        }
      ],
      "edges": [
        { "from": 5503, "to": 5470, "count": 9 }
      ]
    },
    "France": {
      "formation_sheet": "4-2-3-1",
      "window_minutes": "0-40",
      "nodes": [],
      "edges": []
    }
  }
}
```
*(Nota: Calcular cada red de pases completados solo hasta el minuto de la primera sustitución de ese equipo para no mezclar posiciones medias).*

### 5.3 `defensive_actions.json`
```json
{
  "source": {
    "provider": "StatsBomb Open Data",
    "dataset_url": "https://github.com/statsbomb/open-data",
    "competition": "FIFA World Cup 2022",
    "match_id": 3869685,
    "pitch_standard": "StatsBomb 120x80"
  },
  "teams": {
    "Argentina": {
      "ppda": 9.4,
      "avg_defensive_height_x": 46.8,
      "actions": [
        {
          "minute": 14,
          "period": 1,
          "player": "Rodrigo Javier De Paul",
          "type": "Pressure",
          "x": 68.2,
          "y": 52.1,
          "counterpress": true
        }
      ]
    }
  }
}
```

---

## 6. Requisitos de Componentes Interactivos (SVG StatsBomb `120×80`)
- **`<Pitch120x80 />`:** Cancha SVG responsive con proporciones exactas de StatsBomb `120×80` (área grande `18×44`, área chica `6×20`, punto de penal en `x=12` y `x=108`, círculo central radio `10` en `(60, 40)`). Muestra coordenadas `(x, y)` del cursor en vivo y una línea discreta de atribución al pie (`Fuente: StatsBomb Open Data · Estándar 120×80`).
- **`<ZoneExplorer />`:** Controles segmentados conectados para activar/combinar capas sobre `120×80`: *Tercios horizontales*, *5 carriles (Half-Spaces)*, *Grilla 18 zonas (Zona 14 en rojo `#E84C3D`)* y *Golden / Cutback Zone*.
- **`<ShotMap />`:** Renderiza los tiros reales de `shots.json` (sin tanda de penales `period 5`), escalando el radio por `xg`. Equipo propio (Argentina) en verde `#3B9E62`, rival (Francia) en rojo `#E84C3D`, goles con doble contorno. Incluye tooltip interactivo + `xG Race Chart` acumulado sincronizado.
- **`<PassNetwork />`:** Dibuja nodos en `(avg_x, avg_y)` escalados por pases completados y conexiones entre pares con `count >= 3`. Permite alternar entre Argentina y Francia para contrastar la formación en papel contra la forma real en el campo.

---

## 7. Plan de Ejecución — Fase 1 (MVP)
Ejecutar en orden estricto. No construir los 20 artículos de golpe:

1. **Paso 1 — Scaffold y Sistema de Diseño:** Inicializar Astro + MDX + TypeScript + Preact. Implementar `src/styles/global.css` con tokens exactos de `BRAND.md`, tipografías `Anybody` y `Golos Text`, `BaseLayout.astro`, `NotebookLayout.astro`, `Header.astro`, `SidebarNav.astro` y `Logo.astro`.
2. **Paso 2 — Datos Reales (Pipeline Python):** Ejecutar `scripts/build_match_data.py` para descargar `match_id = 3869685` desde StatsBomb Open Data y generar los 3 JSON reales en `public/data/arg-fra-2022/`. No reemplazar los datos reales por datos falsos en el entregable final.
3. **Paso 3 — Componentes Interactivos Base:** Construir `<Pitch120x80 />`, `<ZoneExplorer />`, `<ShotMap />` (con `xG Race Chart`) y `<PassNetwork />`.
4. **Paso 4 — Portada y Primeras 3 Fichas MVP:**
   - `/` (Portada del cuaderno + índice de 5 módulos + `<ZoneExplorer />`).
   - Ficha 1 (Módulo 1): *Geometría de cancha y binning espacial (`120×80`)* usando `<ZoneExplorer />` + ejemplos reales de zonas en Argentina vs. Francia 2022.
   - Ficha 2 (Módulo 2): *Alineación en papel vs. forma real* usando `<PassNetwork />` (4-3-3 en papel de Argentina vs. estructura real con Di María abierto y Messi por dentro).
   - Ficha 3 (Módulo 3): *Creación de ocasiones y Expected Goals (`xG`)* usando `<ShotMap />` (comparando la evolución de xG de Argentina y Francia minuto a minuto).
   - `/pizarra`, `/glosario` y `/fuentes` funcionales.

---

## 8. Bibliografía y Fuentes Autorizadas para Citar
- **Datos abiertos:** StatsBomb Open Data (`github.com/statsbomb/open-data`), FBref (`fbref.com`), Understat (`understat.com`), Metrica Sports / SkillCorner (muestras públicas de tracking).
- **Teoría táctica:** *Spielverlagerung*, *Inverting the Pyramid* (Jonathan Wilson), *Zonal Marking* (Michael Cox), *The Coaches' Voice*, *Total Football Analysis*, *The Analyst (Opta)*.
- **Analítica y métricas:** *Soccermatics* (David Sumpter), *Friends of Tracking*, Archivo técnico de *StatsBomb*, Karun Singh (*Introducing Expected Threat — xT*), Decroos et al. (*Actions Speak Louder than Goals — VAEP*, KDD 2019), Fernández & Bornn (*Wide Open Spaces — Pitch Control*, 2018), Colin Trainor (*PPDA*, StatsBomb), *Soccerment Research & Glossary*.
