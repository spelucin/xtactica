#!/usr/bin/env python3
"""
xTactica — Generador reproducible de miniaturas y retratos WebP @2x (Lanczos).

Toma los 18 originales locales de `public/assets/players/<role_id>.jpg` y genera
tres tallas exactas @2x (eliminando el aliasing/quebrado del downscaling en navegador):
  - `thumb-xs/` :  60×60  (exacto @2x para .xt-portrait--xs 30×30)
  - `thumb-sm/` :  80×92  (exacto @2x para .xt-portrait--sm 40×46)
  - `card/`     : 192×236 (exacto @2x para .xt-portrait--lg 96×118 y --md 64×78)
"""

from pathlib import Path
import json
from PIL import Image, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parent.parent
PLAYERS_DIR = ROOT / "public" / "assets" / "players"
MANIFEST_PATH = ROOT / "public" / "assets" / "players-manifest.json"

# Punto focal vertical (0.0 = arriba, 1.0 = abajo) calibrado por retrato
Y_FOCUS_OVERRIDES = {
    "gk-sweeper": 0.16,
    "cb-ball-playing": 0.20,
    "cb-stopper": 0.18,
    "mf-regista": 0.14,
}

# En thumbnails diminutos (60x60) hacemos un zoom suave al rostro para lectura instantánea
TIGHT_FACE_ZOOM = {
    "gk-sweeper": 0.72,
    "mf-regista": 0.68,
    "cb-stopper": 0.78,
    "default": 0.84,
}


def tight_face_crop(im: Image.Image, zoom: float, y_focus: float) -> Image.Image:
    w, h = im.size
    crop_w = int(w * zoom)
    crop_h = int(h * zoom)
    left = max(0, (w - crop_w) // 2)
    top = max(0, int((h - crop_h) * y_focus))
    return im.crop((left, top, left + crop_w, top + crop_h))


def render_variant(im: Image.Image, size: tuple[int, int], y_focus: float, sharpen_pct: int) -> Image.Image:
    out = ImageOps.fit(
        im,
        size,
        method=Image.Resampling.LANCZOS,
        centering=(0.5, y_focus),
    )
    if sharpen_pct > 0:
        out = out.filter(ImageFilter.UnsharpMask(radius=0.75, percent=sharpen_pct, threshold=2))
    return out


def main() -> None:
    out_xs = PLAYERS_DIR / "thumb-xs"
    out_sm = PLAYERS_DIR / "thumb-sm"
    out_card = PLAYERS_DIR / "card"
    for d in (out_xs, out_sm, out_card):
        d.mkdir(parents=True, exist_ok=True)

    sources = sorted(PLAYERS_DIR.glob("*.jpg"))
    total_jpg = 0
    total_xs = 0
    total_sm = 0
    total_card = 0

    for src in sources:
        role_id = src.stem
        total_jpg += src.stat().st_size
        y_focus = Y_FOCUS_OVERRIDES.get(role_id, 0.17)
        zoom = TIGHT_FACE_ZOOM.get(role_id, TIGHT_FACE_ZOOM["default"])

        with Image.open(src) as raw:
            im = raw.convert("RGB")

            # 1. Thumbnail xs 60x60 (rostro encuadrado con nitidez Lanczos)
            im_face = tight_face_crop(im, zoom=zoom, y_focus=y_focus)
            xs = render_variant(im_face, (60, 60), y_focus=0.22, sharpen_pct=75)
            p_xs = out_xs / f"{role_id}.webp"
            xs.save(p_xs, "WEBP", quality=88, method=6)
            total_xs += p_xs.stat().st_size

            # 2. Thumbnail sm 80x92
            sm = render_variant(im, (80, 92), y_focus=y_focus, sharpen_pct=65)
            p_sm = out_sm / f"{role_id}.webp"
            sm.save(p_sm, "WEBP", quality=88, method=6)
            total_sm += p_sm.stat().st_size

            # 3. Card portrait 192x236
            card = render_variant(im, (192, 236), y_focus=y_focus, sharpen_pct=50)
            p_card = out_card / f"{role_id}.webp"
            card.save(p_card, "WEBP", quality=88, method=6)
            total_card += p_card.stat().st_size

    print(f"Generated 3 WebP tiers for {len(sources)} players:")
    print(f"  originals (.jpg): {total_jpg / 1024:.1f} KB")
    print(f"  thumb-xs (60x60): {total_xs / 1024:.1f} KB  (avg {total_xs / len(sources) / 1024:.1f} KB)")
    print(f"  thumb-sm (80x92): {total_sm / 1024:.1f} KB  (avg {total_sm / len(sources) / 1024:.1f} KB)")
    print(f"  card   (192x236): {total_card / 1024:.1f} KB  (avg {total_card / len(sources) / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
