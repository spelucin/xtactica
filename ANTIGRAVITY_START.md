# Cómo arrancar xTactica en Antigravity

## 1. Descomprimir en tu carpeta de proyecto
Descomprime este paquete en una carpeta vacía llamada `xtactica/` y ábrela en Antigravity.

## 2. Generar los datos reales (una sola vez)
En la terminal integrada (necesitas Python 3.10+):

```bash
python -m venv .venv
# Windows (PowerShell): .venv\Scripts\Activate.ps1
# macOS / Linux:        source .venv/bin/activate

pip install -r scripts/requirements.txt
python scripts/build_match_data.py
```

Esto descargará los eventos reales de **Argentina vs. Francia (Final Mundial 2022, StatsBomb Open Data `match_id=3869685`)** y creará los 3 JSON en `public/data/arg-fra-2022/`.

## 3. Primer prompt para el agente en Antigravity
Copia y pega este texto tal cual en el agente:

> Lee `BRAND.md`, `STRUCTURE.md` y `SPEC.md` completos antes de escribir código.
> Recuerda las 4 reglas no negociables de `SPEC.md`: (1) solo ejemplos, jugadores y partidos reales, (2) citar fuentes siempre, (3) usar exclusivamente el estándar StatsBomb `120×80`, y (4) mostrar código solo cuando sea estrictamente necesario. Además, respeta que es un cuaderno técnico de referencia, no un blog.
>
> Empieza únicamente por la Fase 1, Paso 1: inicializa Astro (`output: 'static'`) + MDX + TypeScript + Preact, configura `src/styles/global.css` con los tokens exactos de `BRAND.md` (modo oscuro mineral `#0A0D0B`, verde `#3B9E62`, rojo `#E84C3D`, `Anybody` + `Golos Text`, `border-radius: 0px`), y construye `BaseLayout.astro`, `NotebookLayout.astro`, `Header.astro`, `SidebarNav.astro` y `Logo.astro` usando `public/favicon.svg`. Confírmame antes de pasar al Paso 3.
