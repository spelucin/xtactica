# xTactica — Especificación de Marca y UI (BRAND.md)

## 1. Identidad y Posicionamiento
- **Nombre / Wordmark:** `xTactica` (`x` minúscula en acento verde `#3B9E62`, `Tactica` en tiza `#EEF2EE`).
- **Subtítulo oficial (ES):** *Expected Tactics: cuaderno táctico de datos de fútbol.*
- **Subtítulo oficial (EN):** *Expected Tactics: a tactical football data notebook.*
- **Formato del producto:** Cuaderno táctico interactivo de referencia estructurado en módulos y fichas técnicas. **No es un blog** (sin fechas de publicación como eje principal, sin feed cronológico, sin estética de revista personal ni dashboard SaaS).
- **Audiencia:** Analistas de datos (Python, SQL, BI) que dominan la limpieza y el análisis técnico, pero necesitan aprender táctica de fútbol y *qué preguntas hacerle a los datos*.
- **Personalidad y tono:** Manual editorial deportivo suizo + pizarra táctica profesional. Riguroso, directo, sin humo futbolero. Habla de tú a tú entre analistas y traduce cada métrica a lenguaje de vestuario.

---

## 2. Isotipo SVG (Geometría 256×256)
Cuatro flechas convergentes a 45° con cruz negativa central de `16px`. Evoca presión orientada sobre un espacio y coordenadas de campo.

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="none">
  <path d="M 120 136 L 120 176 L 40 256 L 0 256 L 0 216 L 80 136 Z M 256 216 L 256 256 L 216 256 L 136 176 L 136 136 L 176 136 Z M 120 80 L 120 120 L 80 120 L 0 40 L 0 0 L 40 0 Z M 256 40 L 176 120 L 136 120 L 136 80 L 216 0 L 256 0 Z" fill="currentColor" />
</svg>
```

**Usos permitidos del isotipo:**
- **Principal (Sidebar / Header / Wordmark):** Relleno `#EEF2EE` (una sola instancia visible de marca principal por vista).
- **Sello discreto / Footer / Marca de agua:** Acero nativo `#545454`.
- **Respeto geométrico:** Nunca distorsionar proporciones, nunca aplicar sombras de neón, resplandores ni gradientes.

---

## 3. Paleta de Colores (Modo Oscuro Exclusivo — Regla 85 / 10 / 5)
No implementar modo claro. Toda la interfaz vive sobre carbón mineral calibrado para lectura prolongada sin halación (contraste WCAG AAA en cuerpo y titulares).

```css
:root {
  /* 85% Neutros minerales y lectura confortable */
  --bg-canvas: #0B0F0C;        /* Fondo principal de página (mineral oscuro sin negro puro) */
  --bg-surface: #121814;       /* Superficie de paneles, pizarra, fórmulas y bloques */
  --bg-elevated: #18201B;      /* Hover sutil y controles activos */
  --border-hairline: #232E27;  /* Retículas y divisores de 1px */
  --border-strong: #34443A;    /* Bordes con foco o estado interactivo elevado */
  --text-heading: #EEF2EE;     /* Tiza: titulares, cifras KPI, strong y fórmulas KaTeX */
  --text-primary: #EEF2EE;     /* Alias retrocompatible de --text-heading */
  --text-body: #D6DDD7;        /* Lectura larga: párrafos, listas y celdas (~13.8:1 WCAG AAA) */
  --text-muted: #98A59B;       /* Texto secundario y metadatos (WCAG AA >= 5.5:1) */
  --text-subtle: #6D7A71;      /* Índices inactivos y etiquetas de apoyo */
  --brand-steel: #545454;      /* Gris acero original del isotipo */

  /* 10% Acento primario: Verde Césped Estadio */
  --accent-green: #3B9E62;     /* Equipo propio, progresión, CTA principal, estado activo */
  --accent-green-soft: rgba(59, 158, 98, 0.14);

  /* 5% Acento semántico: Rojo Pizarra */
  --accent-red: #E84C3D;       /* Equipo rival, Zona 14, peligro, trampas estadísticas */
  --accent-red-soft: rgba(232, 76, 61, 0.14);
}
```

**Reglas semánticas en gráficos tácticos (Espectro Mineral de Visualización de Datos — 6 tonos):**
La interfaz (chrome, navegación, bordes, botones y texto) mantiene estrictamente la regla `85 / 10 / 5`. Dentro de pizarras y gráficos estadísticos (`--viz-*` / `XT_PALETTE`), se emplea un espectro mineral calibrado de **6 tonos** (contraste WCAG AA `>= 5.2:1` sobre `#121814`, seguro para daltonismo):
- **Césped (`#3B9E62`):** Equipo/Jugador A, fase con balón, progresión positiva, `Back 4`.
- **Cobalto mineral (`#56A3D9`):** Jugador/Equipo B en comparaciones neutras entre pares, `Back 3/5`, línea defensiva, entradas y origen `A` en rutas.
- **Ámbar táctico (`#DDA448`):** Zona Dorada, aristas de alta amenaza `ΔxT`, intercepciones, línea de ataque, umbral PPDA y arquetipo 3.
- **Pizarra (`#E84C3D`):** Fase sin balón, Zona 14, área chica, espacio entre líneas, alertas de dispersión (`σ_y >= 18 yd`), faltas y trampas estadísticas.
- **Turquesa pizarra (`#3FB5A8`):** *Half-Spaces*, *cutbacks*, línea de mediocampo y arquetipo 4.
- **Lavanda mineral (`#A682DF`):** Quinto arquetipo en series categóricas (`MF`, `W`) y capas complementarias.
- **Tiza (`#EEF2EE`), Lectura (`#D6DDD7`) y Acero (`#545454`):** Líneas de cancha `120×80`, ejes, etiquetas y contexto neutro.

---

## 4. Tipografía (Máximo 2 familias)
No cargar una tercera fuente monoespaciada. Las métricas, coordenadas (`120×80`) y tablas utilizan `font-variant-numeric: tabular-nums` sobre `Golos Text`. Las ecuaciones matemáticas se compilan estáticamente en tiempo de build con **KaTeX**.

- **Display / Titulares / Wordmark:** `Anybody` (pesos `600`, `700`, `800`). Tracking ajustado (`-0.02em` a `-0.04em`), line-height compacto (`0.95`–`1.1`).
- **Cuerpo / UI / Tablas / Datos:** `Golos Text` (pesos `400`, `500`, `600`, `700`). Longitud máxima de lectura `<= 68ch` (sistema editorial de doble pista: prosa contenida en `68ch` mientras tableros interactivos y tablas expanden hasta `1360px` dentro de un shell de `1680px`), interlineado holgado (`1.78`) para lectura sin fatiga visual.

```html
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Anybody:wght@600;700;800&family=Golos+Text:wght@400;500;600;700&display=swap" rel="stylesheet" />
```

**Escala tipográfica estricta (cuerpo de página):**
- `--text-h2`: `1.65rem` (`26.4px`, `Anybody` 700) — Secciones.
- `--text-body-size`: `1.0625rem` (`17px` en escritorio, `16px` en `<=768px`, `Golos Text` 400/500) — Párrafos, listas y subheadings (`h3` diferenciado por peso 700 y `--text-heading`).
- `--text-sm`: `0.9rem` (`14.4px`, `Golos Text` 500, `tabular-nums`) — Metadatos, tablas y controles. Piso absoluto de micro-etiquetas `--text-xs`: `0.8125rem` (`13px`).
- *Exentos de la escala de 3 tamaños:* `<h1>` principal y el wordmark del header/sidebar.

---

## 5. Reglas de Interfaz, CSS Escalable y Composición
- **Geometría estricta y selección fina (`1px`):** `border-radius: 0px` en contenedores, tablas, botones y pizarra (excluyendo glifos internos de `.katex`). Separación mediante filetes `1px solid var(--border-hairline)` y espacio en blanco, nunca tarjetas anidadas dentro de tarjetas.
- **Trazos de selección finos:** Todos los bordes activos, indicadores de pestañas, filetes de callouts y anillos de foco (`:focus-visible`) utilizan **`1px`** (con halo sutil translúcido solo en foco teclado). En pizarras SVG `120×80`, las líneas de cancha y contornos de selección usan `vector-effect="non-scaling-stroke"` (`0.75px`–`1.25px`) para mantener precisión constante en cualquier resolución.
- **Jerarquía de controles en dos niveles (sin apilamiento):**
  - **Nivel primario (`.xt-tabs`):** Pestañas abiertas apoyadas sobre un filete base `1px`, sin bordes exteriores de caja, con subrayado activo `1px`.
  - **Nivel secundario (`.xt-seg` / `.xt-btn`):** Controles compactos subordinados alineados al extremo derecho para modificadores puntuales (`Horizontal / Vertical`, `Solo tras pérdida`, `Invertir A ↔ B`).
- **Matemática KaTeX (`math.css`):**
  - Matemática inline a `1.03em` en `--text-heading` con aire horizontal (`padding-inline: 0.14em`) y `font-variant-numeric: normal` para no pegarse al texto vecino.
  - Ecuaciones de bloque (`$$\n...\n$$` → `.katex-display`) fluyen limpias sin fondo ni borde bajo la prosa, con alineación izquierda editorial y scroll horizontal seguro en móvil; sus leyendas de variables (`.xt-formula-key`) se apilan limpiamente justo debajo.
- **Banderas y escudos locales (`public/assets/`):**
  - Prohibido usar emojis Unicode de bandera (se degradan a `AR`/`FR` en Windows).
  - Banderas nacionales y escudos de clubes se descargan localmente vía API de Wikimedia (`scripts/fetch-wikimedia-assets.mjs`) con manifiesto de licencias (`public/assets/wikimedia-manifest.json`), sin hotlinking externo, y se emplean solo donde faciliten la lectura comparativa (selectores de equipo, tablas de partido y casos tácticos clave).
- **Cero ruido decorativo:**
  - Sin eyebrows/kickers en `ALL CAPS` encima de `<h1>` o `<h2>`.
  - Sin badges, pills ni etiquetas decorativas no interactivas.
  - Sin prefijos numéricos decorativos salvo cuando representen el orden real de los módulos del currículum.
  - Etiquetas de UI y encabezados de tabla en *sentence case* (mayúscula solo en la primera letra).
- **Doble motor visual estandarizado:** `Pitch120x80.tsx` (SVG canónico `120×80` con `non-scaling-stroke`) cubre todas las pizarras tácticas; **Apache ECharts (`echarts/core` tree-shaken con `SVGRenderer` y `xtacticaTheme.ts`)** estandariza los gráficos estadísticos (radares, dispersión, barras divergentes/distribución y series temporales) sobre el marco único `<VizFrame />`, manteniendo fuentes CSS nítidas a cualquier resolución mediante `ResizeObserver`.
- **Arquitectura CSS en capas:** `tokens.css` → `global.css` → `primitives.css` → `math.css` → `components.css` → `layout.css` / `notebook.css` / `pages.css` / `home.css`, orquestadas con `@layer`.
- **Movimiento:** Transiciones rápidas (`160ms cubic-bezier(0.22, 1, 0.36, 1)`) con propiedades explícitas (`opacity`, `transform`, `background-color`, `border-color`). Nunca usar `transition: all`. Respetar `prefers-reduced-motion: reduce`.
