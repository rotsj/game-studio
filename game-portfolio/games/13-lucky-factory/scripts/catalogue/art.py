"""Engraved catalogue plates. Coordinates are master units, lit from upper left.
Requires Pillow and Inkscape. All artwork is original to Lucky Factory.
"""

from pathlib import Path
from math import sin, cos, pi
import random, subprocess, tempfile
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public/workshop"
OUT.mkdir(exist_ok=True, parents=True)
ink, cream, pale, blue, teal, dark, orange, red, brass, gold, green = (
    "#263d3d",
    "#fff3d4",
    "#c7d9cb",
    "#95c6c2",
    "#528989",
    "#365b5c",
    "#ed814b",
    "#b24c2f",
    "#bf9253",
    "#f5c66f",
    "#77a381",
)


def path(d, c, stroke=ink, w=1.6):
    return f'<path d="{d}" fill="{c}" stroke="{stroke}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/>'


def line(d, c=ink, w=1.6):
    return path(d, "none", c, w)


def ell(x, y, rx, ry, c, stroke=ink, w=1.6):
    return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{c}" stroke="{stroke}" stroke-width="{w}"/>'


def rect(x, y, w, h, c, r=1.2):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{c}" stroke="{ink}" stroke-width="1.6"/>'


def move(x, y, k, shape):
    return f'<g transform="translate({x} {y}) scale({k})">{shape}</g>'


def rotate(x, y, a, s):
    return f'<g transform="rotate({a} {x} {y})">{s}</g>'


def hatch(x, y, n, gap=3, l=5):
    return "".join(line(f"M{x + i * gap} {y}l{l} -{l}", ink, 0.85) for i in range(n))


def gear(x, y, r, body=brass, n=10):
    pts = [
        (x + r * m * cos(2 * pi * (i + j) / n), y + r * m * sin(2 * pi * (i + j) / n))
        for i in range(n)
        for j, m in [(0, 0.79), (0.12, 1), (0.48, 1), (0.6, 0.79)]
    ]
    return (
        path("M" + " ".join(f"{a:.2f},{b:.2f}" for a, b in pts) + "Z", body)
        + ell(x, y, r * 0.54, r * 0.54, cream)
        + ell(x, y, r * 0.27, r * 0.27, teal)
    )


def cube(x, y, w, d, h, top=cream, front=blue, side=teal):
    return (
        path(f"M{x},{y}l{w},{w * 0.23} {d},{-d * 0.57} {-w},{-w * 0.23}Z", top)
        + path(f"M{x},{y}l{w},{w * 0.23}v{h}l{-w},{-w * 0.23}Z", front)
        + path(f"M{x + w},{y + w * 0.23}l{d},{-d * 0.57}v{h}l{-d},{d * 0.57}Z", side)
    )


def coin(x, y, r=14):
    return (
        ell(x, y + 3, r, r * 0.75, brass)
        + ell(x, y, r, r * 0.78, gold)
        + ell(x, y, r * 0.76, r * 0.57, "none", brass)
        + path(f"M{x - 4} {y}l4 -5 4 5 -4 5Z", cream)
    )


def wheel(x, y, r):
    return (
        ell(x + 3, y + 1, r, r, teal)
        + ell(x, y, r, r, blue)
        + ell(x, y, r * 0.76, r * 0.76, ink)
        + "".join(
            rotate(x, y, i * 60, rect(x - 1.6, y - r * 0.8, 3.2, r * 0.8, pale, 0))
            for i in range(6)
        )
        + ell(x, y, r * 0.24, r * 0.24, brass)
    )


def roller(x, y, w):
    return rect(x, y, w, 12, dark, 6) + "".join(
        ell(x + 6 + i * 7, y + 6, 3, 3, brass) for i in range(int((w - 7) / 7) + 1)
    )


def berry(x, y, r=9, c=red):
    return ell(x, y, r, r, c) + line(f"M{x - r * 0.66} {y - 1}q0 -4 4 -5", cream, 1.8)


def leaf(x, y, k=1):
    return move(
        x,
        y,
        k,
        path("M0 0Q-5 -15 15 -16Q17 -4 0 0Z", green) + line("M1 -1l10 -11", dark, 1),
    )


def cherry(x, y):
    return (
        line(f"M{x} {y}q2 -19 13 -25q-3 14 3 19", dark, 2.1)
        + leaf(x + 13, y - 25, 0.58)
        + berry(x, y)
        + berry(x + 16, y - 5, 7, orange)
    )


def bolt(c=gold):
    return path("M37 9L17 37h13l-4 18 23-32H34l9-14Z", c) + line(
        "M33 18l-9 14h10", cream
    )


def crate(x=10, y=27, k=1):
    return move(
        x,
        y,
        k,
        cube(0, 0, 29, 13, 22, gold, brass, orange)
        + line("M2 3l25 23M2 20L26 8M9 -5l28 6v8", ink, 2.6),
    )


def vase(c):
    return (
        path("M20 17h23l-2 7q8 6 6 24q-15 10-30 0q-2-16 5-24Z", c)
        + rect(18, 13, 27, 6, brass)
        + line("M21 31l-1 12", cream, 2.3)
    )


def pipe(x, y, k=1):
    return move(
        x, y, k, path("M0 0h8v13h11v7H5q-5 0-5-5Z", brass) + rect(-2, -2, 12, 4, gold)
    )


def star(x, y, r, c=gold):
    return path(
        "M"
        + " ".join(
            f"{x + cos(i * pi / 5 - pi / 2) * r * (0.46 if i % 2 else 1):.2f},{y + sin(i * pi / 5 - pi / 2) * r * (0.46 if i % 2 else 1):.2f}"
            for i in range(10)
        )
        + "Z",
        c,
    )


def worker(x=0, y=0, k=1, cap=gold):
    return move(
        x,
        y,
        k,
        path("M12 54l2-13 12-6h10l13 6 3 13Z", teal)
        + path("M22 38l4 15h13l3-14-6-2-5 8-5-8Z", blue)
        + ell(32, 26, 10, 12, brass)
        + line("M30 30l6 1M32 24l-1 4", ink, 1)
        + path("M17 25l2-5 3-1q0-12 11-12q10 2 10 12l5 4Z", cap)
        + line("M27 11l-1 7m9-8 2 7", cream, 1.4),
    )


def bird(c, beak=orange):
    return (
        path("M9 29l13 5q9-4 13-14q5-6 10-2q5 4 2 11l-4 10Q32 58 16 43Z", c)
        + path("M46 22l9 3-9 3Z", beak)
        + ell(42, 22, 1.4, 1.4, ink)
        + path("M17 34q12-7 18 0q-4 12-15 8Z", pale)
        + line("M26 47v6l-4 2m12-9v7l5 1")
    )


def ore(x=5, y=5, k=1, c=orange):
    return move(
        x,
        y,
        k,
        path("M10 40l6-20 14-9 17 9 5 17-17 11-15-1Z", c)
        + path("M16 20l15 7-11 20-10-7Z", brass)
        + path("M16 20l14-9 17 9-16 7Z", gold)
        + line("M31 27l4 21M47 20l-5 15 10 2")
        + hatch(25, 41, 3),
    )


def hammer():
    return rotate(
        30,
        31,
        34,
        rect(28, 20, 7, 34, brass)
        + path("M16 12h26l7 6-7 5H17l-3-3Z", teal)
        + line("M18 15h22", pale, 2),
    )


def clover(x=32, y=30, k=1):
    return move(
        x,
        y,
        k,
        line("M0 0q1 14-9 23", dark, 3)
        + "".join(
            rotate(
                0, 0, i * 90, path("M0 1q-15-2-12-10q2-6 7-2q2-6 7-4q8 5-2 16Z", green)
            )
            for i in range(4)
        )
        + ell(0, 0, 2, 2, gold),
    )


def coil(x, y):
    return (
        rect(x, y, 12, 26, brass)
        + "".join(
            line(f"M{x - 2} {y + 4 + i * 4}l16 -2", orange, 2.4) for i in range(6)
        )
        + rect(x - 3, y - 3, 18, 4, teal)
        + rect(x - 3, y + 25, 18, 4, teal)
    )


def sprout(n):
    return (
        line("M30 52q6-15 2-36", dark, 2.5)
        + "".join(
            leaf(32, 37 - i * 7, 0.7 - i * 0.06)
            if i % 2 == 0
            else rotate(32, 37 - i * 7, -85, leaf(32, 37 - i * 7, 0.75))
            for i in range(n)
        )
        + ell(30, 51, 10, 4, brass)
    )


def press():
    return (
        cube(9, 43, 33, 12, 7)
        + path("M13 44V16l8-6 24 6v11H24v19Z", teal)
        + path("M18 18l6-4 17 4v5H20Z", blue)
        + rect(32, 24, 7, 10, cream)
        + rect(27, 34, 17, 5, orange)
        + hatch(11, 42, 3)
    )


def boxbody(c):
    return cube(12, 27, 29, 12, 22, cream, c, dark)


def fruit_tree():
    return (
        path("M27 52l5-25 6 1-3 24Z", brass)
        + ell(30, 24, 16, 12, green)
        + ell(40, 18, 10, 10, green)
        + berry(23, 26, 4, gold)
        + berry(36, 21, 5, gold)
    )


def beast(shell=False):
    return (
        path(
            "M11 40q0-24 23-22q16 0 17 17l7-1v6l-10 3-2 9h-5v-8H25l-3 8h-5l1-11Z",
            green if shell else cream,
        )
        + (
            path("M12 39q0-24 24-19l12 15q-16 9-36 4Z", teal)
            + line("M19 29l9 5 8-11m-8 11 4 6")
            if shell
            else path("M42 27l3-14 3 7 6-5-2 13Z", brass)
        )
        + ell(52, 36, 1.5, 1.5, ink)
    )


def barrel():
    return (
        path("M18 15q12-6 27 1q8 17 0 34q-13 7-26 0q-7-17-1-35Z", brass)
        + ell(31, 16, 13, 4, gold)
        + line("M17 23q15 6 30 1m-30 18q16 6 30 1", teal, 4)
        + line("M26 21q-3 17 0 28m9-28q4 16 1 29")
    )


def assembled(f, v):
    if f == "coin":
        return [
            coin(31, 32, 20),
            coin(22, 28, 14) + coin(39, 37, 14),
            press() + coin(32, 43, 5),
            path("M10 24l20-10 22 10v26H10Z", orange) + coin(31, 34, 11),
            vase(pale) + coin(32, 37, 10),
            path(
                "M11 35q-7-19 18-21l13 4 10-6v15l5 3v10l-8 2-5 10h-6l-1-8H25l-3 8h-6Z",
                orange,
            )
            + line("M24 18l5 10-5 4 9 9")
            + ell(45, 28, 2, 2, ink),
        ][v]
    if f == "fruit":
        return [
            cherry(22, 37),
            leaf(32, 19)
            + "".join(
                berry(x, y, 7)
                for x, y in [(25, 25), (36, 24), (21, 34), (32, 34), (29, 44)]
            ),
            press() + berry(30, 44, 5),
            berry(30, 34, 19, orange) + leaf(30, 17) + line("M33 19q12 18 0 31", red),
            fruit_tree(),
            ell(32, 34, 23, 14, green)
            + line("M12 32q15-13 37 0M14 39q19 11 35-1", teal, 2.5)
            + path("M34 22l-5 12 9 6-5 7", "none"),
        ][v]
    if f == "gear":
        return [
            gear(32, 31, 23),
            gear(24, 28, 16, teal) + gear(43, 40, 12, gold),
            wheel(32, 31, 21),
            wheel(31, 31, 18) + path("M30 29l15-18 4 5-16 17Z", orange),
            gear(31, 31, 19, green) + sprout(2),
            rotate(
                34,
                30,
                30,
                rect(24, 12, 12, 19, blue)
                + rect(21, 9, 18, 6, brass)
                + path("M25 35l8-5 4 3v19H25Z", teal),
            ),
        ][v]
    if f == "power":
        return [
            bolt(),
            coil(13, 19) + coil(37, 19) + line("M19 14v-5h24v5", teal, 2.6),
            boxbody(blue)
            + move(13, 22, 0.59, bolt())
            + rect(19, 18, 7, 5, brass)
            + rect(42, 21, 6, 5, brass),
            vase(blue) + move(17, 21, 0.46, bolt()),
            wheel(26, 35, 16) + coil(40, 18),
            rotate(
                35,
                32,
                32,
                rect(25, 14, 14, 36, cream)
                + rect(23, 12, 18, 8, teal)
                + rect(23, 45, 18, 8, teal)
                + line("M30 21l5 9-7 5 5 10", red, 2.5),
            ),
        ][v]
    if f == "wild":
        return [
            clover(),
            clover(23, 33, 0.8) + clover(41, 24, 0.7),
            ell(32, 31, 19, 20, gold) + clover(32, 30, 0.76),
            path("M42 11Q16 18 29 36q8 10 23 3Q36 60 17 45Q0 24 23 13Z", gold)
            + leaf(38, 28, 0.8),
            sprout(4) + clover(31, 18, 0.58),
            line("M12 18l17 12m-12-18 13 12m-19 1 12 8", brass, 3)
            + star(38, 37, 18, orange),
        ][v]
    if f == "worker":
        return [
            worker(),
            worker(0, 0, 0.8) + worker(17, 9, 0.78, orange),
            worker(0, 0, 1, blue) + move(32, 30, 0.45, hammer()),
            worker(0, 0, 1, dark) + ell(44, 23, 4, 4, gold),
            worker(0, 0, 1, orange) + star(42, 46, 5),
            worker(0, 0, 1, green)
            + rect(11, 40, 16, 11, cream)
            + line("M14 44h10m-9 3h7"),
        ][v]
    if f == "seed":
        return [
            ell(30, 35, 11, 15, brass)
            + leaf(31, 24, 0.8)
            + line("M25 41q5-8 7-12", cream),
            "".join(
                move(x, y, 0.49, sprout(2)) for x, y in [(1, 12), (21, 20), (31, 5)]
            ),
            press() + move(30, 32, 0.4, sprout(3)),
            path("M28 17q2 8-8 14q-15 24 13 21q26-3 8-23l-8-10Z", gold) + leaf(32, 23),
            sprout(5),
            line("M25 52q8-11 11-30", teal, 2.4)
            + "".join(
                rotate(37, 22, i * 30, line("M37 22v-13m-4 1 4 2 3-4", brass))
                for i in range(12)
            )
            + ell(37, 22, 3, 3, gold),
        ][v]
    if f == "ore":
        return [
            ore(),
            ore(-1, 5, 0.82) + ore(20, 18, 0.65),
            path("M13 22h39l-8 26-21 2Z", teal)
            + ell(32, 22, 19, 6, brass)
            + ell(32, 21, 14, 3, orange),
            ore(5, 5, 1, blue) + line("M16 40q7-6 13-1t13 0", cream, 2),
            path("M15 42l8-26 5 8 8-15 9 14 5-4-1 24-17 10Z", teal)
            + line("M28 24l3 25 6-36m8 10-8 23", blue, 2),
            ore(5, 5, 1, pale) + line("M33 17l-6 13 11 5-6 13", ink, 2),
        ][v]
    if f == "animal":
        return [
            bird(orange),
            path("M8 29l22-18 24 17v24H11Z", brass)
            + path("M6 28l24-21 27 20-4 5-23-18-21 18Z", teal)
            + move(14, 22, 0.55, bird(cream)),
            beast(),
            path(
                "M32 28Q4 4 9 28q2 15 19 10q-12 16 4 12q14 6 6-13q18 5 19-16q0-15-25 7Z",
                brass,
            )
            + line("M31 23l2 20m-2-19-6-8m8 9 6-9", dark, 2.5),
            beast(True),
            bird(cream) + line("M46 21q6-11 0-15l-5 2 3 9", dark, 2),
        ][v]
    if f == "tool":
        return [
            hammer(),
            rect(11, 24, 43, 8, teal)
            + move(4, 4, 0.78, hammer())
            + rotate(
                -18, 40, 32, rect(39, 11, 5, 38, brass) + rect(36, 10, 11, 8, blue)
            ),
            press() + move(17, 33, 0.4, ore()),
            rotate(
                36, 32, 30, path("M23 13l9 9 8-8 2 11-7 7v18l-7 3-3-4 3-18-7-7Z", blue)
            ),
            path("M8 20h40l7-4-6 13-11 5-2 8 10 8H16l9-8-2-11-8-3Z", teal)
            + line("M13 22h32", cream, 2),
            path("M13 16h31l6 5-6 9H31l-3 18h-9l2-18h-8Z", orange)
            + line("M46 23h10m-7 4 4-7", ink, 2),
        ][v]
    if f == "crate":
        return [
            crate(),
            crate(6, 34, 0.72) + crate(30, 36, 0.57) + crate(17, 19, 0.65),
            crate() + line("M19 24l29 6v17", gold, 3),
            roller(8, 41, 46)
            + crate(9, 24, 0.6)
            + cube(36, 28, 10, 8, 14, cream, orange),
            barrel(),
            crate()
            + path("M15 28l-8-10 14 5 8-12 5 13 14-8-5 14Z", orange)
            + star(30, 23, 8),
        ][v]
    return [
        star(32, 32, 23),
        line("M12 40l15-23 23 10-14 18Z", teal, 2)
        + "".join(star(x, y, 8) for x, y in [(12, 40), (27, 17), (50, 27), (36, 45)]),
        gear(32, 33, 22, teal) + star(32, 32, 13),
        path("M8 42Q22 17 49 12q-19 14-19 31Z", orange) + star(23, 40, 12),
        ell(32, 32, 19, 19, red)
        + rotate(30, 32, 32, ell(32, 32, 26, 6, "none", brass, 3))
        + star(28, 25, 5, cream),
        star(32, 31, 25, orange)
        + rotate(35, 32, 31, star(32, 31, 16, gold))
        + ell(32, 31, 6, 6, cream),
    ][v]


families = "coin fruit gear power wild worker seed ore animal tool crate star".split()
machines = "press belt furnace dyno sorter harvester foundry canteen accelerator recycler".split()


def apparatus(i, frame=0):
    piston = [0, 3, 7, 3][frame]
    return [
        press() + rect(31, 27 + piston, 10, 6, orange),
        roller(7, 33, 50) + gear(24, 25, 11, brass) + gear(43, 24, 9, blue),
        boxbody(red)
        + rect(19, 32, 15, 11, ink)
        + path("M21 42l3-8 4 3 4-7v12Z", gold)
        + pipe(31, 9, 0.8),
        cube(9, 43, 36, 11, 6) + coil(14, 19) + coil(39, 19),
        cube(10, 31, 33, 13, 18)
        + path("M13 13h39l-9 14-4 5-13-3-4-8Z", brass)
        + roller(13, 43, 33),
        roller(7, 41, 49) + gear(24, 30, 15, green) + berry(43, 29, 6, orange),
        cube(9, 42, 35, 12, 7)
        + vase(teal)
        + ell(32, 35, 7, 6, orange)
        + hatch(22, 44, 4),
        boxbody(blue) + vase(brass) + path("M22 35h18l-2 10H24Z", cream),
        cube(9, 43, 36, 12, 6)
        + wheel(31, 28, 18)
        + rotate(32, 28, frame * 35, line("M32 28l2-15", orange, 3)),
        boxbody(teal)
        + gear(26, 33, 10, brass)
        + gear(41, 35, 7, orange)
        + path("M10 16l30 4 10-6-5 11-28-3Z", blue),
    ][i]


def machineplate(i, s, frame=0):
    stamp = [blue, gold, green, orange][s]
    return (
        rect(5, 9, 54, 46, dark, 5)
        + rect(7, 8, 51, 43, teal, 4)
        + rect(11, 12, 44, 33, cream, 2)
        + move(12, 9 + [0, 1.3, 2.4, 1.1][frame], 0.65, apparatus(i, frame))
        + line(f"M14 41h{6 + 3 * frame}", orange, 2)
        + rect(11, 46, 18, 3, stamp)
        + "".join(
            ell(36 + k * 5, 48, 1.1, 1.1, gold if k <= s else ink, ink, 0.5)
            for k in range(4)
        )
    )


def svg(body, vb="0 0 64 64", size=""):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" {size}>{body}</svg>'


def ident(key, s, box="0 0 64 64"):
    return f'<symbol id="{key}" viewBox="{box}">{s}</symbol>'


symbols = []
for i, f in enumerate(families):
    for v in range(6):
        symbols.append(
            ident(f"{f}-{v}", ell(32, 53, 18, 3, "#b3b09b", "none") + assembled(f, v))
        )
for i, m in enumerate(machines):
    for s in range(4):
        symbols.append(ident(f"{m}-{s}", machineplate(i, s)))
for kind, count in [("starter", 6), ("charter", 12)]:
    for i in range(count):
        color = [teal, orange, brass][i % 3]
        outer = (
            path("M2 3h44v26L24 45 2 29Z", cream)
            + path("M5 6h38v21L24 41 5 27Z", color)
            if kind == "starter"
            else gear(24, 24, 22, color, 12)
        )
        symbols.append(
            ident(
                f"{kind}-{i}",
                outer
                + ell(24, 23, 14, 14, cream)
                + move(12, 10, 0.39, assembled(families[i], 0)),
                "0 0 48 48",
            )
        )
(OUT / "catalogue.svg").write_text(svg("".join(symbols)))


# Isometric line drawing of the actual press and outgoing conveyor.
def hero():
    s = ell(207, 179, 174, 20, "#a5b7a5", "none")
    s += cube(29, 133, 236, 76, 15, blue, teal, dark)
    for x, y in [(40, 149), (240, 196), (308, 153)]:
        s += cube(x, y, 12, 9, 14, brass, dark, ink)
    s += cube(47, 114, 175, 40, 19, cream, blue, teal)
    s += roller(81, 135, 125)
    for i in range(15):
        s += line(f"M{82 + i * 9} {127 + i * 1.9}l26 -17", dark, 1.3)
    s += cube(67, 66, 21, 25, 58, blue, teal, dark) + cube(
        65, 49, 71, 26, 19, cream, orange, red
    )
    s += (
        cube(90, 72, 26, 15, 13, brass, gold, brass)
        + cube(94, 87, 16, 12, 15, pale, blue, teal)
        + cube(87, 101, 36, 20, 6, gold, orange, red)
    )
    s += (
        move(101, 107, 0.46, coin(14, 12, 19))
        + move(144, 122, 0.5, crate())
        + move(190, 126, 0.64, gear(20, 20, 16))
    )
    s += cube(187, 79, 53, 28, 50, blue, teal, dark) + cube(
        194, 74, 25, 12, 8, cream, brass, orange
    )
    s += move(181, 67, 0.94, wheel(32, 34, 24))
    for j in range(6):
        s += line(f"M226 {98 + j * 4}l9 2", pale, 1.2)
    s += (
        cube(242, 119, 31, 24, 33, pale, blue, teal)
        + ell(254, 131, 7, 8, cream)
        + line("M254 131l4-4", red, 1.7)
    )
    s += ell(265, 139, 3, 3, orange) + line("M246 145l22 5", dark)
    s += (
        pipe(225, 55, 0.75)
        + line("M230 58v-18q0-5-5-6l-49-12q-6-1-8 2l-15 10", ink, 5)
        + line("M230 57v-17q0-4-6-5l-48-12q-6-1-8 2l-15 10", brass, 2.6)
    )
    for x, y in [
        (82, 57),
        (132, 69),
        (251, 125),
        (73, 110),
        (198, 94),
        (51, 135),
        (261, 183),
    ]:
        s += ell(x, y, 1.9, 1.9, gold) + line(f"M{x - 1} {y + 1}l2-2", dark, 0.7)
    return s


(OUT / "press.svg").write_text(svg(hero(), "0 0 365 214"))


def render(body, dim, output):
    with tempfile.TemporaryDirectory() as td:
        src = Path(td) / "sheet.svg"
        png = Path(td) / "sheet.png"
        src.write_text(body)
        subprocess.run(
            [
                "inkscape",
                str(src),
                "-w",
                str(dim[0]),
                "-h",
                str(dim[1]),
                "-o",
                str(png),
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        img = Image.open(png).convert("RGBA")
        if output.suffix == ".webp":
            img.save(output, "WEBP", quality=84, method=5)
        else:
            img.save(output)


# Pre-rasterize the live line. Inspectors and print pages use the full vector master.
faces = [
    ell(32, 53, 18, 3, "#b3b09b", "none") + assembled(family, v)
    for family in families
    for v in range(6)
]
faces.extend(machineplate(i, scope) for i in range(len(machines)) for scope in range(4))
sheet = "".join(
    move((i % 16) * 64, (i // 16) * 64, 1, face) for i, face in enumerate(faces)
)
render(svg(sheet, "0 0 1024 448"), (1024, 448), OUT / "line-faces.webp")

for i, m in enumerate(machines):
    strips = "".join(
        move(x * 64, y * 64, 1, machineplate(i, y, x))
        for y in range(4)
        for x in range(4)
    )
    render(svg(strips, "0 0 256 256"), (256, 256), OUT / f"actuator-{m}.webp")
for i, name in enumerate(["flywheel", "pressroom", "dispatch"]):
    bg = ["#b4cebf", "#c7c1a4", "#aec5c0"][i]
    rng = random.Random(137 + i)
    s = rect(-8, -8, 1040, 530, bg)
    for y in range(15, 520, 24):
        for x in range(7, 1030, 24):
            s += ell(x, y, 0.8, 0.8, teal, "none")
    for col in range(7):
        x = col * 177 - 75
        s += move(
            x,
            90 + rng.randint(-25, 20),
            1.2,
            cube(0, 35, 120, 56, 70, pale, blue, teal)
            + "".join(
                cube(8 + j * 22, 49 + j * 5, 13, 1, 23, cream, pale, dark)
                for j in range(5)
            )
            + pipe(60, 0, 1.7),
        )
    s += move(45, 195, 1.25, hero()) + move(567, 187, 1.38, hero())
    body = svg(
        rect(-5, -5, 1035, 525, bg) + f'<g opacity=".40">{s}</g>', "0 0 1024 512"
    )
    render(body, (2048, 1024), OUT / f"{name}.webp")
# Nine-slice stock, translucent registration corners and a toothed receipt edge.
(OUT / "paper.svg").write_text(
    svg(
        path("M1 1h62v62H1Z", cream)
        + line("M8 3H3v5m53-5h5v5M3 55v6h6m46 0h6v-6", brass, 1),
        "0 0 64 64",
    )
)
(OUT / "flow.svg").write_text(svg(line("M2 8h24m-5-5 6 5-6 5", orange, 3), "0 0 30 16"))
logo = rect(1, 1, 62, 62, cream, 10) + move(1, 2, 1, press()) + coin(33, 43, 6)
(ROOT / "public/icon.svg").write_text(svg(logo))
for n, file in [(192, "icon-192"), (512, "icon-512"), (180, "apple-touch-icon")]:
    render(svg(logo), (n, n), ROOT / f"public/{file}.png")
