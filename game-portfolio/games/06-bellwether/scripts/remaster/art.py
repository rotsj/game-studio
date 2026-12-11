"""Engraved brass instrument and moon-window plates. No external image sources."""

import math
import random
import json
import subprocess
from pathlib import Path

PUBLIC = Path("public")
OUT = PUBLIC / "instrument"
OUT.mkdir(exist_ok=True)
PALETTES = [
    ["241621", "694141", "c28d69", "f9d6ac", "95614b", "50363a", "e2a789"],
    ["282222", "706041", "c39b54", "ffe4a3", "95713f", "534236", "e7c780"],
    ["151f32", "435667", "9baea6", "e1efda", "859c9e", "394556", "d7dfcd"],
]
LABELS = ["low", "mid", "high"]
SYMBOLS = [
    "M-12 3 Q0 -11 12 3 Q0 16 -12 3 Z M-7 3 Q0 -2 7 3 Q0 8 -7 3 Z",
    "M0 -12 L13 1 0 14 -13 1 Z M0 -5 L6 1 0 7 -6 1 Z",
    "M0 -14 L4 -3 13 1 4 5 0 16 -4 5 -13 1 -4 -3 Z",
]


def path(d, stroke, fill="none", w=1, extra=""):
    return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{w}" stroke-linejoin="round" stroke-linecap="round" {extra}/>'


def circle(x, y, r, fill, stroke="none", w=1):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{w}"/>'


def svg(body, box):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box}">{body}</svg>'


def star(x, y, r, color):
    return f'<path transform="translate({x} {y}) scale({r})" fill="{color}" d="M0 -1Q.1 -.13 .72 0Q.1 .12 0 1Q-.1 .12 -.72 0Q-.1 -.13 0 -1"/>'


def gradient(id, colors, stops, vertical=False):
    axis = 'x2="0" y2="1"' if vertical else ""
    return (
        f'<linearGradient id="{id}" {axis}>'
        + "".join(
            f'<stop offset="{k}%" stop-color="#{c}"/>' for k, c in zip(stops, colors)
        )
        + "</linearGradient>"
    )


def bell(i):
    c = PALETTES[i]
    uid = LABELS[i]
    wrap = lambda name: f"url(#{uid}{name})"
    metal = wrap("metal")
    defs = gradient(uid + "metal", c, [0, 14, 30, 44, 55, 78, 100])
    defs += gradient(
        uid + "rim", [c[0], c[3], c[1], c[2], c[3], c[1]], [0, 21, 32, 55, 73, 100]
    )
    profiles = [
        "M-15 -61C-32 -60 -41 -45 -45 -23C-50 9 -67 34 -87 43L-90 49Q0 76 90 49L87 43C66 31 51 9 45 -23Q36 -61 15 -61Z",
        "M-16 -76L-37 -65L-48 -48L-54 15L-73 38L-73 47L-27 65L27 65L73 47L73 38L54 15L48 -48L37 -65L16 -76Z",
        "M-9 -78C-24 -75 -31 -66 -33 -43C-35 -1 -43 26 -57 39Q-66 48 -66 56Q-52 61 -43 56Q-22 72 -15 61Q0 75 13 62Q30 69 44 55Q59 60 65 54Q64 46 56 39C40 20 35 -9 33 -43Q30 -75 9 -78Z",
    ]
    body = profiles[i]
    defs += f'<clipPath id="{uid}clip"><path d="{body}"/></clipPath>'
    top = [-61, -76, -78][i]
    bottom = [50, 49, 54][i]
    lip = [90, 73, 65][i]
    b = path(f"M0 {top+6}V{top-17}q0 -8 6 -8q6 0 6 6q0 8 -12 9", "#292731", "none", 7)
    b += path(
        f"M-3 {top+3}V{top-17}q0 -8 7 -8q6 0 6 6q0 8 -10 8", "#" + c[2], "none", 3
    )
    b += path(f"M-5 {bottom-2}l4 27q1 7 5 -1l2 -26", "#231e29", "#" + c[1], 1.3)
    b += circle(1, bottom + 23, 6, "#" + c[2], "#322a30", 1.8)
    b += path(body, "#2a2530", metal, 2)
    detail = ""
    rng = random.Random(67 + i)
    for k in range(165):
        y = rng.uniform(top, 68)
        x = rng.uniform(-90, 64)
        detail += path(
            f"M{x:.1f} {y:.1f}q8 2 17 2",
            "#" + c[3],
            w=0.45,
            extra=f'opacity="{rng.uniform(.09,.35):.2f}"',
        )
    if i == 0:
        for y in [-47, -44, -40, -30, 20, 24, 28, 34, 41, 46, 49, 56]:
            detail += path(
                f"M-85 {y-10}Q0 {y+19} 85 {y-10}",
                "#" + (c[0] if y % 2 else c[3]),
                w=1.2,
            )
        for k in range(-5, 6):
            detail += path(
                f"M{k*9} -24q-6 15 -16 35q17 -6 18 -30q5 14 12 20", "#" + c[1], w=0.9
            )
    elif i == 1:
        for x in [-35, -23, 23, 35]:
            detail += path(
                f"M{x*.65} -76 L{x*.95} -54 L{x*1.05} 22 L{x*1.5} 63", "#" + c[1], w=2
            )
            detail += path(
                f"M{x*.65+1} -76 L{x*.95+1} -54 L{x*1.05+1} 22 L{x*1.5+1} 63",
                "#" + c[3],
                w=0.8,
            )
        for y in [-47, -43, 26, 32, 39, 47, 51]:
            detail += path(
                f"M-76 {y-10}l49 15h54l49 -15", "#" + (c[3] if y % 2 else c[1]), w=1.4
            )
    else:
        for x in [-5, -4, -3, -2, -1, 1, 2, 3, 4, 5]:
            detail += path(
                f"M{x*2.7} -74Q{x*2.1} -19 {x*12.7} 61Q{x*9.1} 5 {x*5.1} -63",
                "#" + c[1],
                metal,
                0.9,
            )
        for y in [-50, -46, 36, 39, 45]:
            detail += path(f"M-66 {y-8}Q0 {y+13} 66 {y-8}", "#" + c[2], w=1.3)
    b += f'<g clip-path="url(#{uid}clip)">{detail}</g>'
    b += f'<g transform="translate(0 {-4 if i==0 else -8})">{circle(0,0,18,"#"+c[1],"#"+c[3],1)}{circle(0,0,15,"none","#"+c[2],.7)}{path(SYMBOLS[i],"#"+c[3],w=1.5)}</g>'
    if i == 0:
        b += f'<ellipse cx="0" cy="50" rx="90" ry="12" fill="{wrap("rim")}" stroke="#3b2b30" stroke-width="1.7"/><ellipse cx="0" cy="52" rx="82" ry="7" fill="#36282e"/>'
    if i == 1:
        b += path(
            "M-73 44l47 15h52l47 -15v5l-47 17h-52l-47 -17Z", "#463931", wrap("rim"), 1.4
        )
    b += f'<rect x="-15" y="{top-4}" width="30" height="8" rx="3" fill="{wrap("rim")}" stroke="#44373a"/>'
    return defs, b


BELLS = [bell(i) for i in range(3)]
defs = "".join(d for d, _ in BELLS)
jobs = []


def image(name, art, size):
    jobs.append(dict(out=str(name), art=art, size=size))


for i, (d, b) in enumerate(BELLS):
    image(
        OUT / (LABELS[i] + ".webp"),
        svg("<defs>" + d + "</defs>" + b, "-102 -112 204 204"),
        512,
    )


def window(scene):
    w, h = 1000, 620
    rng = random.Random(72)
    s = (
        "<defs>"
        + defs
        + gradient(
            "sky", ["101323", "252638", "67464e", "bea17c"], [0, 47, 80, 100], True
        )
        + gradient(
            "pillar",
            ["191a2b", "3b3544", "8e7568", "2b2536", "151725"],
            [0, 18, 29, 39, 100],
        )
        + gradient("ridge", ["513d4d", "322e40", "1c2033"], [0, 45, 100], True)
        + "</defs>"
    )
    s += '<rect width="1000" height="620" fill="url(#sky)"/>'
    for k in range(235):
        x = rng.randrange(w)
        y = rng.randrange(520)
        s += circle(
            x,
            y,
            rng.choice([0.65, 1, 1.3]),
            rng.choice(["#ac9185", "#bab8b5", "#7f7480"]),
        )
    for x, y, z in [
        (280, 150, 7),
        (453, 83, 5),
        (627, 200, 7),
        (110, 170, 7),
        (860, 213, 7),
        (751, 58, 4),
        (579, 285, 5),
    ]:
        s += star(x, y, z, "#d7c7af")
    for radius in [83, 90, 104, 144]:
        s += circle(630, 188, radius, "none", "#8d7375", 0.8)
    s += circle(630, 188, 77, "#d7c5a5")
    for k in range(150):
        dx = rng.uniform(-72, 72)
        dy = rng.uniform(-72, 72)
        if dx * dx + dy * dy < 72**2:
            s += path(f"M{630+dx:.2f} {188+dy:.2f}q3 1 6 0", "#b9ac96", w=0.8)
    for rank in range(4):
        pts = []
        step = 8
        for x in range(-8, 1010, step):
            y = (
                300
                + rank * 43
                + 52 * math.sin(x / 110 + rank * 1.3)
                + 23 * math.sin(x / 45 + rank)
                + rng.uniform(-5, 5)
            )
            pts.append((x, round(y, 1)))
        shape = "M" + " L".join(f"{x} {y}" for x, y in pts) + " L1010 620H-8Z"
        s += path(
            shape, "#a28886", ["#776478", "#63596b", "#454052", "url(#ridge)"][rank], 1
        )
        for k in range(30):
            n = rng.randrange(len(pts) - 8)
            x, y = pts[n]
            s += path(f"M{x} {y+2}q{rng.randrange(10,45)} 14 56 31", "#8c7883", w=0.7)
    for side in [0, 1]:
        detail = ""
        for k in range(16):
            x = k * 6.2
            detail += path(
                f"M{x} 620V{x*.42+28}Q160 20 {260+x*1.1} -10", "#6e5960", w=0.85
            )
        s += f'<g transform="translate({1000 if side else 0},0) scale({-1 if side else 1},1)">'
        s += path("M0 0H415Q154 17 66 192V620H0Z", "#9b7e6a", "url(#pillar)", 2.4)
        s += path(
            "M15 620V179Q97 22 340 -2M22 620V179Q104 28 340 1M63 620V192Q156 18 415 0",
            "#a88b70",
            w=1.5,
        )
        for j in range(1, 11):
            a = j / 12
            x = 66 + 300 * a * a
            y = 190 * (1 - a) ** 2
            s += path(f"M{x:.2f} {y:.2f}l-9 -9q-8 9 -2 13l5 4", "#a58b73", w=1.2)
        s += detail + "</g>"
    if scene:
        rail = path("M80 74Q500 91 920 74M80 82Q500 99 920 82", "#d2b88a", w=3)
        for i, (x, y, scale) in enumerate(
            [(250, 264, 1.77), (500, 313, 2.1), (754, 252, 1.65)]
        ):
            top = y + [-86, -101, -103][i] * scale
            rail += path(f"M{x-2} 89V{top:.2f}M{x+2} 89V{top:.2f}", "#b79d83", w=2.2)
            rail += (
                f'<g transform="translate({x},{y}) scale({scale})">{BELLS[i][1]}</g>'
            )
        s += rail
    for yy in [604, 611]:
        s += path(f"M10 {yy}H990", "#af9473", w=1)
    return svg(s, "0 0 1000 620")


image(OUT / "observatory.webp", window(True), 1000)
image(OUT / "window.webp", window(False), 800)
icon = svg(
    "<defs>"
    + BELLS[1][0]
    + '</defs><rect x="-125" y="-125" width="250" height="250" rx="22" fill="#141620"/>'
    + circle(0, -2, 96, "none", "#83735e", 1.2)
    + f'<g transform="translate(0,10) scale(.92)">{BELLS[1][1]}</g>',
    "-125 -125 250 250",
)
(PUBLIC / "icon.svg").write_text(icon)
for name, size in [("icon-192", 192), ("icon-512", 512), ("apple-touch-icon", 180)]:
    image(PUBLIC / (name + ".png"), icon, size)
# Two dozen independent ring frames in a single 512 px atlas, eight columns/four rows.
cells = ""
for n in range(24):
    t = n / 23
    x = (n % 8) * 64 + 32
    y = (n // 8) * 128 + 64
    cell = circle(0, 0, 8 + 20 * t, "none", "#f8dbaf", max(0.4, 2 * (1 - t)))
    for k in range(12):
        a = k * 2.4
        r = 3 + 27 * t * (0.72 + (k % 4) / 12)
        cell += star(r * math.cos(a), r * math.sin(a), 1.6 * (1 - t) + 0.3, "#eec6a4")
    cells += f'<g opacity="{(1-t)**.7}" transform="translate({x} {y})">{cell}</g>'
image(OUT / "resonance.webp", svg(cells, "0 0 512 512"), 512)
# SVG view fragments permit individual use of every score sign.
symbols = [
    "pulse",
    "offbeat",
    "chord",
    "hold",
    "call-response",
    "mutation",
    "ready",
    "listen",
    "answer",
    "resonant",
    "in-time",
    "broken",
    "early",
    "late",
    "miss",
    "seal",
    "lock",
    "release",
]
paths = [
    "M3 13h5l2 -6 3 12 2 -6h6",
    "M3 15h5l4 -8v10l4 -5h5",
    "M2 12l5 -5 5 5 -5 5ZM12 12l5 -5 5 5 -5 5Z",
    "M6 17V7a3 3 0 016 0v10a3 3 0 01-6 0ZM15 5h4m-4 14h4",
    "M3 7l5 5 -5 5m10 -10l5 5 -5 5",
    "M2 17l6 -10 6 10 7 -12",
    "M4 13h15m-4 -5l5 5 -5 5",
    "M4 9q8 -9 16 0M6 13q6 -7 12 0M10 17q2 -3 4 0",
    "M4 7h15m-5 -4l5 4 -5 4M20 17H5m5 -4l-5 4 5 4",
    "M12 2l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3Z",
    "M4 12l5 5 11 -12",
    "M2 12l5 -5 4 4m2 2l4 4 5 -5M13 4l-3 6 5 3 -3 7",
    "M16 5l-8 7 8 7",
    "M7 5l8 7 -8 7",
    "M6 6l12 12M6 18L18 6",
    "M12 3l8 9 -8 9 -8 -9ZM9 12l3 3 4 -6",
    "M5 10h14v10H5ZM8 10V7a4 4 0 018 0v3",
    "M4 16h16M12 14V3m-4 4l4 -4 4 4",
]
(OUT / "glyphs.svg").write_text(
    svg(
        "<defs>"
        + "".join(
            f'<symbol id="{name}" viewBox="0 0 24 24">{path(d,"currentColor",w=1.6)}</symbol>'
            for name, d in zip(symbols, paths)
        )
        + "</defs>",
        "0 0 24 24",
    )
)
subprocess.run(
    ["node", "scripts/remaster/raster.cjs"],
    input=json.dumps(jobs),
    text=True,
    check=True,
)
