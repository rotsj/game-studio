"""The midnight sale. Editable profiles, chased metal, cut glass and paper illustrations."""

import ctypes as ct
import math
import random
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "game-portfolio/games/25-velvet-vault/public/auction"
FAMILIES = ["gallery", "mint", "observatory", "archive", "conservatory", "casino"]
# Still-life camera: 240 x 190 working units. Directional light from upper left.
G, B, S, A, J, V = (
    f"url(#{x})" for x in ["gold", "brass", "silver", "paper", "glass", "jade"]
)
DARK, LIGHT = "#231c18", "#f3db9a"
DEFS = """
<linearGradient id="gold" x2=".9" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#fff1b1"/><stop offset=".14" stop-color="#aa7944"/><stop offset=".34" stop-color="#ebcb79"/><stop offset=".53" stop-color="#886139"/><stop offset=".57" stop-color="#f9d797"/><stop offset=".78" stop-color="#ac7d39"/><stop offset="1" stop-color="#4b3824"/></linearGradient>
<linearGradient id="brass" x2=".2" y2="1"><stop stop-color="#f5d284"/><stop offset=".28" stop-color="#9d6f45"/><stop offset=".5" stop-color="#705034"/><stop offset=".75" stop-color="#b98a54"/><stop offset="1" stop-color="#3b3026"/></linearGradient>
<linearGradient id="silver" x2=".8" y2=".65"><stop stop-color="#f3f0db"/><stop offset=".25" stop-color="#637276"/><stop offset=".51" stop-color="#c4c2ac"/><stop offset=".66" stop-color="#718084"/><stop offset="1" stop-color="#30393e"/></linearGradient>
<linearGradient id="paper" x2=".2" y2="1"><stop stop-color="#fff0c2"/><stop offset=".55" stop-color="#ddc695"/><stop offset="1" stop-color="#997657"/></linearGradient>
<linearGradient id="glass" x2=".85" y2=".63"><stop stop-color="#bdffec"/><stop offset=".15" stop-color="#397f80"/><stop offset=".38" stop-color="#102e39"/><stop offset=".57" stop-color="#539a99"/><stop offset=".62" stop-color="#bce0ca"/><stop offset=".69" stop-color="#4c8589"/><stop offset="1" stop-color="#19303a"/></linearGradient>
<linearGradient id="jade" x2=".4" y2="1"><stop stop-color="#9dbd82"/><stop offset=".4" stop-color="#4d8463"/><stop offset="1" stop-color="#103b33"/></linearGradient>
<linearGradient id="sky" x2="0" y2="1"><stop stop-color="#1e3347"/><stop offset=".6" stop-color="#6e8692"/><stop offset="1" stop-color="#e3b689"/></linearGradient>
"""


def path(d, fill=G, stroke=DARK, w=1.2):
    return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/>'


def line(d, col=LIGHT, w=1):
    return path(d, "none", col, w)


def rect(x, y, w, h, fill, stroke=DARK, sw=1.2, r=0):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>'


def el(x, y, rx, ry, fill, stroke=DARK, w=1):
    return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{fill}" stroke="{stroke}" stroke-width="{w}"/>'


def circle(x, y, r, fill, stroke=DARK, w=1):
    return el(x, y, r, r, fill, stroke, w)


def grp(transform, body):
    return f'<g transform="{transform}">{body}</g>'


def ornament(x, y, size=1):
    return grp(
        f"translate({x} {y}) scale({size})",
        "".join(
            grp(f"rotate({a})", path("M0 1 Q-6 -1 0 -9 Q5 -2 0 1", G, "#715737", 0.7))
            for a in range(0, 360, 60)
        )
        + circle(0, 0, 2.6, "#eddfa7"),
    )


def ticks(x, y, r, n, l, col, width=1):
    return "".join(
        grp(f"rotate({k * 360 / n} {x} {y})", line(f"M{x} {y - r}v{l}", col, width))
        for k in range(n)
    )


def star(x, y, r, fill=G):
    return grp(
        f"translate({x} {y}) scale({r / 16})",
        path("M0-16 3-4 15 0 4 3 0 16-3 4-15 0-4-3z", fill, "#dfc78e", 0.8),
    )


def dial(x, y, r, m=G):
    return (
        circle(x, y, r, m)
        + circle(x, y, r - 4, "#34413b", "#ffe7a3", 1.5)
        + ticks(x, y, r - 7, 48, 3, "#dbcb9b")
        + ticks(x, y, r - 7, 12, 7, "#e4c378", 1.8)
    )


def foot(x=120, y=165):
    return grp(
        f"translate({x} {y})",
        path("M-28 0 Q-26-5-13-7L-7-16H7L13-7Q26-5 28 0z", B)
        + el(0, 0, 29, 4, G)
        + line("M-21 -2Q0 2 21-2"),
    )


def landscape(k):
    rng = random.Random(42 + k)
    a = rect(47, 45, 146, 100, "url(#sky)") + circle(143, 68, 14, "#f6d597", "none")
    a += path(
        "M47 109 71 86 81 92 101 69 129 101 145 87 162 98 180 74 193 87V124H47z",
        "#50656c",
        "none",
    )
    a += path(
        "M71 86 78 91 76 93 83 95 101 69 96 84 103 79 111 87 108 84 129 101 119 93 114 96 98 87 77 100z",
        "#b0b6a7",
        "none",
    )
    a += path(
        "M47 113Q67 100 82 101T119 109Q148 110 160 97L193 87V127H47z", "#314e49", "none"
    )
    a += rect(47, 115, 146, 30, "#547976", "none")
    for _ in range(110):
        xx = rng.randrange(48, 185)
        yy = rng.randrange(115, 143)
        a += line(
            f"M{xx} {yy}h{rng.randrange(2, 10)}",
            rng.choice(["#98afa0", "#89a197", "#486c67", "#d1bb86"]),
            0.65,
        )
    for x, y, s in [
        (54, 122, 0.75),
        (64, 118, 0.55),
        (71, 119, 0.35),
        (174, 114, 0.48),
        (182, 113, 0.62),
    ]:
        a += grp(
            f"translate({x} {y}) scale({s})",
            path(
                "M0-49 -4-33 -2-34 -8-23 -4-25 -11-13 -5-15 -13-5 -2-7 -1 1 2 1 2-7 12-5 5-15 10-14 4-24 7-23 2-34 4-33z",
                "#263f39",
                "none",
            ),
        )
    # A lighthouse on the far cape, carved rigging and its reflection at first-light size.
    a += (
        path("M155 104l3-17h4l3 17z", "#e4d4ae", "#465454", 0.45)
        + rect(157, 84, 6, 4, "#dccca3", "#34474a", 0.7)
        + path("M156 84l4-3 4 3z", "#293f40", "none")
    )
    a += line("M158 91h4m-4 5h5", "#78554c", 1.4)
    a += path("M109 130q12 3 24-1l-5 5h-14z", "#233f43", "none") + line(
        "M122 129v-21", "#d2be9c", 0.9
    )
    a += path("M120 110l-9 17 9 1z", "#c6bea3", "none") + path(
        "M123 111l7 15-7 2z", "#e2c49a", "none"
    )
    for x, y in [(87, 68), (92, 64), (82, 70)]:
        a += line(f"M{x} {y}q2-1 3 1 2-2 4-2", "#4a5557", 0.65)
    return a


def frame(k):
    a = rect(30, 28, 180, 132, B, DARK, 2, 2) + rect(
        33, 31, 174, 126, "none", LIGHT, 1.6
    )
    a += (
        rect(37, 35, 166, 118, G, "#45382b", 2)
        + rect(41, 39, 158, 110, B, "#ecce8b", 1.3)
        + rect(46, 44, 148, 102, "#183f37", "#352718", 2)
    )
    a += landscape(k)
    for x in range(38, 204, 5):
        for y in [33, 154]:
            a += el(x, y, 1.55, 1.1, "#e4c98b", "#705335", 0.2)
    for x in (38, 202):
        for y in (36, 152):
            a += ornament(x, y, 0.8)
    return grp("rotate(-5 120 95)", a)


def mask():
    return (
        path("M84 43Q117 20 154 45L149 106Q145 137 121 153Q92 142 84 109z", A)
        + path(
            "M92 70Q107 56 117 76L116 88Q106 81 94 83zM127 75Q141 58 150 69L145 82Q136 80 127 88z",
            "#555240",
        )
        + path("M119 77L113 107Q121 114 128 107L124 79", S)
        + line("M105 127Q119 116 136 124Q121 133 105 127", "#916a54", 2)
        + ornament(119, 51)
    )


def crown():
    return (
        path(
            "M56 66 90 93 97 48 122 84 148 44 154 91 185 61 170 132Q117 150 70 128z", G
        )
        + path("M69 92Q120 123 174 91L166 124Q119 138 76 122z", J)
        + line("M73 130Q120 144 168 130", LIGHT, 3)
        + "".join(
            circle(x, y, 4, G) for x, y in [(56, 66), (97, 48), (148, 44), (185, 61)]
        )
        + "".join(ornament(x, y, 0.6) for x, y in [(86, 115), (120, 123), (155, 115)])
    )


def bust(m):
    return (
        foot()
        + path(
            "M78 151Q79 124 104 117L106 99Q89 88 94 63Q96 37 121 36Q148 36 149 62L144 83 139 94 129 101 131 116Q157 121 165 152z",
            m,
        )
        + path(
            "M93 63Q86 39 110 31Q132 23 148 43L151 67Q135 64 126 49Q115 65 94 72z", B
        )
        + line(
            "M102 73q7-5 14 0m12-1q7-5 12-2m-18 5-3 13 7 1m-17 8q11 5 21-1",
            "#6a5646",
            2,
        )
        + line("M84 142q23-1 45-26m-33 31q31-9 44-27", LIGHT, 1.6)
    )


def coin(kind=0):
    r = 55
    a = (
        el(119, 103, r + 1, r + 1, B)
        + circle(118, 96, r, G)
        + circle(118, 96, r - 6, B, LIGHT, 1.5)
        + ticks(118, 96, r - 9, 58, 3.2, "#edd596", 1.5)
    )
    a += circle(118, 96, 39, "#536157" if kind == 0 else "#263746", "#dec68a", 1.2)
    if kind == 0:
        a += path(
            "M100 119Q114 117 113 106Q101 102 105 94L102 88 108 86Q104 69 118 67Q138 62 140 83Q142 94 130 104L133 111 142 119z",
            S,
        ) + line("M110 84 Q117 77 128 84m-13 18 11-6", "#7f7b68", 2)
    else:
        a += star(118, 96, 28) + circle(118, 96, 8, J)
    return grp("rotate(-11 118 96)", a)


def press():
    return (
        foot()
        + path("M79 145V62Q77 39 106 39H156V57H110Q97 57 97 68V127H161V145z", B)
        + rect(124, 48, 12, 54, S)
        + el(130, 107, 25, 7, G)
        + el(130, 119, 29, 7, B)
        + rect(103, 39, 55, 8, G)
        + line("M94 37h79", LIGHT, 5)
        + circle(174, 37, 6, B)
        + circle(95, 37, 6, B)
    )


def stamp():
    return (
        el(120, 137, 48, 12, B)
        + rect(73, 115, 94, 22, G, DARK, 2, 5)
        + path(
            "M90 115Q117 102 110 83L101 65Q88 40 119 34Q149 34 143 58L128 83Q125 107 151 115z",
            "#984f35",
        )
        + line("M108 47Q125 36 136 48", "#e5aa78", 4)
        + rect(104, 88, 31, 7, G)
    )


def key():
    a = (
        path("M107 79H175V90H168V103H155V91H145V99H136V88H104z", G)
        + dial(82, 83, 29)
        + circle(82, 83, 12, "#192e29", LIGHT, 1.7)
    )
    return grp("rotate(32 120 92)", a)


def gem():
    return path("M59 79 86 48 152 44 182 75 128 151z", J) + line(
        "M59 79 101 82 87 48m14 34 27 69 14-73-41 4 22-36 19 32 10-34m-10 34 40-3",
        "#aed1c2",
        1.6,
    )


def lens():
    a = (
        foot()
        + path("M110 154L116 107H126L133 154z", G)
        + dial(121, 81, 49)
        + circle(121, 81, 36, J)
        + line("M95 85Q92 58 119 51m-19 33q-1-18 14-24", "#c6eee1", 2)
    )
    return a


def sphere():
    a = (
        foot()
        + circle(120, 83, 47, J)
        + el(120, 83, 20, 47, "none", "#deb574", 2)
        + el(120, 83, 45, 14, "none", "#dfb874", 2)
    )
    for angle in [38, -34]:
        a += grp(f"rotate({angle} 120 83)", el(120, 83, 59, 16, "none", G, 4))
    return a + circle(67, 62, 8, B) + circle(167, 53, 6, S)


def paper(k=0):
    a = (
        path("M62 38 168 33 182 146 74 156z", "#665037")
        + path("M58 32 165 28 176 141 71 151z", A)
        + line("M65 40 158 36 168 133 76 143z", "#967855")
    )
    if k == 1:
        a += "".join(
            line(f"M{x} {y}l{dx} {dy}", "#7a7975", 0.7) + star(x, y, 2, "#71533f")
            for x, y, dx, dy in [
                (80, 65, 26, 13),
                (106, 78, 12, -24),
                (118, 54, 22, 33),
                (140, 87, -41, 21),
                (99, 108, -8, 11),
                (91, 119, 58, -5),
                (101, 49, -21, 16),
            ]
        )
    elif k == 2:
        for x in [91, 119, 148]:
            a += grp(
                f"translate({x} 90) rotate(-8)",
                line("M-9 20C-33-5 25-45 9-11S-16 27-9 0 24-4 8 23", "#625542", 2),
            )
    else:
        for i in range(12):
            a += line(
                f"M{76 + i * 0.8} {52 + 6.2 * i}l{70 - (i * 13) % 32} -3",
                "#816949",
                1.25,
            )
        if k == 3:
            a += circle(140, 113, 15, "#854032") + ornament(140, 113)
        else:
            a += path("M75 60l62-3 1 6-62 3zM83 89l63-3 1 5-62 3z", "#383c34")
    return grp("rotate(-8 120 95)", a)


def cabinet(k):
    a = (
        rect(65, 36, 108, 113, "#654835", LIGHT, 1.5, 2)
        + path("M173 36l12 12v94l-12 7z", B)
        + rect(62, 31, 116, 8, B)
        + rect(60, 147, 123, 8, B)
    )
    for j in range(3 if k == 0 else 5):
        y = 48 + j * (30 if k == 0 else 19)
        h = 23 if k == 0 else 15
        a += (
            rect(72, y, 94, h, B, "#341f1b", 1)
            + rect(106, y + 4, 24, h - 8, G)
            + line(f"M114 {y + 10}h9", "#472f25", 1.5)
        )
    return a


def reel():
    a = circle(112, 90, 56, S) + circle(112, 90, 48, B, LIGHT, 1.3)
    for a0 in range(0, 360, 60):
        a += grp(f"rotate({a0} 112 90)", el(112, 61, 10, 15, "#203a33", "#e3c69b", 2))
    return (
        a
        + circle(112, 90, 11, S)
        + circle(112, 90, 4, "#263b32")
        + line("M81 137Q112 166 151 143T197 146", "#c9af83", 4)
    )


def sprig(k=0):
    a = line("M115 152Q137 98 111 51", "#a6ae72", 3)
    for j in range(8):
        y = 140 - j * 10
        length = 24 + 12 * math.sin(j * 0.42)
        for sign in [-1, 1]:
            a += grp(
                f"translate({118 + 5 * math.sin(j * 0.5)} {y}) scale({sign} 1)",
                path(f"M0 0Q9 -16 {length} -22Q24 -4 0 0", V, "#829b71", 0.6)
                + line(f"M3 -2l{length - 7} -17", "#a8b086", 0.7),
            )
    if k:
        for x, y, sc in [(110, 57, 1), (133, 78, 0.7), (100, 87, 0.54)]:
            flower = "".join(
                grp(
                    f"rotate({a0})",
                    path(
                        "M0 0C-18 -10 -21 -30 -6 -27C4 -28 8 -14 0 0",
                        "#c78891" if k == 1 else "#d9c8ab",
                        "#f5d8c3",
                        1,
                    ),
                )
                for a0 in range(0, 360, 72)
            )
            a += grp(f"translate({x} {y}) scale({sc})", flower + circle(0, 0, 4, G))
    return a


def dome(inside, bars=False):
    a = foot() + path(
        "M61 144V87Q62 41 116 35Q175 31 178 86V144z", "#24443f", "#d5c890", 2
    )
    a += inside
    if bars:
        for d in [24, 43, 60]:
            a += path(
                f"M{120 - d} 144V88Q{120 - d} 56 120 35Q{120 + d} 56 {120 + d} 88V144",
                "none",
                G,
                2,
            )
    else:
        a += line("M70 123V83Q73 54 96 48m-20 38 1-11", "#a4d3bb", 2.5)
    return a + el(120, 144, 61, 9, B, LIGHT, 1.5) + circle(120, 33, 5, G)


def bell():
    return (
        foot()
        + el(119, 129, 60, 12, B)
        + path(
            "M62 125Q67 112 75 106Q80 65 107 58L131 57Q161 64 165 108Q173 116 177 125Q128 141 62 125",
            G,
        )
        + line("M83 102Q89 72 109 68", "#fff2bf", 3)
        + rect(114, 48, 11, 12, S)
        + el(119, 47, 15, 5, G)
    )


def wheel():
    a = dial(121, 88, 58)
    for j in range(24):
        a += grp(
            f"rotate({j * 15} 121 88)",
            path(
                "M119 39h10l-6 26h-4z",
                "#a24f45" if j % 2 else "#d0af79",
                "#302e27",
                0.75,
            ),
        )
    return foot() + a + circle(121, 88, 22, G) + ornament(121, 88, 1.7)


def portrait():
    a = (
        el(120, 93, 60, 75, B)
        + el(120, 92, 54, 68, G, LIGHT, 1.3)
        + el(120, 92, 47, 61, "#4a3839", DARK, 1.5)
    )
    a += path(
        "M82 124Q83 114 101 108L105 96Q98 94 98 86L95 82 101 75Q98 52 118 49Q144 44 147 71Q151 90 129 104L131 110Q150 114 155 127Q118 160 82 124z",
        A,
    )
    a += path(
        "M99 69Q97 51 117 45Q146 40 151 63Q163 68 153 80Q155 98 138 103Q128 99 131 83Q122 76 117 62Q111 69 99 69z",
        "#3d302b",
        "#ad9067",
        1,
    )
    a += line(
        "M101 77l9-3m-9 7 5-1m-8 12 7 1M132 65q15 10 5 24m-13-31q17 5 19 13",
        "#886d58",
        1.3,
    )
    a += path(
        "M99 109q14 17 31 2l8 4q-17 23-43 1z", "#d9c9a3", "#8d7e60", 0.8
    ) + ornament(120, 124, 0.65)
    return a + ornament(120, 23, 0.8) + ornament(120, 162, 0.8)


def nocturne():
    a = rect(44, 42, 154, 111, A, DARK, 2) + rect(
        47, 45, 148, 105, "#213649", "#a69069", 1.4
    )
    a += circle(146, 67, 13, "#d8c28a", "none") + circle(152, 63, 13, "#213649", "none")
    for j in range(35):
        x = 51 + j * 37 % 138
        y = 47 + j * 19 % 40
        if x < 130 or x > 162:
            a += circle(x, y, 0.8, "#dfd8ae", "none")
    a += path(
        "M47 115V98h7V84l3-7 3 7v13h7V89h9V77l2-7 3 8v22h9V86h12v8h9v-15l4-7 5 7v20h11V86h9v15h9v-22h8v17h11v-10h12v15h16v20z",
        "#485765",
        "none",
    )
    a += path(
        "M47 132V109h15v-9h13v10h15v-8h11v11h17V94h9v13h9V98h12v14h15v-8h12v9h19v21z",
        "#202e36",
        "none",
    )
    for j in range(19):
        a += rect(54 + j * 19 % 132, 104 + j * 3 % 7, 1.8, 2.5, "#d9b57c", "none")
    for j in range(40):
        a += line(
            f"M{51 + j * 41 % 136} {125 + j * 7 % 21}h{3 + j % 8}",
            ["#687f86", "#8f9787", "#33444b"][j % 3],
            0.65,
        )
    return grp("rotate(5 120 96)", a)


def briar():
    a = ""
    for j in range(3):
        a += grp(f"rotate({-17 + j * 12} 120 100)", el(120, 98, 58, 29, "none", B, 4))
    for j in range(23):
        ang = j * 2 * math.pi / 23
        x = 120 + 56 * math.cos(ang)
        y = 98 + 28 * math.sin(ang)
        a += grp(
            f"translate({x} {y}) rotate({j * 19})",
            path("M0 0Q-8-15 6-24Q12-8 0 0", V, "#bbbd82", 0.7)
            + line("M0 0l5-18", "#afbd83", 0.6)
            + path("M0 0l-8-9 2 10z", G, DARK, 0.6),
        )
    return a


def winter_rose():
    a = grp("translate(15 18) scale(.9)", sprig())
    for row in range(3):
        for j in range(6 - row):
            a += grp(
                f"translate(111 61) rotate({j * 360 / (6 - row) + row * 17}) scale({1 - row * 0.25})",
                path(
                    "M0 0Q-23-5-23-18Q-15-38 3-30Q20-22 17-10Q4-14 0 0",
                    A,
                    "#ac9379",
                    1.3,
                ),
            )
    return a + grp("translate(111 61)", line("M-5 2q-4-9 6-7 7 5 0 8", "#9b806b", 1.7))


def house_key():
    body = key() + grp(
        "translate(105 68) rotate(28)",
        path("M-12 -11 4-9 12 3 0 19-14 9z", "#713f3c", LIGHT, 1.2) + star(-1, 2, 6),
    )
    return (
        body
        + line("M77 71Q43 77 55 111Q62 130 48 143", "#bb9a64", 2)
        + grp("translate(48 143)", path("M-3 -2l7 2 3 18-12-4z", "#884e48", LIGHT, 0.7))
    )


def casino_crown():
    return (
        crown()
        + grp("translate(98 71)", path("M0 0l7 9-7 9-6-9z", "#aa4b41", LIGHT, 0.85))
        + grp("translate(146 66)", path("M0 0l7 9-7 9-6-9z", "#aa4b41", LIGHT, 0.85))
        + grp(
            "translate(120 110)",
            path("M0 12q-18-10-12-18 8-7 13 3 6-11 13-4 6 7-14 19z", "#853c34", LIGHT),
        )
    )


def other(f, i):
    if f == 0:
        return [
            lambda: frame(0),
            lambda: bust(G),
            portrait,
            crown,
            lambda: "".join(
                grp(f"translate({x} 8) scale(.36 .85)", frame(j))
                for j, x in enumerate([0, 73, 146])
            ),
            mask,
            lambda: dial(121, 57, 35) + bust("#ab554a") + ornament(127, 127, 0.8),
            nocturne,
        ][i]()
    if f == 1:
        return [
            press,
            coin,
            stamp,
            lambda: grp(
                "rotate(-12 120 96)",
                rect(69, 47, 98, 98, G, DARK, 2, 11)
                + "".join(
                    circle(x, y, 8, B, LIGHT, 1)
                    for x, y in [(89, 69), (145, 69), (117, 94), (89, 121), (145, 121)]
                ),
            ),
            lambda: paper(1) + grp("translate(34 43) scale(.72 .51)", coin()),
            lambda: "".join(
                grp(f"translate({x} {y}) scale(.49)", coin())
                for x, y in [(22, 78), (71, 76), (117, 70), (71, 28)]
            ),
            lambda: coin(1),
            lambda: (
                path("M42 105 77 67 165 54 197 85 178 114 77 137z", G)
                + line("M42 105l40 12 115-32m-115 32-5 20", LIGHT, 2)
                + grp("translate(46 39) scale(.64 .49)", ornament(120, 90, 2.5))
            ),
        ][i]()
    if f == 2:
        return [
            lens,
            sphere,
            lambda: (
                dial(120, 94, 62)
                + star(120, 94, 40)
                + line("M92 122l70-66", "#c5d6bc", 3)
                + circle(120, 94, 5, G)
            ),
            lambda: paper(1),
            key,
            gem,
            lambda: (
                foot()
                + dial(120, 87, 52)
                + line("M101 61l19 25 28-16", LIGHT, 3)
                + circle(120, 87, 4, G)
            ),
            lambda: lens() + circle(121, 81, 25, "#263039", "#e3be7e", 2),
        ][i]()
    if f == 3:
        return [
            lambda: paper(),
            lambda: cabinet(0),
            lambda: cabinet(1),
            reel,
            lambda: paper(2),
            lambda: paper(3),
            lambda: (
                foot()
                + path(
                    "M84 137 81 93 102 74V64H139V76L158 94 152 137Q121 147 84 137", J
                )
                + rect(99, 52, 43, 16, G)
                + ornament(119, 106, 1.7)
            ),
            lambda: (
                grp("rotate(-13 120 96)", paper(3))
                + grp("translate(44 53) scale(.75 .65)", key())
            ),
        ][i]()
    if f == 4:
        return [
            lambda: dome(grp("translate(30 32) scale(.75)", sprig(1))),
            lambda: sprig(),
            lambda: sprig(1),
            briar,
            winter_rose,
            lambda: dome(
                path("M88 106q12-23 30-10l22-15-3 21q-16 16-34 13l-12 9z", G)
                + circle(133, 92, 2, DARK),
                True,
            ),
            lambda: dome(grp("translate(33 62) scale(.7 .55)", sprig())),
            lambda: (
                dial(120, 94, 59)
                + star(120, 94, 39)
                + grp("translate(7 46) rotate(-35 120 90) scale(.55)", sprig())
            ),
        ][i]()
    return [
        lambda: coin(1) + ticks(118, 96, 50, 12, 9, "#81503b", 6),
        lambda: (
            wheel()
            + path(
                "M122 111Q88 87 104 74Q115 68 121 82Q133 64 142 78Q153 91 122 111",
                "#a54a47",
                LIGHT,
            )
        ),
        bell,
        casino_crown,
        lambda: grp(
            "rotate(12 120 94)",
            rect(78, 31, 84, 127, A, DARK, 2, 5)
            + rect(83, 36, 74, 117, "none", "#927352", 1.3, 3)
            + path("M120 63l20 32-20 32-20-32z", "#a14a3e")
            + star(92, 49, 5)
            + star(148, 139, 5),
        ),
        house_key,
        wheel,
        lambda: (
            foot()
            + path(
                "M78 131Q71 111 86 94Q96 83 111 84Q109 67 121 63Q119 20 131 26Q143 26 132 64Q142 38 153 37Q161 42 142 70Q163 81 154 95Q151 102 138 104L131 129 153 139H105Q89 143 78 131z",
                A,
            )
            + circle(144, 82, 3, DARK)
            + circle(76, 109, 10, A)
            + line("M98 126q2-18 16-16", "#926c55", 2)
        ),
    ][i]()


# librsvg preserves object-coordinate gradients and straight alpha during rasterization.
rsvg = ct.CDLL("librsvg-2.so.2")
pix = ct.CDLL("libgdk_pixbuf-2.0.so.0")
gobj = ct.CDLL("libgobject-2.0.so.0")
rsvg.rsvg_handle_new_from_data.argtypes = [ct.c_char_p, ct.c_size_t, ct.c_void_p]
rsvg.rsvg_handle_new_from_data.restype = ct.c_void_p
rsvg.rsvg_handle_get_pixbuf.argtypes = [ct.c_void_p]
rsvg.rsvg_handle_get_pixbuf.restype = ct.c_void_p
pix.gdk_pixbuf_get_pixels.argtypes = [ct.c_void_p]
pix.gdk_pixbuf_get_pixels.restype = ct.POINTER(ct.c_ubyte)
gobj.g_object_unref.argtypes = [ct.c_void_p]


def render(body, w=480, h=380, view="0 0 240 190"):
    doc = f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="{view}"><defs>{DEFS}</defs>{body}</svg>'.encode()
    handle = rsvg.rsvg_handle_new_from_data(doc, len(doc), None)
    bitmap = rsvg.rsvg_handle_get_pixbuf(handle)
    im = Image.frombytes(
        "RGBA", (w, h), ct.string_at(pix.gdk_pixbuf_get_pixels(bitmap), w * h * 4)
    )
    gobj.g_object_unref(bitmap)
    gobj.g_object_unref(handle)
    return im


def treasures():
    OUT.mkdir(parents=True, exist_ok=True)
    for f, family in enumerate(FAMILIES):
        atlas = Image.new("RGBA", (8 * 96, 96))
        for i in range(8):
            original = render(other(f, i))
            crop = original.crop(original.getbbox())
            crop.thumbnail((398, 291), Image.Resampling.LANCZOS)
            im = Image.new("RGBA", (480, 380))
            im.alpha_composite(crop, ((480 - crop.width) // 2, 323 - crop.height))
            v = np.array(im)
            grain = np.random.default_rng(1201 + f * 8 + i).normal(0, 2.4, v.shape[:2])
            v[:, :, :3] = np.clip(v[:, :, :3] + grain[:, :, None], 0, 255)
            im = Image.fromarray(v)
            dest = OUT / f"{family}-{i + 1}.webp"
            temp = dest.with_suffix(".partial")
            im.save(temp, format="WEBP", quality=89, method=6)
            temp.replace(dest)
            thumb = im.crop((44, 20, 436, 369))
            thumb.thumbnail((96, 90), Image.Resampling.LANCZOS)
            atlas.alpha_composite(
                thumb, (96 * i + (96 - thumb.width) // 2, (96 - thumb.height) // 2)
            )
        atlas.save(OUT / f"{family}-cabinet.webp", quality=88)


if __name__ == "__main__":
    treasures()
