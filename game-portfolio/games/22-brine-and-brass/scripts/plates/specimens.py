"""Engraved zoological plates. Each species has its own anatomy and six swim poses."""

from math import sin, cos, pi
from pathlib import Path
import ctypes as C
from ctypes.util import find_library

rsvg = C.CDLL(find_library("rsvg-2"))
cairo = C.CDLL(find_library("cairo"))
glib = C.CDLL(find_library("gobject-2.0"))


def bind(lib, name, result, *params):
    fn = getattr(lib, name)
    fn.restype = result
    fn.argtypes = params
    return fn


ptr = C.c_void_p
handle = bind(rsvg, "rsvg_handle_new_from_data", ptr, C.c_char_p, C.c_size_t, ptr)
surface = bind(cairo, "cairo_image_surface_create", ptr, C.c_int, C.c_int, C.c_int)
context = bind(cairo, "cairo_create", ptr, ptr)
paint = bind(rsvg, "rsvg_handle_render_cairo", C.c_int, ptr, ptr)
pixels = bind(cairo, "cairo_image_surface_get_data", ptr, ptr)
unref = bind(glib, "g_object_unref", None, ptr)
destroy = bind(cairo, "cairo_destroy", None, ptr)
finish = bind(cairo, "cairo_surface_destroy", None, ptr)
from PIL import Image

OUT = Path(__file__).resolve().parents[2] / "public/plates"
INK = "#e2eef4"
SHADE = "#0f273a"
EDGE = "#071622"


def path(d, fill=SHADE, stroke=INK, width=1.6):
    return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round"/>'


def line(d, width=1, color=INK):
    return path(d, "none", color, width)


def oval(x, y, rx, ry, fill=SHADE, stroke=INK, w=1.5):
    return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{fill}" stroke="{stroke}" stroke-width="{w}"/>'


def render(body, size, view="0 0 160 160"):
    src = f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="{view}">{body}</svg>'
    encoded = src.encode()
    h = handle(encoded, len(encoded), None)
    s = surface(0, size, size)
    ctx = context(s)
    paint(h, ctx)
    import numpy as np

    raw = (
        np.frombuffer(C.string_at(pixels(s), size * size * 4), dtype=np.uint8)
        .reshape((size, size, 4))
        .copy()
    )
    unref(h)
    destroy(ctx)
    finish(s)
    # Cairo provides premultiplied BGRA, Pillow expects straight RGBA.
    rgb = np.minimum(
        255, raw[:, :, [2, 1, 0]].astype(float) * 255 / np.maximum(raw[:, :, 3:4], 1)
    )
    raw[:, :, :3] = rgb
    return Image.fromarray(raw)


def animal(family, region, phase):
    wobble = sin(phase) * 5
    lines = []
    add = lines.append
    # Fin membranes are traced from leading edge to trailing rays.
    if family in [0, 5]:
        crown = family == 5
        span = 32 if crown else 17
        add(
            path(
                f"M45 77 Q26 {58 + wobble} {8 + region} {54 + wobble} Q19 77 9 {101 + wobble} Q31 95 51 84Z"
            )
        )
        for i in range(5):
            add(line(f"M44 80 L{13 + i % 2 * 4} {60 + i * 8 + wobble}", 0.9))
        fin = " ".join(
            f"L{x} {57 - span * (0.25 + 0.75 * abs(sin((x - 38) * 0.033))) - region * 0.9 + (x % 2) * 7}"
            for x in range(39, 108, 5)
        )
        add(path("M39 69 " + fin + " L119 70Z"))
        for x in range(44, 106, 7):
            add(
                line(
                    f"M{x + 6} 69 L{x} {60 - span * (0.25 + 0.75 * abs(sin((x - 38) * 0.033)))}",
                    1,
                )
            )
        add(
            path(
                "M35 78 Q68 31 116 57 Q141 64 148 79 L135 83 L145 86 Q98 118 63 94 L37 86Z"
                if crown
                else "M35 78 Q81 45 118 64 L148 78 L136 83 Q87 101 49 84Z"
            )
        )
        for i in range(9):
            add(
                line(
                    f"M{51 + i * 6} {74 - 5 * sin(i * pi / 10)} q{6 + region} 6 0 {10 + 4 * sin(i * pi / 10)}",
                    0.95,
                )
            )
        add(path(f"M95 82 Q91 {94 + region} {74 + wobble} 108 Q72 94 79 82Z"))
        add(line("M90 84 Q84 96 77 103"))
        add(line("M114 64 Q100 75 113 88 M119 66 Q110 78 117 85", 1.8))
        add(line("M40 77 Q74 65 101 70", 1.4))
        for i in range(3 + region):
            add(oval(55 + i * 6, 74 + sin(i) * 3, 1.8, 1.1, INK, "none"))
        add(oval(127, 74, 4.2, 4, INK))
        add(oval(128, 74, 1.8, 2, EDGE, "none"))
        if crown:
            add(line(f"M114 58 Q{122 + region} 29 {135 + wobble} {33 - region}", 2))
            add(oval(135 + wobble, 33 - region, 3, 3, INK))
    elif family == 1:
        add(line(f"M76 87 Q82 105 63 121 T{32 + wobble * 2} {135 - region * 2}", 3))
        add(
            path(
                f"M80 53 Q92 65 111 64 Q130 57 151 {46 + wobble + region} Q136 86 110 88 Q91 93 79 109 Q70 93 49 88 Q22 86 8 {46 - wobble + region} Q33 63 56 65 Q68 63 80 53Z"
            )
        )
        for side in (-1, 1):
            for i in range(10):
                add(
                    line(
                        f"M{80 + side * (4 + i * 0.9)} {75 + i * 2} Q{80 + side * 35} {63 + i * 2} {80 + side * (66 - i * 2.7)} {54 + i * 3 + wobble * side}",
                        0.9,
                    )
                )
            for i in range(3 + region):
                add(
                    oval(
                        80 + side * (16 + i * 4), 73 + sin(i) * 3, 1.6, 1.4, INK, "none"
                    )
                )
        add(path("M72 73 Q69 55 74 52 Q78 63 81 60 Q84 60 88 51 Q93 59 87 73 L80 97Z"))
        add(oval(74, 67, 2.4, 2, INK))
        add(oval(86, 67, 2.4, 2, INK))
    elif family == 2:
        for i in range(13):
            x = 39 + i * 6.6
            length = 21 + 14 * sin(i * 0.82 + region) ** 2 + region * 1.6
            add(
                line(
                    f"M{x} 78 q{-8 + wobble} 15 {wobble / 2} 21 t{sin(i) * 9} {length - 14}",
                    1.1 if i % 2 else 2.4,
                )
            )
        add(
            path(
                f"M30 {82 + wobble} C33 {45 - region} 60 {27 - wobble} 81 {29 - wobble} S126 46 132 {82 + wobble} Q123 89 116 81 Q107 92 99 82 Q89 92 80 83 Q71 91 62 81 Q54 92 44 81 Q35 91 30 {82 + wobble}Z"
            )
        )
        for j in range(1, 10):
            x = 29 + j * 10
            add(line(f"M80 {32 - wobble} Q{x} {36 + region} {x} {80 + wobble}", 1.2))
        for j in range(4):
            add(
                line(
                    f"M{34 + j * 2} {77 - j * 6} Q80 {63 - j * 9} {129 - j * 2} {77 - j * 6}",
                    0.9,
                )
            )
        for j in range(4 + region):
            add(oval(47 + j * 6, 72 - sin(j) * 3, 1.7, 1.1, INK, "none"))
    elif family == 3:
        # A tapered ribbon with a continuous sinuous spine.
        coords = []
        for i in range(68):
            u = i / 67
            x = 9 + u * 137
            y = 83 + sin(u * 2 * pi + phase * 0.38) * 17 + cos(u * 3 * pi) * 4
            thick = 1.2 + sin(u * pi * 0.93) ** 1.1 * 6 + 7 * u**5
            coords.append((x, y, thick))
        tip = " ".join(
            f"L{x:.1f} {y - t - 4 - region * (u % 3 == 0):.1f}"
            for u, (x, y, t) in enumerate(coords[8:-6:2])
        )
        add(path(f"M24 81 {tip} L130 86Z"))
        edge = [(x, y - t) for x, y, t in coords] + [
            (x, y + t) for x, y, t in reversed(coords)
        ]
        add(path("M" + " L".join(f"{x:.2f} {y:.2f}" for x, y in edge) + "Z"))
        for x, y, t in coords[8:-6:3]:
            add(line(f"M{x} {y - t + 1} q6 {t / 2} 1 {t * 1.45}", 1))
        x, y, t = coords[-3]
        add(oval(x - 3, y - 2, 2.5, 2.5, INK))
        add(line(f"M{x - 1} {y + 4}l7 1"))
        add(line(f"M{x - 11} {y - 5} q-7 -18 {region * 3} -21", 1.5))
    elif family == 4:
        for side in (-1, 1):
            for i in range(4):
                x = 80 + side * 16
                y = 78 + i * 4
                ankle = 80 + side * (47 + 2 * i + region)
                add(
                    path(
                        f"M{x} {y} Q{ankle} {y - 14 + wobble} {ankle} {y - 5} L{ankle + side * (9 - i * 3)} {94 + i * 5 + wobble} l{-side * 4} -3 L{ankle - side * 3} {y + 1}Z"
                    )
                )
            add(
                path(
                    f"M{80 + side * 22} 76 Q{80 + side * 45} 63 {80 + side * 44} 52 Q{80 + side * 53} 55 {80 + side * 53} {64 + wobble} Q{80 + side * 56} {44 - region} {80 + side * 49} 40 Q{80 + side * 46} 32 {80 + side * 44} 34 Q{80 + side * 47} 49 {80 + side * 39} 52 Q{80 + side * 39} 35 {80 + side * 35} 32 Q{80 + side * 27} 48 {80 + side * 37} 62 L{80 + side * 18} 72Z"
                )
            )
        add(
            path(
                "M43 69 L49 62 52 65 Q80 44 108 65 L113 60 117 70 112 74 Q113 103 80 105 Q48 102 48 78Z"
            )
        )
        for i in range(11):
            add(line(f"M{54 + i * 5} {71 - 9 * sin(pi * i / 10)} q-3 8 2 14", 1.2))
        for i in range(3 + region):
            add(oval(60 + i * 4, 87 + sin(i) * 4, 1.6, 1.6, INK, "none"))
        for x in (68, 92):
            add(line(f"M{x} 64l0 -9", 3))
            add(oval(x, 54, 3, 3, INK))
    # Dermal structures are regional, independent of the motion cycle. Small
    # specimens keep their light mass at play size. Fine drypoint hatching
    # sits inside that mass instead of disappearing against a dark corridor.
    if family in [0, 5]:
        if region in [1, 3]:
            add(path(f"M104 62 Q{91 + region} 43 {110 + region} 34 Q104 49 116 64Z"))
        if region == 2:
            add(path("M132 68 L153 61 143 73Z"))
        if region == 4:
            add(path("M70 87 Q82 103 104 107 L91 87Z"))
        if region == 5:
            add(line("M139 84 Q153 94 145 99 M134 85 Q147 103 137 108", 1.8))
        if family == 5:
            add(path("M117 84 Q133 76 147 80 Q138 93 123 94Z", EDGE, INK, 1))
            for x in range(124, 143, 4):
                add(path(f"M{x} 83l3 -1 -1 4Z", INK, INK, 0.5))
    elif family == 1 and region > 0:
        for side in (-1, 1):
            x = 80 + side * (42 + region)
            add(
                path(
                    f"M{x} 73 q{side * 15} {-22 - region} {side * (25 + region)} {-23 - region * 3} q{-side * 7} 17 {-side * 13} 27Z"
                )
            )
    elif family == 2:
        for j in range(region):
            x = 62 + j * 6
            add(oval(x, 37 - 2 * sin(j), 3, 6 + region * 0.4, INK, SHADE, 1))
    elif family == 4 and region > 0:
        for j in range(2 + region):
            x = 56 + j * 5.5
            add(path(f"M{x} 65l3 {-4 - region * 1.3} 4 {3 + region}Z"))
    glow = '<defs><linearGradient id="tissue" x1="0%" y1="0%" x2="22%" y2="100%"><stop stop-color="#e2eef4"/><stop offset=".36" stop-color="#bbd0d6"/><stop offset=".74" stop-color="#7093a1"/><stop offset="1" stop-color="#365563"/></linearGradient></defs>'
    body = "".join(lines).replace('fill="' + SHADE + '"', 'fill="url(#tissue)"')
    # Engraver's cuts are dark on the body while rim, antennae and tentacles glow.
    if family in [0, 1, 3, 4, 5]:
        body = body.replace(
            'fill="none" stroke="' + INK + '" stroke-width="1"',
            'fill="none" stroke="#264959" stroke-width="1.4"',
        ).replace(
            'fill="none" stroke="' + INK + '" stroke-width="0.9"',
            'fill="none" stroke="#2f5262" stroke-width="1.2"',
        )
    else:
        body = body.replace(
            'fill="none" stroke="' + INK + '" stroke-width="1.2"',
            'fill="none" stroke="#446675" stroke-width="1.5"',
        )
    return glow + body


def build():
    OUT.mkdir(exist_ok=True, parents=True)
    for region in range(6):
        sheet = Image.new("RGBA", (192 * 6, 192 * 6))
        diary = Image.new("RGBA", (256 * 3, 256 * 2))
        for family in range(6):
            for frame in range(6):
                a = animal(family, region, frame * 2 * pi / 6)
                sheet.paste(render(a, 192), (frame * 192, family * 192))
            diary.paste(
                render(animal(family, region, 0), 256),
                ((family % 3) * 256, (family // 3) * 256),
            )
        sheet.save(OUT / f"swim-{region}.webp", lossless=True, method=4)
        diary.save(OUT / f"diary-{region}.webp", lossless=True, method=4)


if __name__ == "__main__":
    build()
