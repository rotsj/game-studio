"""Harbor Wake relief: baked pigment, schist terraces, marsh grasses and a lofted foil."""

import math
import random
import numpy as np


def color(code):
    return np.array([int(code[i : i + 2], 16) for i in (0, 2, 4)], dtype=float)


def tint(rgb, gain):
    return np.clip(rgb * gain, 0, 255)


class Part:
    def __init__(self):
        self.faces = []

    def tri(self, a, b, c, pigment, lit=True):
        p = np.array([a, b, c], float)
        n = np.cross(p[1] - p[0], p[2] - p[0])
        if n[1] < 0:
            p = p[[0, 2, 1]]
            n = -n
        rate = 1
        if lit:
            n = n / max(1e-12, np.linalg.norm(n))
            rate = 0.73 + 0.34 * np.dot(n, (-0.53, 0.81, 0.24))
        self.faces.append((p, tint(pigment, rate)))

    def quad(self, a, b, c, d, pigment, lit=True):
        self.tri(a, b, c, pigment, lit)
        self.tri(a, c, d, pigment, lit)

    def ribbon(self, points, width, pigment):
        """A narrow pigmented strip on a horizontal surface; taper both ends."""
        prev = None
        for i, (x, y, z) in enumerate(points):
            dx, _, dz = (
                np.asarray(points[min(i + 1, len(points) - 1)]) - points[max(0, i - 1)]
            )
            norm = max(1e-9, math.hypot(dx, dz))
            r = width * (0.12 + 0.88 * math.sin(math.pi * i / (len(points) - 1))) / norm
            edge = ((x + r * dz, y, z - r * dx), (x - r * dz, y, z + r * dx))
            if prev:
                self.quad(prev[0], prev[1], edge[1], edge[0], pigment, False)
            prev = edge


def water(x, z):
    return 0.5 + 0.5 * math.sin(
        z * 1.05 + x * 0.75 + 1.6 * math.sin(z * 0.39 - x * 1.2)
    )


def lip(side, z):
    return side * (
        1.97
        + 0.16 * (0.5 + 0.5 * math.sin(1.7 * z + side))
        + 0.07 * math.sin(4.1 * z + side * 0.8) ** 2
    )


def boulder(part, x, z, r, tall, seed, base_y=0):
    start = len(part.faces)
    rng = random.Random(seed)
    palette = color(rng.choice(["658288", "768780", "728b89", "777d7c", "68817d"]))
    rot = rng.random() * 2
    rr = [r * rng.uniform(0.78, 1.13) for _ in range(8)]
    rings = []
    for height, shrink in [(0, 1), (0.4, 1.02), (0.72, 0.76), (1, 0.50)]:
        base = []
        for i, v in enumerate(rr):
            a = rot + i * math.tau / 8
            base.append(
                (
                    x + math.cos(a) * v * shrink + 0.10 * r * height,
                    height * tall * (1 + 0.09 * math.sin(a + 1)),
                    z + math.sin(a) * v * shrink * 0.8,
                )
            )
        if rings:
            lo = rings[-1]
            for i in range(8):
                j = (i + 1) % 8
                part.quad(
                    lo[i],
                    lo[j],
                    base[j],
                    base[i],
                    tint(
                        palette, rng.uniform(0.91, 1.05) * (1 if height > 0.7 else 0.83)
                    ),
                )
        rings.append(base)
    for i in range(8):
        part.tri(
            (x + 0.08 * r, tall * 1.04, z),
            rings[-1][i],
            rings[-1][(i + 1) % 8],
            tint(palette, rng.uniform(1, 1.14)),
        )
    for i in range(3):
        off = (i - 1) * r * 0.16
        part.ribbon(
            [
                (x - r * 0.26, tall * 1.04, z + off),
                (x + 0.07 * r, tall * 1.06, z + 0.05 * r + off),
                (x + 0.23 * r, tall * 1.03, z + 0.12 * r + off),
            ],
            0.009,
            color("d0cfa6"),
        )
    if base_y:
        for i in range(start, len(part.faces)):
            part.faces[i][0][:, 1] += base_y


def pine(part, x, y, z, h, rng):
    # Broken tier silhouettes with a visible warm trunk on the sunward edge.
    lathe(part, x, z, [(y, 0.032), (y + h * 0.78, 0.018)], ["796a4f"], 5)
    for k in range(4):
        base = y + h * (0.19 + k * 0.175)
        radius = h * (0.25 - 0.047 * k)
        tip = (x + 0.04 * k, base + h * 0.39, z + 0.015 * k)
        ring = []
        for i in range(14):
            angle = i * math.tau / 14
            r = radius * (1.0 if i % 2 else 0.72) * rng.uniform(0.88, 1.12)
            ring.append(
                (
                    x + math.cos(angle) * r,
                    base + (0 if i % 2 else h * 0.075),
                    z + math.sin(angle) * r,
                )
            )
        for i in range(14):
            part.tri(
                ring[i - 1],
                ring[i],
                tip,
                color(rng.choice(["436b5e", "547963", "416858", "66846b"])),
            )


def reed(part, x, y, z, height, rng):
    for i in range(9):
        angle = i * 2.39 + rng.random() * 0.6
        dx, dz = math.sin(angle), math.cos(angle)
        h = height * rng.uniform(0.38, 1.13)
        lean = h * rng.uniform(0.22, 0.74)
        tip = (x + dx * lean, y + h, z + dz * lean)
        mid = (x + dx * lean * 0.32, y + h * 0.63, z + dz * lean * 0.32)
        width = 0.025 + 0.024 * h
        a = (mid[0] + dz * width, mid[1], mid[2] - dx * width)
        b = (mid[0] - dz * width, mid[1], mid[2] + dx * width)
        col = color(rng.choice(["78935a", "a5ac6d", "536f4f", "bdd08a", "658565"]))
        part.tri((x, y, z), a, mid, col)
        part.tri((x, y, z), mid, b, tint(col, 0.72))
        part.tri(a, tip, mid, col)
        part.tri(mid, tip, b, tint(col, 0.72))


def water_mesh():
    p = Part()
    for j in range(40):
        z = -3.6 + j * 0.43
        for i in range(10):
            x = -2.8 + 0.56 * i
            corners = [
                (x, 0, z),
                (x + 0.56, 0, z),
                (x + 0.56, 0, z + 0.43),
                (x, 0, z + 0.43),
            ]
            for indices in [(0, 1, 2), (0, 2, 3)]:
                tri = [corners[i] for i in indices]
                shades = []
                for xx, _, zz in tri:
                    t = 0.28 + 0.38 * water(xx, zz) + 0.22 * abs(xx) / 2.8
                    shades.append(color("19466a") * (1 - t) + color("4995a1") * t)
                p.faces.append((np.array(tri), np.array(shades)))
    rng = random.Random(286)
    for _ in range(620):
        x, z = rng.uniform(-2.2, 2.2), rng.uniform(-3.4, 13.2)
        l = rng.uniform(0.038, 0.37)
        pts = [
            (x + 0.035 * math.sin(i * 0.5 + z), 0.007, z + i * l / 4) for i in range(5)
        ]
        p.ribbon(
            pts,
            rng.uniform(0.0023, 0.0095),
            color(rng.choice(["58919b", "719e9c", "3c7383", "447c8a"])),
        )
    return p


def shore(parts, side):
    rng = random.Random(141 + side)
    for j in range(8):
        start = -3.6 + j * 2.15
        bank = Part()
        flora = Part()
        for k in range(6):
            z = start + k * 2.15 / 6
            zz = z + 2.15 / 6

            def section(z):
                e = lip(side, z)
                return [
                    (e, 0.015, z),
                    (e + side * 0.11, 0.115, z),
                    (e + side * 0.27, 0.21 + 0.06 * math.sin(z * 2), z),
                    (e + side * 0.40, 0.19 + 0.04 * math.sin(z * 2), z),
                    (e + side * 0.52, 0.31 + 0.06 * math.sin(z * 2), z),
                    (e + side * 0.90, 0.44 + 0.1 * math.sin(z * 0.8), z),
                    (side * 5.45, 0.52, z),
                ]

            a, b = section(z), section(zz)
            for i, col in enumerate(
                ("c4bea0", "667b7c", "a5a58b", "677977", "8e977e", "84977b")
            ):
                bank.quad(
                    a[i],
                    a[i + 1],
                    b[i + 1],
                    b[i],
                    tint(color(col), rng.uniform(0.96, 1.04)),
                )
            for n in range(3):
                x = lip(side, z) + side * rng.uniform(0.43, 1.4)
                boulder(
                    bank,
                    x,
                    z,
                    rng.uniform(0.08, 0.24),
                    rng.uniform(0.14, 0.28),
                    j * 90 + k * 5 + n,
                    0.30,
                )
            bank.ribbon(
                [
                    (lip(side, z + t * 0.06) - side * 0.037, 0.012, z + t * 0.06)
                    for t in range(6)
                ],
                0.016,
                color("d7dac0"),
            )
            if k % 2 == 0:
                x = lip(side, z) + side * rng.uniform(0.65, 1.4)
                for _ in range(3):
                    reed(
                        flora,
                        x + rng.uniform(-0.13, 0.13),
                        0.40,
                        z + rng.uniform(-0.16, 0.16),
                        rng.uniform(0.36, 0.86),
                        rng,
                    )
        clump_z = start + rng.uniform(0.25, 1.7)
        boulder(
            bank, lip(side, clump_z) + side * 0.32, clump_z, 0.41, 0.42, 599 + j, 0.10
        )
        if j % 3 != 1:
            for n in range(3):
                zz = clump_z + 0.27 * n
                pine(
                    flora,
                    lip(side, zz) + side * (1.1 + 0.2 * n),
                    0.42,
                    zz,
                    rng.uniform(0.74, 1.35),
                    rng,
                )
        parts[f"bank-{'port' if side < 0 else 'starboard'}-{j}"] = bank.faces
        parts[f"reeds-{'port' if side < 0 else 'starboard'}-{j}"] = flora.faces


def lathe(p, x, z, rings, colors, n=12):
    prev = None
    for line, (y, r) in enumerate(rings):
        ring = [
            (x + r * math.cos(a * math.tau / n), y, z + r * math.sin(a * math.tau / n))
            for a in range(n)
        ]
        if prev:
            for i in range(n):
                p.quad(
                    prev[i],
                    prev[(i + 1) % n],
                    ring[(i + 1) % n],
                    ring[i],
                    color(colors[line - 1]),
                )
        prev = ring


def river(s):
    parts = {"water-current": water_mesh().faces}
    for side in (-1, 1):
        shore(parts, side)
    wave = Part()
    # The centre seam is a real speed/charge lane sampled from the course, not a steering forecast.
    for j in range(43):
        z = -3 + j * 0.38
        wave.ribbon(
            [
                (
                    math.sin((s["r"]["z"] + (z + t * 0.07) * 11) * 0.035) * 0.65,
                    0.018,
                    z + t * 0.07,
                )
                for t in range(4)
            ],
            0.012,
            color("b6dadd"),
        )
    parts["current-seam"] = wave.faces
    for i, g in enumerate(s["gates"]):
        z = (g["z"] - s["r"]["z"]) / 11
        if not -3 < z < 13:
            continue
        for side in (-1, 1):
            p = Part()
            x = g["x"] + g["width"] * side
            lathe(
                p,
                x,
                z,
                [
                    (0.01, 0.066),
                    (0.055, 0.078),
                    (0.14, 0.07),
                    (0.16, 0.047),
                    (0.28, 0.044),
                    (0.36, 0.041),
                    (0.48, 0.037),
                    (0.51, 0.008),
                ],
                ["794635", "d86639", "efd8a4", "c85436", "f7e6bd", "db6939", "f0bb76"],
            )
            parts[f"gate-{i}-{'port' if side < 0 else 'starboard'}"] = p.faces
    for i, r in enumerate(s["rocks"]):
        z = (r["z"] - s["r"]["z"]) / 11
        if not -3 < z < 13:
            continue
        p = Part()
        boulder(p, r["x"], z, 0.19, 0.27, 453 + i)
        parts[f"course-rock-{i}"] = p.faces
    return parts


def loft(p, sections, colors):
    """Press-formed closed hull along +Z: keel, chines, gunwales and deck ridge."""
    last = None
    for z, breadth, base, deck in sections:
        ring = [
            (0, base, z),
            (-breadth * 0.74, base + 0.028, z),
            (-breadth, deck - 0.026, z),
            (-breadth * 0.92, deck, z),
            (0, deck + 0.014, z),
            (breadth * 0.92, deck, z),
            (breadth, deck - 0.026, z),
            (breadth * 0.74, base + 0.028, z),
        ]
        if last:
            for i in range(8):
                p.quad(
                    last[i],
                    last[(i + 1) % 8],
                    ring[(i + 1) % 8],
                    ring[i],
                    color(colors[i]),
                )
        else:
            for i in range(1, 7):
                p.tri(ring[0], ring[i], ring[i + 1], color(colors[0]))
        last = ring
    for i in range(1, 7):
        p.tri(last[0], last[i + 1], last[i], color(colors[0]))


def foil():
    p = Part()
    rings = [
        (-0.54, 0.105, 0.06, 0.17),
        (-0.47, 0.177, 0.04, 0.18),
        (-0.30, 0.204, 0.028, 0.195),
        (-0.05, 0.188, 0.016, 0.205),
        (0.21, 0.156, 0.025, 0.225),
        (0.39, 0.102, 0.057, 0.224),
        (0.58, 0.011, 0.115, 0.203),
    ]
    loft(
        p,
        rings,
        [
            "434b50",
            "96503d",
            "e88b4a",
            "f5cb91",
            "f2af72",
            "e67b43",
            "a5523b",
            "49585a",
        ],
    )
    parts = {"dart-hull": p.faces}
    p = Part()
    loft(
        p,
        [
            (-0.22, 0.11, 0.182, 0.205),
            (-0.13, 0.127, 0.195, 0.255),
            (0.09, 0.108, 0.205, 0.29),
            (0.19, 0.053, 0.213, 0.25),
            (0.23, 0.015, 0.218, 0.226),
        ],
        [
            "35393a",
            "444952",
            "cb9160",
            "395d68",
            "60868b",
            "e9b579",
            "45545a",
            "343b42",
        ],
    )
    p.ribbon(
        [(-0.085, 0.254, -0.10), (-0.065, 0.283, 0.04), (-0.033, 0.267, 0.13)],
        0.007,
        color("c3d7c8"),
    )
    parts["cockpit-glass"] = p.faces
    p = Part()
    for side in (-1, 1):
        p.ribbon(
            [
                (side * 0.12, 0.204, -0.42),
                (side * 0.164, 0.218, -0.23),
                (side * 0.127, 0.232, 0.13),
                (side * 0.014, 0.22, 0.52),
            ],
            0.009,
            color("fff0ba"),
        )
        for i in range(5):
            z = -0.43 + i * 0.039
            p.quad(
                (side * 0.036, 0.213, z),
                (side * 0.12, 0.208, z + 0.006),
                (side * 0.115, 0.21, z + 0.019),
                (side * 0.034, 0.214, z + 0.013),
                color("485353"),
            )
        for z in (-0.39, -0.29, 0.29):
            lathe(
                p,
                0.13 * side if z < 0 else 0.094 * side,
                z,
                [(0.208, 0.009), (0.223, 0.008)],
                ["c4c6b6"],
                6,
            )
    parts["deck-inlays-and-louvres"] = p.faces
    for name, z, b in [("front-foil", 0.20, 0.32), ("rear-foil", -0.41, 0.42)]:
        p = Part()
        p.quad(
            (-0.03, 0.078, z),
            (0.03, 0.078, z),
            (0.021, -0.11, z - 0.04),
            (-0.021, -0.11, z - 0.04),
            color("4a5a5a"),
        )
        for side in (-1, 1):
            p.quad(
                (0, -0.077, z + 0.048),
                (side * b, -0.045, z - 0.085),
                (side * b * 0.90, -0.054, z - 0.155),
                (0, -0.090, z - 0.085),
                color("596e73"),
            )
            p.tri(
                (side * b, -0.045, z - 0.085),
                (side * b * 0.9, -0.054, z - 0.155),
                (side * b * 1.025, 0.018, z - 0.115),
                color("d0864b"),
            )
        parts[name] = p.faces
    return parts
