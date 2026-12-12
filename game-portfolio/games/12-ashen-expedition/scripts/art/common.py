"""Local illustration helpers. SVG paths use a charcoal key and a broken light edge."""

from pathlib import Path
import math, random, subprocess, tempfile
import numpy as np
from PIL import Image

GAME = Path(__file__).resolve().parents[2]
OUT = GAME / "public/folio"
OUT.mkdir(exist_ok=True, parents=True)
INK = "#171a19"
GOLD = "#dbb772"
BONE = "#dfd7b7"
RUST = "#a1513e"


def path(d, fill="none", stroke=INK, width=1.6, extra=""):
    return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{width}" stroke-linejoin="round" stroke-linecap="round" {extra}/>'


def circle(x, y, r, fill, stroke="none", width=1):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{width}"/>'


def group(body, transform="", extra=""):
    return f'<g transform="{transform}" {extra}>{body}</g>'


def svg(body, w, h):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">{body}</svg>'


def render(markup, file, width=None):
    with tempfile.TemporaryDirectory() as tmp:
        src = Path(tmp) / "plate.svg"
        png = Path(tmp) / "plate.png"
        src.write_text(markup)
        args = ["inkscape", str(src), "-o", str(png)]
        if width:
            args.extend(["-w", str(width)])
        subprocess.run(
            args, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE
        )
        im = Image.open(png).convert("RGBA")
        if file:
            im.save(OUT / file, quality=89, method=5)
        return im


def texture(img, seed, amount=3):
    a = np.asarray(img.convert("RGB")).astype(float)
    rng = np.random.default_rng(seed)
    grain = rng.normal(0, amount, a.shape[:2])
    small = Image.fromarray(rng.integers(30, 225, (16, 16), dtype=np.uint8)).resize(
        img.size, Image.Resampling.BICUBIC
    )
    return Image.fromarray(
        np.uint8(
            np.clip(
                a
                + (grain + (np.asarray(small).astype(float) - 128) * 0.085)[:, :, None],
                0,
                255,
            )
        )
    )
