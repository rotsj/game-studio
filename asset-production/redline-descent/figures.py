"""Vector masters in a 128-unit studio. Light always enters from upper left."""

from pathlib import Path
import math, random, sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from art import path, rect, circ, svg

IRON = "#182427"
EDGE = "#0b1316"
RUST = "#884735"
IVORY = "#efdeb5"
LAMP = "#adfff1"
GOLD = "#ffc463"
RED = "#d85e39"
STEEL = "#718688"


def stroke(d, pigment, width=2):
    return path(d, "none", pigment, width, 'stroke-linecap="round" stroke-linejoin="round"')


def plate(d, fill, width=2):
    return path(d, fill, EDGE, width, 'stroke-linejoin="round"')


def gradient(name, colors):
    return (
        f'<linearGradient id="{name}" x1="0" x2=".8" y1="0" y2="1" gradientUnits="objectBoundingBox">'
        + "".join(
            f'<stop offset="{i/(len(colors)-1):.2f}" stop-color="{color}"/>'
            for i, color in enumerate(colors)
        )
        + "</linearGradient>"
    )


def defs(base):
    return (
        "<defs>"
        + gradient("coat", [IVORY, base, base, "#845640", "#392d29"])
        + gradient("metal", ["#d8d2b5", "#8eaaa4", "#576667", "#27373a", "#5a605b"])
        + gradient("dark", ["#52706c", "#233e42", "#162a30", EDGE])
        + gradient("glass", ["#e8fff1", "#81dfce", "#376c71", "#14272e"])
        + "</defs>"
    )


C = "url(#coat)"
M = "url(#metal)"
D = "url(#dark)"
V = "url(#glass)"


def bolt(x, y, r=1.6):
    return circ(x, y, r, IRON) + stroke(f"M{x-r*.45} {y-r*.4}l{r*.8} {r*.3}", IVORY, 0.65)


def joint(x, y, r):
    return (
        circ(x, y, r, EDGE)
        + circ(x - 0.4, y - 0.6, r * 0.78, "#6a7771")
        + circ(x, y, r * 0.54, IRON)
        + bolt(x, y, r * 0.31)
    )


def rig(suit, frame=0):
    base = ["#d7ad6e", "#b3d5bf", "#cf885c"][suit]
    out = defs(base)
    # Back-mounted coolant bottle, ceramic seals and left comm aerial
    out += stroke("M38 43L35 13", EDGE, 3) + stroke("M35 14L34 7", GOLD, 1.3)
    out += plate("M29 37l7-7 11 2 4 41-8 9-16-5z", M) + plate("M28 43l18-2 2 22-20 1z", D)
    for y in range(44, 63, 4):
        out += stroke(f"M29 {y}l14-1", "#899b98", 1.8)
    # Far boot, piston, feet, recoil cylinder
    out += plate("M41 78l13-3 5 10-6 13-6 1-3 10-11-2 2-17z", D)
    out += plate("M37 87l15-3-3 15-12 3-4-5z", M) + plate("M34 99l13 0 2 9-5 5-19-2 2-6z", C)
    out += plate("M66 79l15-5 7 11-2 14-7 10-13-3 3-15z", D)
    out += stroke("M73 87l-1 13", IVORY, 3) + plate("M76 84l11-3 4 7-5 13-12 0-3-6z", C)
    out += plate("M73 98l15-2 2 10-5 8-20 1-3-5 6-7z", M) + stroke("M66 110h17", IVORY, 2)
    # Torso, shoulder cables, chest inspection hatch, jacket overlap
    out += plate("M40 43l13-9 24-1 13 9 2 24-9 17-28 4-17-10-4-17z", D)
    out += plate("M42 43l16-7 21 1 10 9-4 18-13 12-22-3-11-10z", C)
    out += plate("M48 53l24-4 5 6-4 11-20 3-6-5z", D, 1.4)
    for i in range(4):
        out += stroke(f"M{51+i*5} 57l2 7", "#73918b", 2)
    out += plate("M40 67l12 6 22 2 10-8-3 11-13 7-22-5z", M, 1.2)
    # Pressurised helmet. The off-centre visor and rim read at tiny play size.
    out += plate("M43 40l-1-12 4-11 13-7 16 1 13 8 3 13-7 13-16 5-16-3z", C, 2.4)
    out += stroke("M46 27l4-9 12-5 10 1", "#fff1d2", 2)
    out += plate("M52 27l28-5 8 4-2 11-13 8-17-1-5-7z", IRON, 1.6)
    out += plate("M55 28l23-3 7 3-2 7-11 7-14-2-4-6z", V, 1.2)
    out += stroke("M59 29l13-2", LAMP, 2) + stroke("M80 29l-8 9", "#6fa9a2", 1)
    out += joint(44, 34, 5.1) + plate("M49 18l4-6 10-4 10 2-1 3-11-1z", M, 1)
    out += rect(53, 15, 6, 3, GOLD, 1) + bolt(82, 20) + bolt(53, 43)
    # Near gauntlet and the long underslung barrel
    out += joint(40, 52, 9) + plate("M31 47l9-4 7 4 0 11-9 7-10-6z", C)
    out += plate("M29 61l11-4 5 5-2 12-8 4-10-6z", M) + joint(34, 71, 4)
    out += joint(87, 48, 9) + plate("M78 42l13-4 10 6 1 10-11 8-11-7z", C)
    out += stroke("M82 44l9-3 7 4", IVORY, 2) + bolt(96, 49) + bolt(84, 52)
    drop = -3 if frame == 1 else 0
    out += f'<g transform="translate(0 {drop})">' + plate(
        "M88 57l12-3 6 8-1 13-4 6-1 18-5 8-8-2-2-24-6-3 0-14z", D
    )
    out += plate("M88 61l10-4 5 6-2 14-9 4-7-6z", C) + plate("M89 78l11-3 1 17-4 4-10-1z", M)
    for y in range(82, 92, 3):
        out += stroke(f"M89 {y}l10-2", IRON, 1.2)
    out += plate("M88 96l12-2-1 11-5 4-7-2z", D) + stroke("M89 104l8-2", RED, 2) + "</g>"
    # Role-specific hardware: spoilers, mineral auger or paired brake tanks.
    if suit == 1:
        out += plate("M26 50L13 28l4-6 18 18z", M) + plate("M88 40l15-17 4 1-5 19z", C)
    if suit == 2:
        out += (
            plate("M22 66l8 3 0 14-8 13-4-16z", M)
            + stroke("M21 75l9-3m-10 8l9-3m-8 8l6-3", EDGE, 2)
            + plate("M78 40l10-9 15 7 3 12-22 4z", C)
        )
    if suit == 0:
        out += stroke("M27 44c-10 5-9 24 2 30", EDGE, 4) + stroke(
            "M27 44c-10 5-9 24 2 30", "#b88e61", 1.6
        )
    out += stroke("M50 46l3-1m20 23l4-3m11-5l3-1m-15 43l2-2", "#f6e8c7", 1.1)
    # Enamel chips follow exposed edges of shoulder, helmet, chest and shin.
    flecks = random.Random(116 + suit)
    for bx, by, length in [
        (50, 19, 10),
        (77, 20, 6),
        (44, 48, 7),
        (82, 46, 9),
        (54, 70, 12),
        (37, 102, 7),
        (77, 88, 7),
        (88, 68, 6),
    ]:
        for j in range(5):
            x = bx + flecks.random() * length
            y = by + flecks.random() * 2.2
            out += stroke(f"M{x:.1f} {y:.1f}l{flecks.uniform(.3,1.6):.1f} -0.5", RUST, 0.55)
    out += stroke("M58 16l2-1m6 0h3m12 6l3 2m4 20l5-2m-11 45l3-1", IVORY, 0.9)
    if frame == 1:
        out += path("M87 104l4 14 2-4 2 13 6-25-6 4z", GOLD) + path("M92 106l3 11 3-13z", IVORY)
    if frame == 2:
        out += stroke("M55 20l5 8-5 5 8 10m-5 15l8 2-4 8", "#ff8664", 2.4)
    return out


def drone(kind, frame=0, biome=0, boss=False):
    colors = ["#cd6e47", "#d58e48", "#a27476", "#aa8d49", "#8b8ba3", "#e2693f"]
    out = defs(colors[biome if boss else kind])
    if boss:
        for i in range(6):
            a = math.radians(30 + i * 60)
            dx = math.cos(a)
            dy = math.sin(a)
            out += (
                f'<g transform="translate(64 62) rotate({i*60+biome*5})">'
                + plate("M-7-26l-12-15 4-13 8 14 10 5 4-12 6 9-4 19z", C)
                + "</g>"
            )
    silhouettes = [
        "M18 46l13 2 10 11 10 3-4 16-14-7-8-12-14-3z",
        "M43 67l-15 4-8 17-7 3 9-25 16-9zM48 72l-9 12-2 11-5 2 1-18 9-12z",
        "M50 54l-14-9-9-17-1 13 7 17-16-9 7 13 19 9z",
        "M37 52l-5-21 7-9 8 28zM42 76l-15 15-7-1 11-20z",
        "M47 58l-13 12-5 17 2 13-8-10 2-20 14-18z",
        "M42 54L24 45l-6-21 12 7 4 9 17 7zM48 69L32 83l-12-4 11-7 9-12z",
    ]
    for mirror in [False, True]:
        out += (
            f'<g transform="{"translate(128 0) scale(-1 1)" if mirror else ""}">'
            + plate(silhouettes[kind], M)
            + joint(40, 62, 5)
            + "</g>"
        )
    body = [
        "M39 54l12-12 23-3 15 10 4 15-14 15-25 3-17-13z",
        "M36 58l15-15 22-1 19 13 2 12-17 10-27 0-15-9z",
        "M43 47l17-18 10 6 17 25-11 21-14 11-16-16-7-12z",
        "M39 45l37-5 12 6 4 26-9 11-41-3-7-9z",
        "M42 50l15-14 17 3 13 16 2 15-17 20-13 1-16-18z",
        "M34 49l14-14 28-4 18 13 5 25-18 20-33-2-16-18z",
    ][kind]
    out += plate(body, C, 2.8) + plate("M40 56l10-8 26-2 13 9-3 13-15 8-24-3-7-7z", D)
    radius = 13 if boss else 10
    out += (
        joint(65, 59, radius + 4)
        + circ(65, 59, radius, "#b5392d", EDGE, 2)
        + circ(64, 58, radius * 0.65, "#ffb04e")
        + circ(62, 56, radius * 0.28, "#fff6bb")
    )
    out += stroke("M43 52l7-6 18-2", IVORY, 2) + bolt(44, 65) + bolt(83, 61)
    if kind == 3:
        out += plate("M60 45l-2-20 10-1 3 19z", M) + stroke("M60 28h7", RED, 3)
    if frame == 1:
        out += path("M52 80l6 13 4-11 6 17 5-19z", GOLD)
    if frame == 2:
        out += stroke("M53 39l7 10-4 5 10 8-4 7", IVORY, 3)
    return out
