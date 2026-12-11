"""Small offline SVG and raster export helpers used by the mechanical and sprite kits."""

import base64
from functools import lru_cache
import json
import mimetypes
import subprocess
from pathlib import Path
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parents[1]
SIZES = [(320, 568), (390, 844), (440, 956)]


def svg(w, h, content, view=None):
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" '
        f'width="{w}" height="{h}" viewBox="0 0 {view or f"{w} {h}"}">{content}</svg>'
    )


def path(d, fill, stroke="none", sw=1, extra=""):
    return (
        f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" {extra}/>'
    )


def rect(x, y, w, h, fill, r=0, extra=""):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" {extra}/>'


def circ(x, y, r, fill, stroke="none", sw=1):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>'


def group(items, transform="", extra=""):
    return f'<g transform="{transform}" {extra}>{"".join(items)}</g>'


def label(
    x,
    y,
    value,
    size,
    color,
    family="sans-serif",
    weight="normal",
    anchor="start",
    spacing=0,
):
    return (
        f'<text x="{x}" y="{y}" text-anchor="{anchor}" font-family="{family}" '
        f'font-size="{size}" font-weight="{weight}" letter-spacing="{spacing}" '
        f'fill="{color}">{escape(str(value))}</text>'
    )


@lru_cache(maxsize=64)
def data_uri(file, modification_time):
    mime = mimetypes.guess_type(str(file))[0]
    data = file.read_bytes()
    if file.suffix == ".webp":
        # librsvg's embedded-image codecs differ by installation; PNG is portable.
        data = subprocess.check_output(
            ["magick", "webp:-", "-strip", "png:-"], input=data
        )
        mime = "image/png"
    return "data:" + mime + ";base64," + base64.b64encode(data).decode()


def embed(file, x, y, w, h):
    uri = data_uri(file, file.stat().st_mtime_ns)
    return f'<image x="{x}" y="{y}" width="{w}" height="{h}" preserveAspectRatio="none" xlink:href="{uri}"/>'


def save_json(file, value):
    file.write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n")


def render(jobs):
    subprocess.run(
        ["node", str(ROOT / "image.cjs")], input=json.dumps(jobs), text=True, check=True
    )


def job(markup, width, height, out):
    return dict(svg=markup, width=width, height=height, out=str(out))
