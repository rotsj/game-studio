"""Model the walnut case, architectural modules and removable porcelain figures.
+Z is the face, Y is up. All figure sockets sit at the centre of one cell.
"""

from pathlib import Path
from math import sin, cos, pi
import sys
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT.parents[2] / "asset-production/tools"))
from glb import write_glb

OUT = ROOT / "public/atelier"
OUT.mkdir(exist_ok=True)
library = {}
faces = []
gold = "#c18d4d"
pale = "#f5cb79"
dark = "#302431"
wood = "#80503d"
walnut = "#4b3031"
blue = "#244799"
navy = "#243551"
cream = "#fff1ce"
silver = "#b8cfce"
ruby = "#bd4944"
turq = "#4eb6b3"
green = "#264b4d"
light = "#ffce80"


def color(c):
    return [int(c[i : i + 2], 16) for i in (1, 3, 5)]


def tri(a, b, c, ink):
    faces.append(([a, b, c], color(ink)))


def quad(a, b, c, d, ink):
    tri(a, b, c, ink)
    tri(a, c, d, ink)


def save(name):
    library[name] = faces.copy()
    faces.clear()


def box(x, y, z, w, h, d, c):
    x0, x1 = x - w / 2, x + w / 2
    y0, y1 = y - h / 2, y + h / 2
    z0, z1 = z - d / 2, z + d / 2
    pts = [
        (x0, y0, z0),
        (x1, y0, z0),
        (x1, y0, z1),
        (x0, y0, z1),
        (x0, y1, z0),
        (x1, y1, z0),
        (x1, y1, z1),
        (x0, y1, z1),
    ]
    for a, b, cc, e in [
        (0, 1, 2, 3),
        (7, 6, 5, 4),
        (1, 0, 4, 5),
        (2, 1, 5, 6),
        (3, 2, 6, 7),
        (0, 3, 7, 4),
    ]:
        quad(pts[a], pts[b], pts[cc], pts[e], c)


def loft(x, z, rows, segments=12, depth=1, shift=0):
    # Repeated radii and contrasting narrow flanges act as turned brass mouldings.
    for (y, r, ink), (yy, rr, _) in zip(rows, rows[1:]):
        for i in range(segments):
            a = 2 * pi * i / segments + shift
            b = 2 * pi * (i + 1) / segments + shift
            quad(
                (x + r * cos(a), y, z + depth * r * sin(a)),
                (x + rr * cos(a), yy, z + depth * rr * sin(a)),
                (x + rr * cos(b), yy, z + depth * rr * sin(b)),
                (x + r * cos(b), y, z + depth * r * sin(b)),
                ink,
            )


def turned(x, y, z, r, h, c, n=12):
    loft(x, z, [(y, 0, c), (y, r, c), (y + h, r, c), (y + h, 0, c)], n)


def pin(a, b, r, c, n=7):
    a = np.array(a)
    b = np.array(b)
    axis = (b - a) / np.linalg.norm(b - a)
    u = np.cross(axis, [1, 0, 0] if abs(axis[0]) < 0.8 else [0, 1, 0])
    u = u / np.linalg.norm(u)
    v = np.cross(axis, u)
    rim = [r * (cos(i * 2 * pi / n) * u + sin(i * 2 * pi / n) * v) for i in range(n)]
    for i, offset in enumerate(rim):
        other = rim[(i + 1) % n]
        quad(a + offset, a + other, b + other, b + offset, c)
        tri(a, a + other, a + offset, c)
        tri(b, b + offset, b + other, c)


def arch(x, y, z, r, h, c, thickness):
    pts = (
        [(x - r, y, z)]
        + [(x + r * cos(a), y + h + r * sin(a), z) for a in np.linspace(pi, 0, 13)]
        + [(x + r, y, z)]
    )
    for a, b in zip(pts, pts[1:]):
        pin(a, b, thickness, c, 6)


def rosette(x, y, z, r, c):
    for i in range(8):
        a, b = i * pi / 4, (i + 1) * pi / 4
        pin(
            (x + r * cos(a), y + r * sin(a), z),
            (x + r * cos(b), y + r * sin(b), z),
            r * 0.13,
            c,
        )
        pin((x, y, z), (x + r * cos(a), y + r * sin(a), z), r * 0.08, c)


# Cutaway dado, low enough to leave the adjacent floor visible.
box(0, 0.15, 0, 0.98, 0.30, 0.98, walnut)
box(0, 0.32, 0, 0.99, 0.065, 0.99, wood)
box(0, 0.365, 0, 0.87, 0.035, 0.87, gold)
box(0, 0.396, 0, 0.82, 0.035, 0.82, navy)
for x in [-0.435, 0.435]:
    box(x, 0.17, 0.492, 0.05, 0.22, 0.025, gold)
# The enamel cap is engraved with a central lozenge and four mitred scotia edges.
for sign in [-1, 1]:
    for j in [-1, 1]:
        pin((0, 0.422, 0.20 * sign), (0.20 * j, 0.422, 0), 0.012, "#657889", 4)
box(0, 0.419, 0, 0.052, 0.014, 0.052, gold)
save("dado")
# Rear equipment interleaves windows on later wings without entering a playable cell.
for kind in ["pipes", "library", "organ"]:
    box(0, 0.86, 0, 1.0, 1.72, 0.24, walnut)
    if kind == "library":
        for y in [0.31, 0.76, 1.21]:
            box(0, y, 0.19, 0.95, 0.07, 0.29, gold)
            for i in range(7):
                x = -0.37 + i * 0.122
                h = 0.23 + 0.05 * ((i * 3 + int(y * 4)) % 3)
                box(
                    x,
                    y + h / 2 + 0.055,
                    0.16,
                    0.108,
                    h,
                    0.13,
                    [green, navy, wood, ruby][i % 4],
                )
                box(x, y + 0.13, 0.238, 0.076, 0.022, 0.015, gold)
    else:
        for i in range(5):
            x = -0.37 + i * 0.185
            h = 0.66 + 0.115 * (i if kind == "organ" else abs(i - 2))
            pin((x, 0.27, 0.15), (x, 0.27 + h, 0.15), 0.066, gold, 10)
            for yy in [0.34, 0.41, 0.22 + h, 0.29 + h]:
                turned(x, yy, 0.15, 0.082, 0.043, pale)
            if kind == "organ":
                box(x, 0.36 + h * 0.6, 0.22, 0.043, 0.1, 0.02, navy)
        box(0, 0.21, 0.08, 0.98, 0.14, 0.30, wood)
    for x in [-0.48, 0.48]:
        box(x, 0.86, 0.16, 0.081, 1.75, 0.24, gold)
    box(0, 1.76, 0.04, 1.04, 0.10, 0.32, wood)
    box(0, 1.82, 0.05, 1.06, 0.04, 0.32, pale)
    save(kind)
for i in [-1, 1]:
    x = i * 0.42
    loft(
        x,
        0,
        [
            (0.02, 0.083, gold),
            (0.07, 0.068, navy),
            (0.12, 0.044, wood),
            (0.35, 0.051, gold),
            (0.42, 0.081, pale),
            (0.46, 0.052, gold),
            (0.49, 0, gold),
        ],
        8,
    )
pin((-0.50, 0.31, 0), (0.50, 0.31, 0), 0.029, gold)
pin((-0.50, 0.13, 0), (0.50, 0.13, 0), 0.018, wood)
save("rail")
# Pierced corner lamp with octagonal cap and bell-shaped stem.
loft(
    0,
    0,
    [
        (0, 0.16, wood),
        (0.075, 0.16, gold),
        (0.10, 0.10, wood),
        (0.40, 0.062, gold),
        (0.44, 0.13, wood),
        (0.52, 0.17, gold),
        (0.54, 0.155, light),
        (0.79, 0.12, light),
        (0.80, 0.16, gold),
        (0.95, 0.051, wood),
        (1.01, 0, pale),
    ],
    8,
)
for i in range(4):
    a = pi * 0.25 + i * pi * 0.5
    pin(
        (0.156 * cos(a), 0.52, 0.156 * sin(a)),
        (0.123 * cos(a), 0.80, 0.123 * sin(a)),
        0.015,
        wood,
    )
save("sconce")
# Modular apsidal window. The lights are embedded in glass, not game pickup markers.
for name, glass in [("sapphire", "#6688be"), ("amber", "#d89354"), ("opal", "#77bbb1")]:
    box(0, 0.82, 0, 0.99, 1.64, 0.18, navy)
    box(0, 0.26, 0.12, 0.87, 0.40, 0.12, wood)
    box(0, 0.27, 0.19, 0.68, 0.24, 0.05, walnut)
    box(0, 0.91, 0.12, 0.73, 0.68, 0.04, glass)
    for i in range(14):
        a, b = np.pi * i / 14, np.pi * (i + 1) / 14
        tri(
            (0, 1.25, 0.148),
            (0.365 * cos(a), 1.25 + 0.365 * sin(a), 0.148),
            (0.365 * cos(b), 1.25 + 0.365 * sin(b), 0.148),
            glass,
        )
    arch(0, 0.55, 0.16, 0.385, 0.70, gold, 0.045)
    arch(0, 0.56, 0.18, 0.32, 0.69, navy, 0.018)
    for x in [-0.17, 0, 0.17]:
        box(x, 0.94, 0.18, 0.029, 0.78, 0.04, navy)
    box(0, 0.88, 0.18, 0.70, 0.038, 0.045, navy)
    rosette(0, 1.34, 0.18, 0.14, navy)
    for x in [-0.49, 0.49]:
        box(x, 0.88, 0.13, 0.09, 1.75, 0.22, wood)
        box(x, 0.56, 0.18, 0.13, 0.08, 0.23, gold)
        box(x, 1.69, 0.13, 0.15, 0.13, 0.25, gold)
    box(0, 0.52, 0.17, 1.03, 0.095, 0.27, gold)
    box(0, 1.75, 0.02, 1.04, 0.10, 0.30, wood)
    box(0, 1.82, 0.02, 1.05, 0.045, 0.30, gold)
    save("window-" + name)
# Centre clock pavilion set above the rear cornice.
box(0, 0.85, 0, 1.1, 1.7, 0.28, walnut)
tri((-0.67, 1.62, 0.16), (0.67, 1.62, 0.16), (0, 2.25, 0.16), blue)
for x in [-0.67, 0.67]:
    pin((x, 1.62, 0.18), (0, 2.25, 0.18), 0.046, pale)
pin((0, 1.50, 0.15), (0, 1.50, 0.23), 0.46, gold, 32)
pin((0, 1.50, 0.23), (0, 1.50, 0.26), 0.395, cream, 32)
for i in range(12):
    a = i * pi / 6
    pin(
        (0.31 * sin(a), 1.50 + 0.31 * cos(a), 0.27),
        (0.36 * sin(a), 1.50 + 0.36 * cos(a), 0.27),
        0.014,
        navy,
    )
pin((0, 1.50, 0.28), (-0.17, 1.73, 0.28), 0.026, navy)
pin((0, 1.50, 0.29), (0.22, 1.61, 0.29), 0.021, navy)
box(0, 0.62, 0.18, 0.49, 0.79, 0.05, navy)
pin((0, 1.01, 0.22), (0.08, 0.47, 0.22), 0.023, gold)
pin((0.08, 0.46, 0.20), (0.08, 0.46, 0.24), 0.135, pale)
save("pendulum")
# Gallery furniture, each sharing a distinct fixed footprint.
for i in range(5):
    box(
        0,
        0.034 * (i + 1),
        -0.38 + 0.19 * i,
        0.79,
        0.068 * (i + 1),
        0.20,
        wood if i % 2 else gold,
    )
save("stair")
for x in [-0.37, 0.37]:
    box(x, 0.04, 0, 0.11, 0.08, 0.97, gold)
for z in np.linspace(-0.43, 0.43, 6):
    box(0, 0.035, z, 0.79, 0.07, 0.07, wood)
save("catwalk")
box(0, 0.06, 0, 0.93, 0.12, 0.90, navy)
for x in [-0.37, 0.37]:
    box(x, 0.14, 0, 0.065, 0.08, 0.82, pale)
for z in [-0.37, 0.37]:
    box(0, 0.14, z, 0.82, 0.08, 0.065, pale)
for z in [-0.20, 0, 0.20]:
    box(0, 0.145, z, 0.57, 0.07, 0.065, gold)
save("lift")
for x in [-0.44, 0.44]:
    box(x, 0.74, 0, 0.13, 1.48, 0.21, walnut)
    box(x, 0.70, 0.13, 0.06, 1.42, 0.05, gold)
box(0, 0.63, 0, 0.77, 1.26, 0.14, blue)
box(0, 0.61, 0.09, 0.55, 0.97, 0.06, navy)
for x in [-0.22, 0.22]:
    box(x, 0.64, 0.135, 0.026, 0.81, 0.02, gold)
arch(0, 0.1, 0.15, 0.42, 1.04, pale, 0.057)
pin((0.17, 0.54, 0.11), (0.17, 0.54, 0.20), 0.056, pale)
rosette(0, 0.97, 0.13, 0.13, gold)
save("door")
# The released leaf is turned against the jamb, leaving the threshold visibly lit.
for x in [-0.44, 0.44]:
    box(x, 0.74, 0, 0.13, 1.48, 0.21, walnut)
    box(x, 0.70, 0.13, 0.06, 1.42, 0.05, gold)
box(0, 0.63, -0.06, 0.77, 1.26, 0.08, navy)
box(-0.32, 0.62, 0.22, 0.12, 1.18, 0.53, blue)
box(-0.26, 0.62, 0.42, 0.025, 0.92, 0.035, pale)
arch(0, 0.1, 0.15, 0.42, 1.04, pale, 0.057)
box(0, 0.045, 0.18, 0.78, 0.08, 0.51, pale)
save("door-open")
box(0, 0.37, 0, 0.71, 0.71, 0.70, wood)
for x in [-0.31, 0.31]:
    box(x, 0.37, 0, 0.08, 0.76, 0.76, gold)
    for y in [0.13, 0.6]:
        pin((x, y, 0.36), (x, y, 0.39), 0.035, pale)
for y in [0.07, 0.68]:
    box(0, y, 0, 0.78, 0.08, 0.75, walnut)
pin((-0.27, 0.13, 0.365), (0.27, 0.60, 0.365), 0.048, walnut)
save("crate")
for x in [-0.36, -0.18, 0, 0.18, 0.36]:
    box(x, 0.47, 0, 0.065, 0.94, 0.11, ruby)
    loft(x, 0, [(0.90, 0.095, pale), (1.11, 0, pale)], 4)
for y in [0.22, 0.68]:
    box(0, y, 0, 0.84, 0.075, 0.12, gold)
save("gate")
turned(0, 0.02, 0, 0.40, 0.05, gold, 8)
turned(0, 0.07, 0, 0.30, 0.05, green, 8)
turned(0, 0.12, 0, 0.16, 0.03, pale, 8)
save("plate")
turned(0, 0.03, 0, 0.31, 0.10, wood)
pin((0, 0.12, 0), (0.16, 0.56, 0), 0.044, gold)
turned(0.16, 0.50, 0, 0.10, 0.14, ruby)
save("lever")
loft(
    0,
    0,
    [
        (0.08, 0, gold),
        (0.08, 0.34, pale),
        (0.14, 0.34, gold),
        (0.22, 0.26, gold),
        (0.42, 0.17, pale),
        (0.48, 0.08, wood),
        (0.52, 0, gold),
    ],
    16,
)
turned(0, 0.50, 0, 0.048, 0.12, gold)
save("bell")
for i in range(12):
    a = 2 * pi * i / 12
    pin(
        (0.23 * cos(a), 0.13, 0.23 * sin(a)),
        (0.36 * cos(a), 0.13, 0.36 * sin(a)),
        0.067,
        gold,
        4,
    )
turned(0, 0.09, 0, 0.28, 0.09, ruby, 18)
turned(0, 0.18, 0, 0.13, 0.04, navy, 12)
save("gear")
for x in [-0.11, 0.11]:
    rosette(x, 0.66, 0, 0.11, pale)
pin((0, 0.60, 0), (0, 0.14, 0), 0.058, pale)
box(0.10, 0.23, 0, 0.17, 0.07, 0.09, pale)
box(0.08, 0.14, 0, 0.13, 0.07, 0.09, pale)
save("key")
loft(
    0,
    0,
    [(0.12, 0, turq), (0.44, 0.25, "#8de1d6"), (0.53, 0.19, cream), (0.74, 0, cream)],
    5,
    1,
    pi / 8,
)
turned(0, 0.126, 0, 0.13, 0.03, gold)
save("memory")
# Figures: articulated feet, turned coats, raised collars, porcelain face and fixed forward nose.
for kind, cloth in [
    ("courier", "#3faeb0"),
    ("patrol", "#a24847"),
    ("sentry", "#744594"),
    ("listener", "#916347"),
    ("lantern", "#49678c"),
    ("hunter", "#5e3945"),
]:
    for x in [-0.115, 0.115]:
        box(x, 0.09, 0.045, 0.15, 0.14, 0.26, navy)
        turned(x, 0.14, 0, 0.059, 0.19, gold)
    z = 0.11 if kind == "hunter" else 0
    loft(
        0,
        0,
        [
            (0.23, 0, cloth),
            (0.23, 0.266, gold),
            (0.265, 0.272, cloth),
            (0.45, 0.19, cloth),
            (0.56, 0.23, gold),
            (0.595, 0.21, cloth),
            (0.62, 0.10, cloth),
        ],
        10,
        0.83,
    )
    pin((-0.17, 0.53, 0), (-0.255, 0.32, 0.07), 0.063, cloth)
    pin((0.18, 0.53, 0), (0.27, 0.37, 0.11), 0.062, cloth)
    loft(
        0,
        z,
        [
            (0.60, 0.085, gold),
            (0.64, 0.15, cream),
            (0.72, 0.193, cream),
            (0.82, 0.18, cream),
            (0.85, 0.10, wood),
        ],
        12,
        0.86,
    )
    for x in [-0.073, 0.073]:
        box(x, 0.748, z + 0.15, 0.051, 0.035, 0.02, navy)
    pin((0, 0.73, z + 0.14), (0, 0.715, z + 0.234), 0.034, gold)
    if kind == "courier":
        loft(
            0,
            0,
            [
                (0.81, 0.23, navy),
                (0.85, 0.22, turq),
                (0.89, 0.206, blue),
                (1.02, 0.08, gold),
                (1.025, 0, gold),
            ],
            12,
        )
        pin((-0.19, 0.52, 0.12), (0.15, 0.27, 0.15), 0.026, walnut)
        box(-0.19, 0.33, 0.15, 0.16, 0.15, 0.07, wood)
    elif kind == "sentry":
        loft(
            0,
            0,
            [
                (0.52, 0.23, pale),
                (0.56, 0.36, gold),
                (0.65, 0.31, ruby),
                (0.68, 0.21, gold),
            ],
            14,
        )
        loft(
            0,
            0,
            [
                (0.81, 0.23, navy),
                (0.85, 0.22, gold),
                (0.96, 0.12, gold),
                (1.09, 0, pale),
            ],
            8,
        )
    elif kind == "listener":
        pin((-0.13, 0.77, 0), (-0.34, 0.93, 0.015), 0.095, gold)
        pin((-0.30, 0.89, 0), (-0.45, 1.03, 0.02), 0.154, pale)
        pin((-0.45, 1.03, 0.02), (-0.46, 1.04, 0.02), 0.12, walnut)
    elif kind == "hunter":
        pin((0, 0.72, 0.24), (0, 0.65, 0.41), 0.092, walnut)
        for x in [-0.13, 0.13]:
            loft(x, z, [(0.80, 0.08, navy), (1.02, 0.012, ruby)], 4)
    elif kind == "patrol":
        loft(
            0,
            0,
            [
                (0.80, 0.24, navy),
                (0.84, 0.24, ruby),
                (0.85, 0.18, navy),
                (1.06, 0.15, navy),
                (1.07, 0, gold),
            ],
            12,
        )
    elif kind == "lantern":
        loft(0, 0, [(0.80, 0.22, navy), (0.84, 0.24, gold), (0.96, 0, navy)], 8)
        pin((0.29, 0.17, 0.12), (0.29, 0.98, 0.12), 0.032, gold)
    if kind in ["courier", "lantern"]:
        lx = 0.31
        loft(
            lx,
            0.13,
            [
                (0.14, 0, gold),
                (0.14, 0.102, gold),
                (0.18, 0.10, light),
                (0.31, 0.091, light),
                (0.32, 0.107, gold),
                (0.38, 0.045, gold),
                (0.38, 0, gold),
            ],
            6,
        )
    save(kind)

write_glb(OUT / "cabinet.glb", library)
# Three physically related material maps of parquet, with alternating veneer direction.
N = 512
y, x = np.mgrid[:N, :N]
diag = (x + y) / N
rng = np.random.default_rng(1804)
seam = np.minimum.reduce([x, y, N - 1 - x, N - 1 - y]) < 7
inlay = (np.minimum.reduce([x, y, N - 1 - x, N - 1 - y]) > 19) & (
    np.minimum.reduce([x, y, N - 1 - x, N - 1 - y]) < 23
)
plank = (x // 64 + y // 128) % 2
grain = np.sin(2 * pi * (diag * 12 + 0.7 * np.sin(y / 57))) + np.sin(
    2 * pi * (x - y) / 41
)
h = np.where(seam, -0.25, 0) + 0.025 * grain
s = (
    grain * 6
    + plank * 13
    + np.where((x % 64 < 3) | (y % 128 < 3), -50, 0)
    + rng.normal(0, 1.7, (N, N))
    + np.where(seam, -32, 0)
    + np.where(inlay, 27, 0)
)
base = (
    np.stack([175 + s, 146 + s * 0.85, 113 + s * 0.77], axis=-1)
    .clip(0, 255)
    .astype("uint8")
)
Image.fromarray(base).save(OUT / "walnut-albedo.webp", quality=84)
gy, gx = np.gradient(h)
normal = (
    np.stack([128 - 110 * gx, 128 - 110 * gy, 255 - gx**2 - gy**2], axis=-1)
    .clip(0, 255)
    .astype("uint8")
)
Image.fromarray(normal).save(OUT / "walnut-normal.png")
orm = np.stack(
    [np.where(seam, 187, 255), np.where(inlay, 111, 194), np.where(inlay, 86, 0)],
    axis=-1,
).astype("uint8")
Image.fromarray(orm).save(OUT / "walnut-orm.png")
# Bake the cabinet's fixed window direction and its soft fill into the veneer.
# This retains the three authoring maps without compiling a PBR pipeline on entry.
tangent_normal = normal.astype(float) / 127.5 - 1
window = np.array([-0.45, 0.50, 1.0])
window /= np.linalg.norm(window)
light = np.clip(tangent_normal @ window, 0, 1)
occlusion, roughness, metal = (orm.astype(float) / 255).transpose(2, 0, 1)
light = (0.76 + 0.27 * light) * (0.73 + 0.27 * occlusion)
sheen = (1 - roughness) * (0.02 + 0.09 * metal)
veneer = np.clip(base * light[:, :, None] + sheen[:, :, None] * [119, 88, 59], 0, 255)
Image.fromarray(veneer.astype("uint8")).save(OUT / "walnut-finish.webp", quality=87)
# Radial lens pool with the lantern's projected keyhole and a soft contact shadow.
axis = np.linspace(-1, 1, 256)
xx, yy = np.meshgrid(axis, axis)
r = np.sqrt(xx**2 + yy**2)
alpha = (np.maximum(0, 1 - r) ** 1.55 * 209).astype("uint8")
lens = np.dstack(
    [
        np.full_like(alpha, 255),
        np.full_like(alpha, 211),
        np.full_like(alpha, 119),
        alpha,
    ]
)
im = Image.fromarray(lens)
pen = ImageDraw.Draw(im)
# The lantern lens casts its toothed brass bezel and an off-axis specular glint.
bezel = []
for i in range(48):
    radius = 23 if i % 4 in (1, 2) else 19
    theta = 2 * pi * i / 48
    bezel.append((128 + cos(theta) * radius, 174 + sin(theta) * radius))
pen.line(bezel + [bezel[0]], fill=(255, 227, 155, 134), width=2)
for px, py, radius in [(162, 149, 9), (102, 156, 5)]:
    pen.polygon([(px, py - radius), (px + 2, py - 1), (px + radius, py),
                 (px + 1, py + 2), (px, py + radius), (px - 2, py + 1),
                 (px - radius, py), (px - 1, py - 2)], fill=(255, 242, 199, 205))
pen.ellipse((118, 159, 139, 180), fill=(255, 236, 169, 210))
pen.polygon([(124, 175), (132, 175), (137, 192), (119, 192)], fill=(255, 236, 169, 210))
im.save(OUT / "lantern-pool.png")
alpha = (np.maximum(0, 1 - r) ** 1.22 * 166).astype("uint8")
Image.fromarray(
    np.dstack(
        [
            np.full_like(alpha, 28),
            np.full_like(alpha, 19),
            np.full_like(alpha, 29),
            alpha,
        ]
    )
).save(OUT / "contact.png")
