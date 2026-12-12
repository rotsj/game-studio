"""Original model-space receiver engravings and tool-cut hardware. Run with Python, Pillow, numpy, Inkscape."""

from pathlib import Path
from math import sin, cos, radians, pi
import sys, json, tempfile, subprocess, os
import numpy as np
from PIL import Image

GAME = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(GAME.parents[2] / "asset-production"))
from tools.art import svg, rect, circ, path, group, label

OUT = GAME / "public/cabinet"
OUT.mkdir(exist_ok=True)
CREAM = "#e9e4d7"
INK = "#26312f"
ORANGE = "#f46b2a"
PRINT = "#7b7f71"


def grad(id, colors, radial=False):
    tag = "radialGradient" if radial else "linearGradient"
    attrs = 'cx="35%" cy="24%" r="80%"' if radial else 'x1="0" x2=".28" y1="0" y2="1"'
    return (
        f'<{tag} id="{id}" {attrs}>'
        + "".join(f'<stop offset="{n}%" stop-color="{color}"/>' for n, color in colors)
        + f"</{tag}>"
    )


DEFS = (
    "<defs>"
    + "".join(
        [
            grad(
                "abs",
                [(0, "#f1eee1"), (37, "#e6e2d8"), (82, "#d7d2c0"), (100, "#b0a994")],
            ),
            grad(
                "metal",
                [
                    (0, "#fff9e7"),
                    (12, "#b6b7aa"),
                    (29, "#ededdb"),
                    (57, "#a9aca1"),
                    (76, "#e5e3d4"),
                    (100, "#90968b"),
                ],
            ),
            grad(
                "black",
                [
                    (0, "#5d655b"),
                    (12, "#28332e"),
                    (59, "#343c34"),
                    (84, "#1c2520"),
                    (100, "#101613"),
                ],
            ),
            grad("rubber", [(0, "#43483f"), (58, "#242b24"), (100, "#111a16")], True),
            grad("screen", [(0, "#202e27"), (55, "#304036"), (100, "#17271e")]),
            grad(
                "knob",
                [(0, "#fffbea"), (38, "#dbd9cc"), (58, "#afb2a4"), (100, "#82897d")],
                True,
            ),
            grad(
                "ball",
                [
                    (0, "#ffffff"),
                    (14, "#f4f6e8"),
                    (35, "#c9d1c5"),
                    (49, "#78867b"),
                    (59, "#36443d"),
                    (72, "#b3b8a4"),
                    (100, "#333c32"),
                ],
                True,
            ),
            grad("amber", [(0, "#ffb25d"), (48, ORANGE), (100, "#b94616")]),
            grad("green", [(0, "#8dc19b"), (100, "#44785c")]),
        ]
    )
    + "</defs>"
)


def paint(id):
    return "url(#" + id + ")"


def text(x, y, value, size=6, color=INK, bold="bold", anchor="start", space=0):
    return label(x, y, value, size, color, "Liberation Sans", bold, anchor, space)


def mono(x, y, value, size=5, color=INK, anchor="start"):
    return label(x, y, value, size, color, "Liberation Mono", "bold", anchor, 0.2)


def line(x, y, x2, y2, color, width=1):
    return path(f"M{x:.2f} {y:.2f}L{x2:.2f} {y2:.2f}", "none", color, width)


def screw(x, y, r=3):
    return "".join(
        [
            circ(x + 0.45, y + 1, r + 0.6, "#62685d"),
            circ(x, y, r, paint("metal"), "#575e54", 0.65),
            line(
                x - r * 0.54,
                y + r * 0.25,
                x + r * 0.54,
                y - r * 0.25,
                "#4e544b",
                r * 0.37,
            ),
        ]
    )


def annulus(x, y, r, n, tick, col, start=-220, end=45):
    a = []
    for i in range(n):
        rad = radians(start + (end - start) * i / (n - 1))
        length = tick * (1 if i % 5 == 0 else 0.45)
        a.append(
            line(
                x + r * cos(rad),
                y + r * sin(rad),
                x + (r - length) * cos(rad),
                y + (r - length) * sin(rad),
                col,
                1.3 if i % 5 == 0 else 0.7,
            )
        )
    return "".join(a)


def speaker(x, y, r):
    a = [
        circ(x + 1, y + 2, r + 2, "#9b9d8c"),
        circ(x, y, r + 2, paint("metal")),
        circ(x, y, r, paint("rubber")),
        circ(x, y, r - 3, "none", "#1b241e", 1),
    ]
    # Thin horizontal grille blades reveal the recessed driver and shadow underneath.
    for j in range(-int(r) + 5, int(r) - 3, 4):
        w = max(0, (r - 4) ** 2 - j * j) ** 0.5
        a += [
            rect(x - w, y + j, 2 * w, 2.4, "#0e1915", 1.2),
            rect(x - w + 1, y + j + 2, 2 * w - 2, 0.65, "#667063", 0.4),
        ]
    return "".join(a)


def knob(x, y, r):
    a = [circ(x + 1, y + 3, r + 2, "#858878"), circ(x, y, r, paint("black"))]
    for i in range(84):
        t = 2 * pi * i / 84
        a.append(
            line(
                x + (r - 4) * cos(t),
                y + (r - 4) * sin(t),
                x + (r - 1) * cos(t),
                y + (r - 1) * sin(t),
                "#868d7d",
                1,
            )
        )
    a += [circ(x, y, r - 5, paint("knob"), "#626b60", 0.7)]
    for i in range(3, int(r) - 6, 2):
        a.append(circ(x, y, i, "none", "#a9ae9e", 0.32))
    a += [line(x - r * 0.59, y - r * 0.55, x - r * 0.28, y - r * 0.26, INK, 2.5)]
    return "".join(a)


def export(name, w, h, body, px, grain=0, mode="RGB"):
    rng = np.random.default_rng(2160 + w + h)
    with tempfile.TemporaryDirectory() as raw:
        f = Path(raw) / "part.svg"
        png = f.with_suffix(".png")
        f.write_text(svg(w, h, DEFS + "".join(body)))
        env = {**os.environ, "XDG_CACHE_HOME": raw, "INKSCAPE_PROFILE_DIR": raw}
        subprocess.run(
            ["inkscape", str(f), "--export-filename=" + str(png), "-w", str(px)],
            check=True,
            env=env,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        img = Image.open(png).convert(mode)
        if grain:
            arr = np.array(img, dtype=float)
            H, W = arr.shape[:2]
            noise = rng.normal(0, grain, (H, W, 1)) + rng.normal(
                0, grain * 0.45, (H, 1, 1)
            )
            arr[:, :, :3] = np.clip(arr[:, :, :3] + noise, 0, 255)
            img = Image.fromarray(arr.astype("uint8"))
        img.save(OUT / name, "WEBP", quality=87 if mode == "RGB" else 95, method=6)


def hero():
    a = [
        rect(0, 0, 480, 206, "#192720"),
        rect(4, 4, 472, 198, paint("black"), 11),
        rect(11, 10, 458, 184, "#101a16", 7),
        rect(14, 12, 452, 177, paint("metal"), 5),
        rect(20, 18, 440, 165, paint("abs"), 3),
    ]
    a += [
        speaker(101, 96, 66),
        annulus(101, 96, 72, 81, 3, PRINT, -225, 45),
        text(101, 173, "WIDE RANGE", 6, INK, anchor="middle", space=1.6),
    ]
    a += [
        rect(185, 30, 248, 69, "#a3a494", 4),
        rect(186, 31, 246, 64, paint("black"), 3),
        rect(191, 35, 236, 55, paint("screen"), 1),
    ]
    for i in range(77):
        x = 199 + 2.86 * i
        a.append(line(x, 69, x, 69 - (9 if i % 5 == 0 else 4), "#d0d5ae", 0.75))
    for i in range(6):
        a.append(mono(200 + i * 42.5, 53, str(88 + 4 * i), 7, "#e7e6bd"))
    a += [
        mono(199, 83, "FM    /    MEGAHERTZ", 5, "#c1c6a9"),
        rect(289, 36, 2, 52, ORANGE),
        rect(287, 35, 6, 3, ORANGE),
    ]
    a += [
        text(187, 121, "RR–21", 16, INK, space=-0.7),
        mono(187, 131, "ANALOGUE RECEIVER", 5.7),
    ]
    for i in range(3):
        a += [
            rect(186 + 21 * i, 143, 17, 13, "#6a6d60", 2),
            rect(
                186 + 21 * i,
                142,
                17,
                10,
                paint("black") if i != 1 else paint("amber"),
                2,
            ),
        ]
    a += [
        mono(186, 167, "BAND SELECT", 5),
        knob(299, 138, 20),
        mono(299, 169, "GAIN", 5, anchor="middle"),
        knob(389, 138, 27),
        annulus(389, 138, 32, 29, 3, INK),
        mono(389, 177, "TUNING", 5, anchor="middle"),
    ]
    for x in [24, 455]:
        for y in [22, 178]:
            a.append(screw(x, y, 2))
    export("receiver.webp", 480, 206, a, 1024, 2)


def bed(layout):
    a = [
        rect(0, 0, 360, 570, paint("abs")),
        rect(20, 16, 320, 544, "none", 1, 'stroke="#a6a693" stroke-width="2"'),
    ]
    a += [
        rect(29, 25, 302, 47, paint("metal"), 3),
        rect(32, 28, 296, 40, paint("screen"), 2),
    ]
    for i in range(69):
        x = 43 + i * 4
        a.append(line(x, 63, x, 63 - (7 if i % 4 == 0 else 3.4), "#9baf97", 0.65))
    for x in [34, 326]:
        a += [screw(x, 24, 1.7), screw(x, 71, 1.7)]
    # Etched signal buses reach the loudspeaker's solder lands around its rim.
    cx = [180, 176, 178, 101][layout]
    cy = [257, 263, 259, 268][layout]
    pos = [(70, 130), (170, 110), (270, 130), (95, 245), (265, 245), (180, 300)]
    for i, (x, y) in enumerate(pos):
        sign = 1 if x < cx else -1
        to = cx + (i - 2.5) * 12
        if abs(x - cx) < 65 and abs(y - cy) < 77:
            continue
        lane = cy + 64 + (i % 3) * 4
        for n in range(2):
            a.append(
                path(
                    f"M{x + n * 4} {y + 19}v{13 + i}l{14 * sign} 14V{lane - 14 + n * 3}l{14 * sign} 14H{to + n * 3}v-11",
                    "none",
                    "#9ca28e",
                    0.9,
                )
            )
            a.append(circ(to + n * 3, lane - 11 + n * 3, 1.8, "#919d86"))
    # A punched driver inset sits behind the carrier plane and graduations.
    a += [
        circ(cx + 1, cy + 2, 49, "#acb19d"),
        circ(cx, cy, 49, paint("metal"), "#7d8776", 0.8),
        circ(cx, cy, 44, paint("abs"), "#9ca28d", 1.2),
    ]
    for j in range(-32, 33, 3):
        length = max(0, 34**2 - j * j) ** 0.5
        a += [
            rect(cx - length, cy + j, length * 2, 1.7, "#6c7869", 1),
            rect(cx - length, cy + j + 1.6, length * 2, 0.8, "#f4eedc", 1),
        ]
    a += [annulus(cx, cy, 55, 61, 4, "#788672", -210, 35)]
    for dx in [-35, 35]:
        for dy in [-23, 23]:
            a.append(screw(cx + dx, cy + dy, 1.7))
    # Registration marks differentiate the four replaceable circuit boards.
    a += [
        mono(34, 353, "RR–21", 7, "#5b6859"),
        mono(34, 363, "BOARD " + chr(65 + layout), 5.5, "#677261"),
        rect(289, 355, 36, 2.4, "#b46e45", 0.5),
        rect(297, 360, 28, 2.4, "#70816b", 0.5),
        rect(305, 365, 20, 2.4, "#87917b", 0.5),
    ]
    for x in [27, 333]:
        for y in [83, 386, 544]:
            a.append(screw(x, y, 2.3))
    # Graduations and two broad, silk-screened direction marks sit inside the impulse area.
    for i in range(43):
        for x, d in [(23, 1), (337, -1)]:
            y = 92 + i * 7.1
            a.append(line(x, y, x + (4 if i % 5 == 0 else 2) * d, y, "#8d9487", 0.65))
    a += [
        line(22, 405, 338, 405, "#707a6c", 0.8),
        mono(34, 398, "FLIP BELOW", 8.2),
        mono(324, 398, "405", 6, anchor="end"),
    ]
    for x, d in [(44, 1), (316, -1)]:
        for i in range(5):
            xp = x + 11 * i * d
            a.append(path(f"M{xp} 443l{10 * d} -12h{5 * d}l{-10 * d} 12Z", "#b5b7a4"))
    # A raised return insert leads the eye toward the physical launch band.
    a += [
        rect(131, 425, 98, 17, "#a5ab97", 3),
        rect(131, 424, 98, 16, "#d7dbc8", 3),
        mono(180, 432, "IMPULSE FIELD", 7.9, "#4e614f", "middle"),
    ]
    for i in range(4):
        a.append(
            path(
                f"M{30 + i * 3} 81h{37 - i * 3}l4 -4h{20 - i * 2}",
                "none",
                "#939c8a",
                0.6,
            )
        )
    a += [
        mono(32, 540, "LOW / L", 5),
        mono(327, 540, "LOW / R", 5, anchor="end"),
        rect(144, 549, 72, 16, paint("black"), 2),
        mono(180, 560, "▼  DRAIN  ▼", 6, "#e6dfc7", "middle"),
    ]
    export(f"bed-{layout}.webp", 360, 570, a, 720, 1.7)


def hardware():
    a = []
    frames = {}

    def add(name, col, row, parts, pivot=(32, 32), width=64):
        frames[name] = {"frame": [col * 64, row * 64, width, 64], "pivot": list(pivot)}
        a.append(group(parts, f"translate({col * 64} {row * 64})"))

    for i in range(6):
        for row, state in enumerate(["idle", "next", "logged"]):
            p = [
                circ(33, 34, 26, "#878b7d"),
                circ(32, 32, 26, paint("metal"), "#5b635b", 1.8),
                circ(32, 32, 22, paint("black")),
                circ(
                    32, 31, 17, paint(["knob", "amber", "green"][row]), "#232e27", 0.8
                ),
                path("M17 29Q20 11 35 15", "none", "#f8f6df", 1),
                text(32, 39, str(i + 1), 23, "#212b22", anchor="middle"),
            ]
            if row == 1:
                p += [path("M28 3h8l-4 5Z", ORANGE), path("M28 61h8l-4 -5Z", ORANGE)]
            if row == 2:
                p += [path("M42 47l4 4 9-11", "none", "#f2f1d8", 3)]
            add(f"lamp-{i}-{state}", i, row, p)
    for i in range(2):
        p = [circ(32, 32, 31, paint("ball"), "#25362d", 1.5)]
        if i:
            p += [path("M11 45L45 11M17 51L51 17", "none", "#283b32", 5)]
        else:
            p += [
                path("M19 41L41 19", "none", "#324437", 7),
                path("M20 42L42 20", "none", "#a0aa98", 1.2),
            ]
        p.append(path("M10 26Q13 11 27 9", "none", "#ffffff", 3))
        add(f"carrier-{i}", i, 3, p)
    for i, name in enumerate(["key", "key-open", "storm", "amber", "teal"]):
        c = ["#d0ab5b", "#73997c", "#859caf", "#e9a43c", "#7ead9a"][i]
        p = [
            circ(33, 34, 25, "#8e9282"),
            circ(32, 32, 25, paint("metal"), "#626c5d", 1),
            circ(32, 32, 20, paint("black")),
            circ(32, 32, 16, c),
        ]
        symbol = [
            "M23 27a5 5 0 1 0 10 0a5 5 0 1 0 -10 0M31 31l11 11m-7-7 4-4",
            "M21 31l8 8 15-17",
            "M35 17L23 34h10l-4 14 14-20H32Z",
            "M24 42V31l12-12m-12 12 13 1",
            "M39 42V31L26 19m13 12-13 1",
        ][i]
        p += [path(symbol, "none", INK, 2.7)]
        add(name, i + 2, 3, p)
    for i in range(2):
        p = [
            path("M16 20Q5 20 4 32q0 12 13 13l101-7q8-1 7-8q-1-6-8-7Z", "#222c25"),
            path(
                "M15 19Q4 19 4 31q0 11 13 11l101-7q7-1 6-7q-1-6-8-6Z",
                paint("metal"),
                "#465147",
                1.5,
            ),
            path("M30 25l83 1-3 5-80 5Z", paint("black")),
            path("M36 28l55-2", "none", "#e3dfc5", 0.8),
            screw(16, 30.5, 6),
        ]
        add(f"paddle-{i}", 2 * i, 4, p, (16, 31), 128)
    for i in range(6):
        p = [
            circ(32, 32, 24, "none", ORANGE, 6 - i * 0.95),
            circ(32, 32, 28 + i * 0.5, "none", "#da8b50", 1),
        ]
        add(f"decay-{i}", i, 5, p)
    # Electronic diagrams – contacts, interlock, tuned filter, delay line, selector, dual supply.
    symbols = [
        "M3 32h12l8-8m3 8h12l8-8m3 8h12",
        "M3 32h12v-8h12v16h10V24h12v8h12",
        "M3 34h14q3-24 7 0q3-24 7 0q3-24 7 0h8m0-14v24m5-24v24m0-10h10",
        "M3 32h12l4-9 5 18 5-18 5 18 4-9h23",
        "M3 32h14l16-10h26M33 42h26",
        "M3 32h12v-9h33v9h13M15 32v10h33V32",
    ]
    for i, sym in enumerate(symbols):
        add(
            f"diagram-{i}",
            i,
            6,
            [
                path(sym, "none", "#a6c1a8", 2),
                circ(3, 32, 2, "#ced4b4"),
                circ(61, 32, 2, "#ced4b4"),
            ],
        )
    export("hardware.webp", 512, 448, a, 512, 0, "RGBA")
    (GAME / "src/hardware.json").write_text(json.dumps(frames, indent=2) + "\n")


def symbols():
    circuits = [
        "M2 14h3q2-12 4 0q2-12 4 0q2-12 4 0h5",
        "M2 14h5l4-7v14l5-7h6",
        "M2 12h5l3-6 4 12 3-6h5",
        "M2 12h6m2-8v16m4-16v16m2-8h6",
    ]
    out = ['<svg xmlns="http://www.w3.org/2000/svg"><defs>']
    for i, d in enumerate(circuits):
        out.append(
            f'<symbol id="c{i}" viewBox="0 0 24 24">'
            + path(d, "none", "currentColor", 1.6)
            + "</symbol>"
        )
    (OUT / "circuits.svg").write_text("".join(out) + "</defs></svg>")


def app_icon():
    public = GAME / "public"
    body = [
        rect(0, 0, 192, 192, paint("black"), 28),
        rect(11, 11, 170, 170, paint("abs"), 20),
        rect(32, 35, 128, 26, paint("screen"), 3),
    ]
    for i in range(25):
        body.append(
            line(
                37 + i * 4.9,
                56,
                37 + i * 4.9,
                56 - (9 if i % 4 == 0 else 4),
                "#d0d5ae",
                1.2,
            )
        )
    body += [
        rect(83, 38, 3, 21, ORANGE),
        knob(100, 114, 37),
        annulus(100, 114, 44, 43, 5, INK),
    ]
    for x in [24, 168]:
        for y in [24, 168]:
            body.append(screw(x, y, 2.4))
    source = public / "icon.svg"
    source.write_text(svg(192, 192, DEFS + "".join(body)))
    with tempfile.TemporaryDirectory() as raw:
        for size, name in [
            (192, "icon-192.png"),
            (512, "icon-512.png"),
            (180, "apple-touch-icon.png"),
        ]:
            subprocess.run(
                [
                    "inkscape",
                    str(source),
                    "--export-filename=" + str(public / name),
                    "-w",
                    str(size),
                ],
                check=True,
                env={**os.environ, "XDG_CACHE_HOME": raw, "INKSCAPE_PROFILE_DIR": raw},
                stderr=subprocess.DEVNULL,
            )


if __name__ == "__main__":
    hero()
    for i in range(4):
        bed(i)
    hardware()
    symbols()
    app_icon()
