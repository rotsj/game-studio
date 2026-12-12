"""Original slip-cast miniatures. Y up, north -Z, pivot at the centre of the foot."""

from pathlib import Path
import math
import sys
import json
import numpy as np
from random import Random
from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "tools"))
from glb import write_glb, read_glb

OUT = HERE.parents[1] / "game-portfolio/games/10-foldgarden/public/studio"
OUT.mkdir(exist_ok=True, parents=True)


def rgb(h):
    return np.array(list(bytes.fromhex(h)), dtype=float)


def pigment(c, factor=1):
    return np.clip(rgb(c) * factor, 0, 255)


def loft(profile, sides, colors, cx=0, cz=0, sx=1, sz=1, shape="round", phase=0):
    rings = []
    for y, r in profile:
        if shape == "clay":
            k = 0.77
            outline = [
                (-k, -1),
                (k, -1),
                (1, -k),
                (1, k),
                (k, 1),
                (-k, 1),
                (-1, k),
                (-1, -k),
            ]
        else:
            outline = [
                (
                    math.cos(i * math.tau / sides + phase),
                    math.sin(i * math.tau / sides + phase),
                )
                for i in range(sides)
            ]
        rings.append([(cx + x * r * sx, y, cz + z * r * sz) for x, z in outline])
    faces = []
    for j, (a, b) in enumerate(zip(rings, rings[1:])):
        for i in range(len(a)):
            q = (i + 1) % len(a)
            col = pigment(colors[j % len(colors)], 1 + 0.018 * math.sin(1.7 * i + j))
            faces.extend([([a[i], b[i], b[q]], col), ([a[i], b[q], a[q]], col)])
    for i in range(1, len(rings[0]) - 1):
        faces.extend(
            [
                ([rings[0][0], rings[0][i], rings[0][i + 1]], pigment(colors[0])),
                ([rings[-1][0], rings[-1][i + 1], rings[-1][i]], pigment(colors[-1])),
            ]
        )
    return faces


def plate(profile, colors):
    return loft(profile, 8, colors, shape="clay")


def lathe(profile, colors, **kwargs):
    return loft(profile, 16, colors, **kwargs)


def transform(faces, x=0, y=0, z=0, scale=1, rot=0):
    cs, sn = np.cos(rot), np.sin(rot)
    a = np.array([[cs, 0, -sn], [0, 1, 0], [sn, 0, cs]])
    return [(np.asarray(pts) @ a * scale + np.array([x, y, z]), c) for pts, c in faces]


def branch(a, b, r, s, color):
    v = np.array(b) - np.array(a)
    u = v / np.linalg.norm(v)
    tangent = np.cross(u, [0, 0, 1] if abs(u[2]) < 0.9 else [1, 0, 0])
    tangent /= np.linalg.norm(tangent)
    cross = np.cross(u, tangent)
    ra = [
        np.array(a) + r * (math.cos(k) * tangent + math.sin(k) * cross)
        for k in np.arange(8) * math.tau / 8
    ]
    rb = [
        np.array(b) + s * (math.cos(k) * tangent + math.sin(k) * cross)
        for k in np.arange(8) * math.tau / 8
    ]
    out = []
    for i in range(8):
        j = (i + 1) % 8
        out.extend(
            [
                ([ra[i], ra[j], rb[i]], pigment(color)),
                ([ra[j], rb[j], rb[i]], pigment(color)),
            ]
        )
    return out


foliage = [
    ["335740", "3c6b4a", "65905a", "83a568"],  # spring tea tips
    ["2c514a", "386857", "598469", "79a480"],  # summer pine
    ["814d38", "a05f3e", "c1834e", "d3a865"],  # autumn maple
    ["425c58", "576e68", "82948a", "a3b2a1"],  # winter juniper
]


def bonsai(n):
    rng = Random(n + 513)
    scale = 0.84 + 0.15 * rng.random()
    tree = lathe(
        [(0, 0.14), (0.045, 0.15), (0.07, 0.1)], ["53644a", "778d51", "90a55e"], sx=1.4
    )
    a = (0, 0.03, 0)
    b = (0.06, 0.22, -0.015)
    c = (-0.025, 0.42, 0.015)
    tree += branch(a, b, 0.055, 0.042, "705138") + branch(b, c, 0.044, 0.032, "805e44")
    for j, (dx, y, dz, rad) in enumerate(
        [
            (-0.18, 0.32, 0.025, 0.19),
            (0.17, 0.43, 0.045, 0.20),
            (-0.12, 0.52, -0.07, 0.2),
            (0.045, 0.66, -0.02, 0.18),
        ]
    ):
        dx += rng.uniform(-0.05, 0.05)
        tree += branch(b if j < 2 else c, (dx, y, dz), 0.03, 0.016, "796044")
        for k in range(4):
            px = dx + math.cos(k * 2) * rad * 0.53
            pz = dz + math.sin(k * 2) * rad * 0.54
            tree += loft(
                [
                    (y - 0.04, rad * 0.48),
                    (y, rad * 0.84),
                    (y + 0.055, rad * 0.8),
                    (y + 0.098, rad * 0.34),
                ],
                8,
                foliage[n // 2],
                px,
                pz,
                phase=0.14 * k,
            )
    return transform(tree, scale=scale)


def arch(gate=False):
    out = []
    cols = ("984f38", "be7050", "e6ba83") if gate else ("397d7c", "64aca3", "a4dcce")
    radius = 0.235
    for side in (-1, 1):
        out += lathe(
            [(0, 0.104), (0.045, 0.104), (0.062, 0.075), (0.22, 0.067)],
            ["bd9a70", *cols],
            cx=radius * side,
        )
    for k in range(12):
        t = k * math.pi / 12
        u = (k + 1) * math.pi / 12
        a = (radius * math.cos(t), 0.215 + radius * math.sin(t), 0)
        b = (radius * math.cos(u), 0.215 + radius * math.sin(u), 0)
        out += branch(a, b, 0.068, 0.068, cols[2 if k in (3, 8) else k % 2])
    return out


def arrow():
    p = [
        (-0.074, 0.146),
        (0.074, 0.146),
        (0.074, -0.20),
        (0.17, -0.20),
        (0, -0.44),
        (-0.17, -0.20),
        (-0.074, -0.20),
    ]
    out = []
    for tri in [[0, 1, 2], [0, 2, 6], [3, 4, 5]]:
        out.append(
            ([(p[i][0], 0.024, p[i][1]) for i in tri], np.array([250, 248, 241]))
        )
    return out


parts = {}
parts["foot"] = plate(
    [(0, 0.54), (0.045, 0.57), (0.09, 0.57), (0.12, 0.53)],
    ["564d44", "725b4f", "976f55", "ab856b"],
)
parts["course"] = plate(
    [
        (0, 0.525),
        (0.035, 0.55),
        (0.12, 0.55),
        (0.15, 0.535),
        (0.174, 0.54),
        (0.20, 0.54),
    ],
    ["91694f", "b28a68", "c69e7e", "99765b", "ae876a", "ba9475"],
)
part_colors = {
    "plain": "dbcca6",
    "tree": "b2be80",
    "seed": "dbad78",
    "home": "b0c8b3",
    "inlet": "8bc3b5",
    "landing": "9bcac3",
    "rune": "e0c895",
    "gate": "d8ac8c",
    "hinge": "bec6ac",
    "lift": "a7c7b1",
}
for style, (name, shade) in enumerate(part_colors.items()):
    # A lip, waist and clay slip stripe are keyed to the ceramic fitting.
    edge = [0.55, 0.56, 0.52, 0.56, 0.565, 0.54, 0.51, 0.56, 0.53, 0.58][style]
    face = [0.568, 0.548, 0.563, 0.537, 0.566, 0.536, 0.555, 0.535, 0.55, 0.566][style]
    stripe = [
        "d5c3a2",
        "b5bf87",
        "deb66f",
        "a4c6b0",
        "76b7a7",
        "83bcb4",
        "debd79",
        "c08c6b",
        "b2b59b",
        "93b19e",
    ][style]
    parts[name] = plate(
        [
            (0, 0.54),
            (0.027, edge),
            (0.053, 0.576),
            (0.078, 0.582),
            (0.095, edge),
            (0.108, 0.577),
            (0.127, face),
        ],
        ["8d6851", "b68f70", "d8bf94", stripe, "b69b76", "e7d8b8", shade],
    )
    # Iron-oxide slip dots on opposite corners leave the centre clear for the directional inlay.
    for sign in (-1, 1):
        for k in range(3):
            parts[name] += loft(
                [(0.127, 0.009), (0.130, 0.009)],
                6,
                ["927e60"],
                sign * (0.39 - 0.043 * k),
                sign * 0.43,
            )
parts["pointer"] = arrow()
parts["pip"] = loft(
    [(0, 0.065), (0.042, 0.09), (0.12, 0.074), (0.179, 0.021)],
    10,
    ["bd512f", "e98035", "ffc868", "ffe3a2"],
    sz=0.78,
)
parts["bowl"] = lathe(
    [
        (0, 0.17),
        (0.05, 0.19),
        (0.09, 0.24),
        (0.13, 0.25),
        (0.142, 0.217),
        (0.074, 0.14),
    ],
    ["638777", "80a88d", "a2c2a3", "e5d6a5", "729d91", "496f69"],
)
parts["water-arch"] = arch()
parts["lock-arch"] = arch(True)
parts["talisman"] = loft(
    [(0, 0.10), (0.045, 0.13), (0.23, 0.105), (0.30, 0.025)],
    5,
    ["aa8651", "e4bd70", "fff0b3", "f7e2a2"],
)
assert len(parts) == 18
for n in range(24):
    if n < 8:
        obj = bonsai(n)
    elif n < 16:
        rng = Random(n)
        obj = []
        for k in range(4):
            r = rng.uniform(0.042, 0.092)
            x = rng.uniform(-0.14, 0.14)
            z = rng.uniform(-0.08, 0.08)
            obj += loft(
                [
                    (0, r * 0.78),
                    (r * 0.34, r),
                    (r * 0.75, r * 0.74),
                    (r * 0.96, r * 0.32),
                ],
                7,
                ["888974", "a0a18b", "bebca0", "cfcbaf"],
                x,
                z,
                sx=1.35,
                phase=k,
            )
    else:
        rng = Random(n)
        obj = []
        for k in range(8):
            dx = rng.uniform(-0.15, 0.15)
            dz = rng.uniform(-0.13, 0.13)
            h = rng.uniform(0.12, 0.27)
            obj += branch(
                (dx * 0.15, 0, dz * 0.15),
                (dx * 0.55, h * 0.55, dz * 0.55),
                0.012,
                0.025,
                "6e8556",
            )
            obj += branch(
                (dx * 0.55, h * 0.55, dz * 0.55), (dx, h, dz), 0.025, 0.001, "99a66b"
            )
    parts[f"plant-{n:02}"] = obj
write_glb(OUT / "terraces.glb", parts)
(HERE / "anchors.json").write_text(
    json.dumps(
        {
            "axes": "X east, Y up, Z south",
            "tilePitch": 1.26,
            "units": "model units",
            "anchor": "centre of foot, local Y=0",
            "modules": list(parts)[:18],
            "variants": list(parts)[18:],
            "capTop": 0.127,
            "treeAnchor": [0.22, 0.127, 0.20],
            "markAnchor": [0, 0.13, 0],
        },
        indent=2,
    )
    + "\n"
)


def bake_cover():
    pieces = []
    arrangement = [
        (-1, -1, 1, "tree"),
        (0, -1, 3, "inlet"),
        (1, -1, 2, "tree"),
        (-1, 0, 2, "plain"),
        (0, 0, 1, "seed"),
        (1, 0, 3, "tree"),
        (0, 1, 2, "home"),
    ]
    for j, (xx, zz, h, kind) in enumerate(arrangement):
        x, z = xx * 1.24, zz * 1.24
        add = lambda name, y=0, dx=0, dz=0, sc=1, r=0: pieces.extend(
            transform(parts[name], x + dx, y, z + dz, sc, r)
        )
        add("foot")
        for lev in range(1 + h):
            add("course", 0.12 + 0.20 * lev)
        top = 0.12 + 0.20 * (1 + h)
        add(kind, top)
        top += 0.13
        if kind == "tree":
            add("plant-0" + str(j % 2), top, sc=1.34)
        if kind == "inlet":
            add("water-arch", top, sc=1.6)
        if kind == "home":
            add("bowl", top, sc=1.6)
        if kind == "seed":
            add("pip", top, sc=1.7)
        add("plant-" + str(16 + j), top, -0.27, 0.23, 0.65)
        add("plant-" + str(10 + j % 5), top, 0.28, -0.29, 0.8)
    # Supersampled orthographic gallery photograph with a soft contact shadow.
    size = (1440, 1140)
    img = Image.new("RGBA", size)
    shadow = Image.new("RGBA", size)
    draw = ImageDraw.Draw(shadow)
    scale = 232
    ex = np.array([0.82, 0, -0.57])
    ey = np.array([0.30, -0.85, 0.44])
    depth = np.cross(ex, ey)

    def project(p):
        return np.stack([710 + p @ ex * scale, 700 + p @ ey * scale], axis=-1)

    for xx, zz, *_ in arrangement:
        x, y = project(np.array([xx * 1.24 + 0.15, 0, zz * 1.24 + 0.13]))
        draw.ellipse((x - 155, y - 63, x + 155, y + 70), fill=(43, 60, 55, 90))
    img = Image.alpha_composite(img, shadow.filter(ImageFilter.GaussianBlur(25)))
    draw = ImageDraw.Draw(img)
    ordered = []
    for pts, col in pieces:
        p = np.array(pts)
        n = np.cross(p[1] - p[0], p[2] - p[0])
        n /= max(np.linalg.norm(n), 1e-8)
        shade = 0.85 + 0.19 * max(0, n @ [-0.35, 0.86, -0.35]) + 0.055 * n[0]
        ordered.append(
            (
                p.mean(axis=0) @ depth,
                project(p),
                np.clip(col * shade, 0, 255).astype(int),
            )
        )
    for _, p, c in sorted(ordered, key=lambda item: item[0], reverse=True):
        draw.polygon([tuple(pt) for pt in p], fill=tuple(c) + (255,))
    img.resize((864, 684), Image.Resampling.LANCZOS).save(
        OUT / "cover.webp", quality=91, method=6
    )


bake_cover()
