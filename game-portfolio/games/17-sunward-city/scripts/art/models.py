"""Sunward City maquette, revision 1. Units are parcels, with +Y up."""

from pathlib import Path
import math
import random
import sys

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
TOOLS = HERE.parents[4] / "asset-production" / "tools"
sys.path.insert(0, str(TOOLS))
from glb import write_glb

OUT = HERE.parents[1] / "public" / "coast"
MODELS = OUT / "models"
KINDS = "road home shop farm factory solar wind park clinic school fire water recycle port hotel lab police market library stadium tower mine dam shelter".split()
PROPS = "cypress olive pine palm shrub lavender reeds boulder shingle driftwood skiff buoy".split()
chalk, ochre, clay, blush = "#f6dfab", "#e9ba76", "#bc5d40", "#e09973"
teal, dark, green, wood, gold = "#318279", "#274f50", "#597b50", "#936244", "#f1be5f"
rng = random.Random(17)


class Kit:
    def __init__(self):
        self.triangles = []

    def face(self, points, color):
        v = np.asarray(points, dtype=float)
        normal = np.cross(v[1] - v[0], v[2] - v[0])
        normal /= max(0.0001, np.linalg.norm(normal))
        # Baked fixed coastal sun. Reverse winding for underside-neutral pigment when appropriate.
        light = 0.81 + 0.18 * max(0, normal @ [-0.38, 0.83, 0.40]) + 0.06 * normal[2]
        rgb = tuple(
            np.clip(np.array(list(bytes.fromhex(color[1:]))) * light, 0, 255).astype(
                int
            )
        )
        for i in range(1, len(v) - 1):
            self.triangles.append(([v[0], v[i], v[i + 1]], rgb))

    def prism(self, lower, upper, color, cap=None):
        self.face(upper[::-1], cap or color)
        for i in range(len(lower)):
            j = (i + 1) % len(lower)
            self.face([lower[i], upper[i], upper[j], lower[j]], color)

    def box(self, x, z, w, d, y, h, color, cap=None):
        ring = lambda v: [
            (x - w / 2, v, z - d / 2),
            (x + w / 2, v, z - d / 2),
            (x + w / 2, v, z + d / 2),
            (x - w / 2, v, z + d / 2),
        ]
        self.prism(ring(y), ring(y + h), color, cap)

    def cylinder(self, x, z, r, y, h, color, top=None, n=9):
        ring = lambda v, s: [
            (x + s * math.cos(i * math.tau / n), v, z + s * math.sin(i * math.tau / n))
            for i in range(n)
        ]
        self.prism(ring(y, r), ring(y + h, r if top is None else top), color)

    def roof(self, x, z, w, d, y, h, color=clay):
        x1, x2 = x - w / 2, x + w / 2
        z1, z2 = z - d / 2, z + d / 2
        for sign, edge in [(-1, z1), (1, z2)]:
            self.face(
                [(x1, y, edge), (x1, y + h, z), (x2, y + h, z), (x2, y, edge)], color
            )
            # Courses of fired tile run across each pitched plane.
            for f in [0.24, 0.49, 0.74]:
                zz = z + sign * d / 2 * f
                yy = y + h * (1 - f) + 0.003
                self.face(
                    [
                        (x1, yy, zz),
                        (x2, yy, zz),
                        (x2, yy + 0.005, zz - sign * 0.009),
                        (x1, yy + 0.005, zz - sign * 0.009),
                    ],
                    blush,
                )
        for edge in [x1, x2]:
            self.face([(edge, y, z1), (edge, y + h, z), (edge, y, z2)], ochre)

    def house(self, x, z, w, d, y, h, wall=chalk, roof=clay, stories=1):
        self.box(x, z, w, d, y, h, wall)
        self.box(x, z, w + 0.023, d + 0.022, y, 0.047, ochre)
        self.roof(x, z, w + 0.075, d + 0.08, y + h, 0.155, roof)
        for s in range(stories):
            at = y + (s + 0.5) * h / stories - 0.055
            for offset in [-0.27, 0.23]:
                xx = x + offset * w
                self.box(xx, z + d / 2 + 0.006, 0.088, 0.015, at, 0.122, teal)
                self.box(xx, z + d / 2 + 0.015, 0.04, 0.012, at + 0.013, 0.10, dark)
                self.box(xx, z + d / 2 + 0.016, 0.10, 0.018, at - 0.012, 0.016, ochre)
            self.box(x + w / 2 + 0.006, z + d * 0.19, 0.014, 0.078, at, 0.115, dark)
        self.box(x, z + d / 2 + 0.009, 0.069, 0.016, y, 0.145, wood)

    def tree(self, x, z, s=1, kind="cypress"):
        s *= 0.92
        self.cylinder(x, z, 0.025 * s, 0.012, 0.26 * s, wood, top=0.018 * s, n=6)
        if kind == "palm":
            for i in range(8):
                a = i * math.tau / 8
                self.face(
                    [
                        (x, 0.35 * s, z),
                        (
                            x + 0.13 * s * math.cos(a - 0.45),
                            0.43 * s,
                            z + 0.13 * s * math.sin(a - 0.45),
                        ),
                        (
                            x + 0.23 * s * math.cos(a),
                            0.28 * s,
                            z + 0.23 * s * math.sin(a),
                        ),
                        (
                            x + 0.13 * s * math.cos(a + 0.24),
                            0.4 * s,
                            z + 0.13 * s * math.sin(a + 0.24),
                        ),
                    ],
                    green,
                )
        elif kind == "cypress":
            self.cylinder(x, z, 0.028 * s, 0.14 * s, 0.18 * s, "#466746", 0.090 * s, 7)
            self.cylinder(x, z, 0.090 * s, 0.32 * s, 0.29 * s, "#577653", 0.001 * s, 7)
        else:
            for i in range(3):
                xx = x + (i - 1) * 0.067 * s
                zz = z + (i % 2) * 0.08 * s
                yy = (0.19 + 0.04 * (i % 2)) * s
                self.cylinder(xx, zz, 0.065 * s, yy, 0.09 * s, "#71865c", 0.145 * s)
                self.cylinder(
                    xx, zz, 0.145 * s, yy + 0.09 * s, 0.11 * s, "#8e9b65", 0.036 * s
                )

    def awning(self, x, z, w, y, color):
        for i in range(7):
            xx = x - w / 2 + i * w / 7
            self.face(
                [
                    (xx, y, z),
                    (xx + w / 7, y, z),
                    (xx + w / 7, y - 0.045, z + 0.14),
                    (xx, y - 0.045, z + 0.14),
                ],
                color if i % 2 == 0 else chalk,
            )


def building(k):
    m = Kit()
    b = m.box
    cy = m.cylinder
    hs = m.house
    b(0, 0, 0.81, 0.76, 0, 0.038, "#b3a78a", chalk)
    if k == "road":
        b(0, 0, 0.68, 0.68, 0.036, 0.012, "#8a8775")
        for z in [-0.24, 0, 0.24]:
            for x in [-0.21, 0.04, 0.27]:
                b(x, z, 0.13, 0.017, 0.05, 0.002, "#b7b099")
    if k in [
        "home",
        "shop",
        "school",
        "clinic",
        "police",
        "fire",
        "hotel",
        "library",
        "tower",
    ]:
        wall = {
            "home": chalk,
            "shop": ochre,
            "school": blush,
            "clinic": chalk,
            "police": "#a9c1ad",
            "fire": "#e2966b",
            "hotel": "#f3cda4",
            "library": ochre,
            "tower": chalk,
        }[k]
        h = {
            "home": 0.34,
            "shop": 0.39,
            "school": 0.39,
            "clinic": 0.40,
            "police": 0.40,
            "fire": 0.36,
            "hotel": 0.64,
            "library": 0.4,
            "tower": 0.93,
        }[k]
        hs(
            -0.06,
            -0.035,
            0.52,
            0.45,
            0.04,
            h,
            wall,
            teal if k in ["clinic", "police", "library"] else clay,
            1 if h < 0.6 else 3,
        )
        if k in ["home", "hotel", "tower"]:
            b(-0.20, -0.08, 0.086, 0.084, h + 0.10, 0.14, blush)
            b(-0.20, -0.08, 0.11, 0.10, h + 0.23, 0.025, chalk)
            m.tree(0.26, 0.17, 0.75, "cypress")
        if k in ["shop", "hotel"]:
            m.awning(-0.06, 0.20, 0.53, 0.33, teal)
        if k in ["school", "fire", "police"]:
            b(0.23, -0.12, 0.18, 0.18, 0.04, h + 0.18, wall)
            m.roof(0.23, -0.12, 0.24, 0.24, h + 0.22, 0.15, clay)
            b(0.23, -0.023, 0.085, 0.012, h + 0.06, 0.106, dark)
        if k == "library":
            for x in [-0.25, -0.06, 0.13]:
                cy(x, 0.29, 0.027, 0.05, 0.25, chalk, n=7)
            m.roof(-0.06, 0.24, 0.52, 0.25, 0.30, 0.09, teal)
        if k == "clinic":
            b(-0.06, 0.196, 0.16, 0.017, 0.29, 0.047, clay)
            b(-0.06, 0.204, 0.051, 0.016, 0.24, 0.15, clay)
        if k == "fire":
            b(-0.08, 0.205, 0.28, 0.018, 0.05, 0.20, dark)
        if k == "tower":
            b(-0.06, -0.035, 0.57, 0.50, 0.61, 0.039, blush)
    elif k == "farm":
        for x in [-0.27, -0.11, 0.05]:
            b(x, 0.01, 0.095, 0.64, 0.04, 0.026, wood)
            for z in [-0.23, -0.08, 0.07, 0.22]:
                cy(x, z, 0.052, 0.065, 0.115, "#a4a943", 0.021, 5)
        hs(0.23, -0.12, 0.23, 0.26, 0.04, 0.21, ochre)
    elif k in ["factory", "recycle"]:
        hs(-0.04, 0.04, 0.55, 0.42, 0.04, 0.29, blush, teal)
        for i in range(2 if k == "factory" else 3):
            x = -0.22 + i * 0.19
            h = 0.57 + i * 0.093 if k == "factory" else 0.34
            cy(x, -0.20, 0.072, 0.04, h, clay if k == "factory" else teal, 0.051)
            cy(x, -0.20, 0.067, h + 0.015, 0.045, chalk)
    elif k == "solar":
        for x in [-0.2, 0.19]:
            cy(x, 0, 0.045, 0.04, 0.16, wood)
            for r in range(4):
                z = -0.265 + r * 0.135
                for c in range(2):
                    xx = x - 0.14 + c * 0.143
                    y = 0.23 - z * 0.32
                    m.face(
                        [
                            (xx, y, z),
                            (xx + 0.137, y, z),
                            (xx + 0.137, y - 0.041, z + 0.127),
                            (xx, y - 0.041, z + 0.127),
                        ],
                        ["#365e78", "#487e91"][(r + c) % 2],
                    )
    elif k == "wind":
        cy(0, 0, 0.19, 0.04, 0.56, chalk, 0.12)
        cy(0, 0, 0.17, 0.60, 0.17, clay, 0.02)
        for i in range(4):
            a = 0.57 + i * math.pi / 2

            def vane(r, s):
                return (
                    r * math.cos(a) - s * math.sin(a),
                    0.60 + r * math.sin(a) + s * math.cos(a),
                    0.15,
                )

            m.face(
                [vane(0, 0), vane(0.36, 0), vane(0.36, 0.085), vane(0.11, 0.038)], ochre
            )
        b(0, 0.147, 0.08, 0.04, 0.55, 0.085, dark)
    elif k == "park":
        for x, z, t in [
            (-0.2, -0.18, "cypress"),
            (0.19, -0.12, "olive"),
            (-0.22, 0.19, "olive"),
        ]:
            m.tree(x, z, 1, t)
        cy(0.13, 0.21, 0.128, 0.045, 0.08, chalk)
        cy(0.13, 0.21, 0.101, 0.126, 0.008, teal)
    elif k == "water":
        for x in [-0.14, 0.14]:
            for z in [-0.14, 0.14]:
                b(x, z, 0.055, 0.055, 0.04, 0.34, wood)
        cy(0, 0, 0.23, 0.36, 0.25, teal)
        cy(0, 0, 0.245, 0.37, 0.036, ochre)
        cy(0, 0, 0.245, 0.59, 0.037, chalk)
        cy(0, 0, 0.25, 0.625, 0.135, clay, 0.03)
    elif k == "port":
        for i in range(7):
            b(0, -0.28 + i * 0.091, 0.76, 0.081, 0.05, 0.07, wood)
        hs(-0.17, -0.07, 0.31, 0.3, 0.12, 0.19, chalk, teal)
        b(0.17, -0.18, 0.06, 0.065, 0.12, 0.48, ochre)
        b(0.16, 0.01, 0.07, 0.45, 0.56, 0.052, wood)
        b(0.16, 0.20, 0.014, 0.014, 0.31, 0.25, dark)
        b(0.16, 0.2, 0.13, 0.12, 0.22, 0.11, clay)
    elif k == "lab":
        hs(-0.14, 0.065, 0.36, 0.37, 0.04, 0.30)
        cy(0.15, -0.095, 0.19, 0.04, 0.32, chalk)
        for j in range(4):
            cy(
                0.15,
                -0.095,
                0.21 * math.cos(j * math.pi / 8),
                0.36 + 0.19 * math.sin(j * math.pi / 8),
                0.19 * (math.sin((j + 1) * math.pi / 8) - math.sin(j * math.pi / 8)),
                teal,
                0.21 * math.cos((j + 1) * math.pi / 8),
            )
    elif k == "market":
        for z, col in [(-0.17, teal), (0.14, clay)]:
            b(0, z, 0.62, 0.20, 0.04, 0.13, ochre)
            for x in [-0.26, 0.26]:
                b(x, z, 0.025, 0.025, 0.16, 0.17, wood)
            m.awning(0, z - 0.10, 0.67, 0.34, col)
            for x in [-0.19, 0, 0.19]:
                cy(x, z + 0.075, 0.065, 0.17, 0.04, blush, 0.035)
    elif k == "stadium":
        cy(0, 0, 0.365, 0.04, 0.14, ochre, 0.39, 14)
        cy(0, 0, 0.34, 0.18, 0.025, chalk, n=14)
        cy(0, 0, 0.27, 0.206, 0.006, green, n=14)
        b(0, 0, 0.02, 0.42, 0.213, 0.005, chalk)
        for x in [-0.22, 0.22]:
            b(x, 0, 0.06, 0.12, 0.213, 0.055, chalk)
    elif k == "mine":
        for i in range(7):
            a = i * 2.4
            cy(
                0.19 * math.cos(a),
                0.20 * math.sin(a),
                0.15,
                0.04,
                0.13 + (i % 3) * 0.06,
                "#99897a",
                0.073,
                5,
            )
        b(-0.16, 0, 0.07, 0.06, 0.04, 0.43, wood)
        b(0.17, 0, 0.07, 0.06, 0.04, 0.43, wood)
        b(0, 0, 0.47, 0.085, 0.45, 0.061, ochre)
    elif k == "dam":
        b(0, 0, 0.77, 0.24, 0.04, 0.37, ochre)
        for x in [-0.28, -0.10, 0.10, 0.28]:
            b(x, 0.13, 0.105, 0.04, 0.06, 0.29, teal)
            b(x, 0.21, 0.045, 0.19, 0.047, 0.18, chalk)
        b(0, 0, 0.81, 0.29, 0.41, 0.035, clay)
    elif k == "shelter":
        cy(0, 0, 0.33, 0.04, 0.20, chalk)
        cy(0, 0, 0.35, 0.24, 0.11, teal, 0.27)
        cy(0, 0, 0.27, 0.35, 0.085, teal, 0.086)
        b(0, 0.29, 0.20, 0.13, 0.04, 0.16, ochre)
        b(0, 0.36, 0.105, 0.02, 0.04, 0.13, dark)
    return m


def prop(kind):
    m = Kit()
    if kind in ["cypress", "olive", "pine", "palm"]:
        m.tree(0, 0, 0.9 if kind != "pine" else 1.3, kind)
    elif kind in ["shrub", "lavender", "reeds"]:
        for i in range(8):
            x = rng.uniform(-0.11, 0.11)
            z = rng.uniform(-0.1, 0.1)
            h = rng.uniform(0.09, 0.24)
            m.cylinder(x, z, 0.024, 0, h, green, 0.011, 4)
            if kind != "reeds":
                m.cylinder(
                    x,
                    z,
                    0.04,
                    h - 0.035,
                    0.066,
                    "#9b7a97" if kind == "lavender" else "#93a469",
                    0.008,
                    5,
                )
    elif kind in ["boulder", "shingle"]:
        for j in range(4):
            m.cylinder(
                rng.uniform(-0.18, 0.18),
                rng.uniform(-0.13, 0.14),
                0.08 + j * 0.026,
                0,
                (0.08 if kind == "shingle" else 0.16) + 0.018 * j,
                "#a69b83",
                0.035 + j * 0.011,
                5,
            )
    elif kind == "driftwood":
        m.box(0, 0, 0.34, 0.055, 0.0, 0.036, wood)
        m.box(0.065, 0.032, 0.036, 0.08, 0.012, 0.032, wood)
    elif kind == "skiff":
        m.cylinder(0, 0, 0.14, 0, 0.07, clay, 0.18, 4)
        m.box(0, 0, 0.016, 0.016, 0.07, 0.28, wood)
        m.face([(0, 0.34, 0), (0.126, 0.10, 0), (0, 0.105, 0)], chalk)
    elif kind == "buoy":
        m.cylinder(0, 0, 0.059, 0, 0.09, clay, 0.048)
        m.cylinder(0, 0, 0.047, 0.09, 0.04, chalk, 0.023)
    return m


def bake(triangles):
    # Local projection matches the original opening camera on the lot.
    s = 175
    w, h = 256, 288
    pixels = np.zeros((h, w, 4), dtype="uint8")
    buffer = np.full((h, w), -np.inf)
    direction = np.array([7.8, 10.85, 9.5])
    direction /= np.linalg.norm(direction)
    right = np.cross([0, 1, 0], direction)
    right /= np.linalg.norm(right)
    up = np.cross(direction, right)
    for tri, color in triangles:
        v = np.asarray(tri)
        xy = np.stack([w / 2 + s * (v @ right), h * 0.735 - s * (v @ up)], axis=1)
        lo = np.maximum(xy.min(axis=0).astype(int), [0, 0])
        hi = np.minimum(np.ceil(xy.max(axis=0)).astype(int), [w - 1, h - 1])
        if np.any(hi < lo):
            continue
        origin = xy[0]
        a, b = xy[1:] - origin
        det = a[0] * b[1] - a[1] * b[0]
        if abs(det) < 0.01:
            continue
        x = np.arange(lo[0], hi[0] + 1)[None, :] + 0.5 - origin[0]
        y = np.arange(lo[1], hi[1] + 1)[:, None] + 0.5 - origin[1]
        u = (x * b[1] - y * b[0]) / det
        t = (y * a[0] - x * a[1]) / det
        depth = v @ direction
        z = depth[0] + u * (depth[1] - depth[0]) + t * (depth[2] - depth[0])
        region = np.s_[lo[1] : hi[1] + 1, lo[0] : hi[0] + 1]
        write = (u >= 0) & (t >= 0) & (u + t <= 1) & (buffer[region] <= z)
        pixels[region][write] = [*color, 255]
        buffer[region][write] = z[write]
    return Image.fromarray(pixels).resize((128, 144), Image.Resampling.LANCZOS)


def main():
    MODELS.mkdir(parents=True, exist_ok=True)
    atlas = Image.new("RGBA", (8 * 128, 5 * 144))
    for i, kind in enumerate(KINDS + PROPS):
        kit = building(kind) if i < 24 else prop(kind)
        write_glb(MODELS / (kind + ".glb"), {kind: kit.triangles})
        plate = bake(kit.triangles)
        atlas.paste(plate, (i % 8 * 128, i // 8 * 144))
    atlas.save(OUT / "maquette.webp", lossless=True)
    # Five simplified landmark silhouettes for distant views and slow-loading previews.
    for k in ["wind", "hotel", "tower", "port", "water"]:
        m = building(k)
        faces = [
            (p, c)
            for p, c in m.triangles
            if np.linalg.norm(
                np.cross(np.subtract(p[1], p[0]), np.subtract(p[2], p[0]))
            )
            > 0.012
        ]
        write_glb(MODELS / (k + "-lod.glb"), {k: faces})


if __name__ == "__main__":
    main()
