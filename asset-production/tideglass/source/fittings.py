"""Engraved brass castings, glazed mounting plates and sea-glass inspection windows."""

import math
import random
from art import circ, group, path, rect


def gradient(name, colors, xy='x1="0%" y1="0%" x2="90%" y2="100%"'):
    stops = "".join(
        f'<stop offset="{offset}%" stop-color="{color}"/>' for offset, color in colors
    )
    return f'<linearGradient id="{name}" {xy}>{stops}</linearGradient>'


BRASS = gradient(
    "brass",
    [
        (0, "#614a36"),
        (15, "#bf985c"),
        (28, "#ffdea2"),
        (41, "#a97b43"),
        (69, "#59472d"),
        (84, "#bd9861"),
        (100, "#443a2b"),
    ],
)
GLAZE = gradient(
    "glaze",
    [
        (0, "#83928c"),
        (6, "#64776f"),
        (26, "#425c58"),
        (61, "#304a49"),
        (96, "#283e40"),
        (100, "#133137"),
    ],
)
GLASS = gradient(
    "glass",
    [
        (0, "#146e78"),
        (32, "#20bcb9"),
        (59, "#75ffea"),
        (78, "#3fb9b1"),
        (100, "#0e8389"),
    ],
)
IVORY = gradient(
    "ivory",
    [
        (0, "#655d4d"),
        (20, "#b4aa89"),
        (38, "#f1e4ba"),
        (51, "#c9bda0"),
        (80, "#8f917f"),
        (100, "#5b635b"),
    ],
)
DEFS = "<defs>" + BRASS + GLAZE + GLASS + IVORY + "</defs>"


def bolt(x, y, r):
    return group(
        [
            circ(0, 0.7, r + 1.1, "#182a2c"),
            circ(0, 0, r, "url(#brass)", "#60513d", 0.5),
            path(f"M{-r * 0.62} 0 l{r * 1.24} 0", "none", "#473c32", 0.9),
        ],
        f"translate({x} {y}) rotate(-36)",
    )


def plaque():
    items = [
        rect(-47, -45, 94, 93, "#14292c", 10),
        rect(
            -47, -47, 94, 92, "url(#glaze)", 10, 'stroke="#87938a" stroke-width="1.4"'
        ),
        rect(-43, -43, 86, 84, "none", 8, 'stroke="#a6b0a1" opacity=".29"'),
        path("M-42 32V-30Q-42-41-30-41H29", "none", "#c8cfb4", 0.9),
        path("M-35 42H30Q43 42 43 29V-24", "none", "#122e32", 1.8),
    ]
    # Fired glaze checks and salt speckle are drawn once, without an SVG blur/filter.
    for x, y, angle in [(-38, -30, 0), (35, 20, 160), (20, -37, 58), (-26, 38, 190)]:
        items.append(
            group(
                [
                    path(
                        "M0 0l6 3 2 6 8 4m-8-4-4 5m2-11 5-2 4 2",
                        "none",
                        "#bdc3a9",
                        0.65,
                    )
                ],
                f"translate({x} {y}) rotate({angle})",
                'opacity=".32"',
            )
        )
    rng = random.Random(44)
    for _ in range(90):
        x, y = rng.uniform(-40, 40), rng.uniform(-40, 40)
        items.append(
            circ(
                round(x, 1),
                round(y, 1),
                rng.choice([0.34, 0.5, 0.65]),
                rng.choice(["#73857a", "#556e64", "#304e4d"]),
            )
        )
    return "".join(items)


def fitting(mask, wet):
    ports = [(0, -52), (52, 0), (0, 52), (-52, 0)]
    points = [p for d, p in enumerate(ports) if (1 << d) & mask]
    if len(points) == 2:
        (x, y), (xx, yy) = points
        line = f"M{x} {y}Q0 0 {xx} {yy}"
    else:
        line = "".join(f"M0 0L{x} {y}" for x, y in points)
    # Zero-area bounding boxes on straight SVG strokes cannot carry an object-box gradient.
    # Give long glazed tubes a board-space gradient across their diameter.
    glaze_axis = 'x1="-13" y1="-12" x2="13" y2="12" gradientUnits="userSpaceOnUse"'
    if mask == 5:
        glaze_axis = 'x1="-14" y1="0" x2="14" y2="0" gradientUnits="userSpaceOnUse"'
    local_defs = (
        "<defs>"
        + "".join(
            g.replace('x1="0%" y1="0%" x2="90%" y2="100%"', glaze_axis).replace(
                'id="', 'id="tube-'
            )
            for g in [BRASS, IVORY, GLASS]
        )
        + "</defs>"
    )
    pieces = [
        local_defs,
        path(
            line,
            "none",
            "#0f2527",
            32,
            'transform="translate(0 2.4)" stroke-linejoin="round"',
        ),
        path(line, "none", "url(#tube-brass)", 29, 'stroke-linejoin="round"'),
        path(line, "none", "#473f31", 23),
        path(line, "none", "url(#tube-ivory)", 20),
        path(line, "none", "#5d665a", 13),
        path(line, "none", "url(#tube-glass)" if wet else "#34494a", 10.8),
    ]
    if wet:
        pieces.extend(
            [
                path(line, "none", "#e2ffed", 2.4, 'transform="translate(-1.9 -.9)"'),
                path(line, "none", "#2f9694", 1.3, 'stroke-dasharray="6 5"'),
            ]
        )
    else:
        pieces.append(path(line, "none", "#9dada1", 1.7, 'stroke-dasharray="4.3 6"'))
    # Split ceramic ferrules leave the sight glass readable through a joined edge.
    for d in range(4):
        if mask & (1 << d):
            pair = []
            for side in (-1, 1):
                pair.append(
                    group(
                        [
                            path(
                                "M5.5-48H17L19-44V-37L16-34H6Z",
                                "url(#brass)",
                                "#524833",
                                1,
                            ),
                            path("M7-46H16M8-43H17M8-37H16", "none", "#f5d399", 0.85),
                            rect(7, -41, 10, 2.1, "#68796b"),
                            circ(13, -38.5, 0.9, "#553f2f"),
                        ],
                        f"scale({side} 1)",
                    )
                )
            pieces.append(group(pair, f"rotate({d * 90})"))
    return "".join(pieces)


def valve():
    # A scalloped handwheel surrounding an enamel one-way indicator (north).
    items = [
        circ(0, 1.8, 20.5, "#182e30"),
        circ(0, 0, 18, "url(#brass)", "#45382c", 1.7),
        circ(0, 0, 14.4, "#203d40", "#e6b778", 1.3),
    ]
    for i in range(6):
        items.append(
            group(
                [
                    path("M-2-8L-3.5-15Q0-17 3.5-15L2-8Z", "url(#brass)"),
                    circ(0, -17.4, 2.2, "#d4ab69", "#604734", 0.7),
                ],
                f"rotate({60 * i})",
            )
        )
    items.extend(
        [
            circ(0, 0, 10.8, "#264e52", "#e8c68a", 1.4),
            path("M0-9 7 3H2.7V8H-2.7V3H-7Z", "#f9ecc9"),
        ]
    )
    return "".join(items)


def badge(kind):
    if kind == "valve":
        return valve()
    if kind in ("pump", "harbour"):
        pump = kind == "pump"
        items = [
            circ(0, 1.2, 22, "#1b2b2c"),
            circ(0, 0, 21, "url(#brass)", "#654c35", 1.2),
            circ(0, 0, 17.4, "#0e5056" if pump else "#353f43", "#eddaa2", 0.9),
        ]
        for a in range(0, 360, 60):
            items.append(group([circ(0, -19.2, 1.35, "#655139")], f"rotate({a})"))
        if pump:
            for a in range(0, 360, 72):
                items.append(
                    group(
                        [
                            path(
                                "M2-3Q0-13 9-13Q15-9 13-6Q7-9 5-2Z",
                                "#82dbcc",
                                "#123b40",
                                0.7,
                            )
                        ],
                        f"rotate({a})",
                    )
                )
            items.append(bolt(0, 0, 3.8))
        else:
            items.extend(
                [
                    path("M-8 12H8L5 10 3-4H-3L-5 10Z", "#f5dca0"),
                    rect(-3.3, -9, 6.6, 4.6, "#d1825e"),
                    path("M-6-10 0-15 6-10ZM-6-3H6V-4H-6Z", "#ddc490"),
                    path("M-4 5 4 1M-5 10 5 6", "none", "#93664c", 2),
                ]
            )
        return "".join(items)
    return path("M0-10 10 0 0 10-10 0Z", "#eee5bb", "#293e3d", 2) + path(
        "M0-5 5 0 0 5-5 0Z", "#2d706c"
    )


def plate_surface():
    items = [
        rect(0, 0, 384, 384, "#202e39"),
        rect(3, 3, 378, 378, "#3c4b50", 6),
        rect(5, 5, 374, 374, "#192f3a", 5),
    ]
    # Bathymetric contour lines etched into a blue-black lacquer plate.
    for j in range(45):
        pts = []
        for x in range(-4, 391, 5):
            y = (
                j * 10
                - 26
                + 10 * math.sin(x / 47 + j * 0.21)
                + 6 * math.cos(x / 27 - j * 0.19)
            )
            pts.append(f"{x},{y:.2f}")
        items.append(
            f'<polyline points="{" ".join(pts)}" fill="none" stroke="#698880" opacity=".29" stroke-width=".65"/>'
        )
    for i in range(12, 373, 6):
        l = 4 if (i - 12) % 30 == 0 else 1.8
        items.append(
            path(
                f"M{i} 6.5v{l}M{i} 377v-{l}M6.5 {i}h{l}M377 {i}h-{l}",
                "none",
                "#bea67a",
                0.9,
            )
        )
    for x in [9, 375]:
        for y in [9, 375]:
            items.append(bolt(x, y, 3))
    return DEFS + "".join(items)
