"""Rebuild the illuminated court from editable paths. No external imagery."""

from pathlib import Path
import math, random, subprocess, tempfile
from PIL import Image, ImageFilter
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
ART = ROOT / "public/court"
CAST = ROOT / "src/plates"
INK = "#302821"
GOLD = "#e6bf73"


def path(d, fill="none", stroke=INK, width=1, **attrs):
    extra = "".join(f' {k}="{v}"' for k, v in attrs.items())
    return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{width}" stroke-linejoin="round" stroke-linecap="round"{extra}/>'


def group(content, transform):
    return f'<g transform="{transform}">{content}</g>'


def circle(x, y, r, fill, stroke="none", sw=1):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>'


def svg(w, h, content, dim=None):
    a, b = dim or (w, h)
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{a}" height="{b}" viewBox="0 0 {w} {h}">{content}</svg>'


def hatch(d, shade=INK, step=4, angle=22):
    return (
        f'<defs><pattern id="h{step}{angle}" width="{step}" height="{step}" patternUnits="userSpaceOnUse" patternTransform="rotate({angle})">{path(f"M0 0V{step}","none",shade,.8)}</pattern></defs>'
        + path(d, f"url(#h{step}{angle})", "none")
    )


def star(x, y, r, c=GOLD):
    return group(
        path(
            "M0 -1Q.09 -.13 .72 -.7Q.24 -.06 1 0Q.18 .1 .7 .7Q.15 .21 0 1Q-.1 .19 -.7 .7Q-.2 .1 -1 0Q-.13 -.1 -.7 -.7Q-.1 -.17 0 -1Z",
            c,
            "none",
        ),
        f"translate({x} {y}) scale({r})",
    )


def leaf(x, y, angle, size, fill):
    l = path("M0 0Q-10 -12 -3 -28Q8 -17 0 0Z", fill, INK, 1) + path(
        "M0 0Q-3 -10 -3 -21", "none", GOLD, 0.6
    )
    return group(l, f"translate({x} {y}) rotate({angle}) scale({size})")


def sprig(x, y, k=1):
    stem = path(
        "M0 0Q-31 -37 -14 -95M-15 -28Q-4 -46 9 -52M-20 -50Q-40 -58 -42 -78M-18 -70Q-5 -80 -4 -99",
        "none",
        GOLD,
        1.8,
    )
    for i, (a, b, ang) in enumerate(
        [
            (-6, -9, -64),
            (-12, -19, 63),
            (-17, -34, -60),
            (-21, -47, 53),
            (-20, -59, -52),
            (-18, -72, 40),
            (-15, -86, 8),
            (-34, -63, -51),
            (-4, -46, 61),
            (-7, -84, 45),
        ]
    ):
        stem += leaf(a, b, ang, 0.76, ["#8d9a77", "#bba25d", "#aa6849"][i % 3])
    return group(stem, f"translate({x} {y}) scale({k})")


def crossband(x, y, w):
    return "".join(
        group(path("M0 0L3 -3 6 0 3 3Z", GOLD, INK, 0.5), f"translate({x+i*10} {y})")
        for i in range(w // 10)
    )


def crest(i):
    # Bell, wheat, sword, and coin have different interior silhouettes at 16 px.
    shapes = [
        path(
            "M7 22Q12 18 12 13Q12 7 16 6Q21 8 21 14Q21 18 25 22ZM11 24H21M15 5V3H18V6",
            GOLD,
            "none",
        )
        + circle(16, 24, 2.2, GOLD),
        path(
            "M15 27Q16 17 20 5M16 21Q8 21 7 14Q14 14 16 21M17 17Q10 15 11 8Q16 11 17 17M18 14Q23 14 26 8Q20 9 18 14M19 9Q16 6 20 2Q23 6 19 9",
            GOLD,
            GOLD,
            1.1,
        ),
        path("M13 21L21 6 25 3 24 10 16 23M9 19L19 25M9 27L13 21", GOLD, GOLD, 1.8),
        circle(16, 15, 9, "none", GOLD, 2)
        + circle(16, 15, 6, "none", GOLD, 0.8)
        + star(16, 15, 4)
        + path("M7 23Q12 28 20 25", "none", GOLD, 1.5),
    ]
    return shapes[i]


def shield(i):
    return path(
        "M3 2Q10 5 16 1Q22 5 29 2V15Q29 23 16 31Q3 23 3 15Z",
        ["#485c59", "#53653d", "#8b493b", "#755437"][i],
        GOLD,
        1.2,
    ) + crest(i)


def tower(x, y, w, h, roof, wall):
    t = path(f"M0 0H{w}V{h}H0Z", wall, INK, 1.3) + path(
        f"M-3 0L{w*.5} {-w*.89}L{w+3} 0Z", roof, INK, 1.3
    )
    t += path(f"M{w*.5} {-w*.89}V{-w*1.25}l{w*.42} 2 -{w*.42} 2", "none", GOLD, 1)
    for row in range(max(1, round(h / 13))):
        for col in range(max(1, int(w / 10))):
            a = 3 + col * 8
            b = 5 + row * 13
            t += path(f"M{a} {b+5}v-3q1-4 3-3v6z", "#333932", "none")
    t += path(f"M{w*.78} 1v{h-1}h{w*.22}V1Z", "#312f2d", "none", opacity=".4")
    return group(t, f"translate({x} {y})")


def crown():
    c = path(
        "M-51 -19Q-43 -17 -31 -5L-29 -32Q-20 -25 -12 -10L0 -41 14 -11 29 -32 32 -6 51 -20 40 12Q0 21 -40 12Z",
        "#ba8d47",
        INK,
        2,
    )
    c += path("M-43 4Q0 13 43 4L40 15Q0 24 -40 15Z", "#ddbb75", INK, 1.2)
    for x in [-48, -29, 0, 29, 48]:
        y = -41 if not x else -32 if abs(x) == 29 else -20
        c += star(x, y, 4.8)
    for x in [-31, -15, 0, 15, 31]:
        c += circle(
            x, 11 - abs(x) * 0.08, 2.7, "#a04536" if x == 0 else "#48665b", INK, 0.6
        )
    return c


def scene(i):
    rng = random.Random(517 + i)
    sky = ["#76979b", "#8b9390", "#ccad80", "#818f9b", "#9ca4b4", "#b48a71"][i]
    mountain = ["#738882", "#849380", "#a79776", "#75818d", "#858999", "#988b74"][i]
    s = path("M0 0H640V360H0Z", sky, "none") + circle(380 + 12 * i, 55, 26, "#eee0ae")
    for j in range(40):
        x = rng.randint(0, 640)
        y = rng.randint(5, 113)
        w = rng.randint(6, 63)
        s += path(f"M{x} {y}q{w*.3} -4 {w} -2", "none", "#f3e7c9", 0.8, opacity=".4")
    for band in range(3):
        p = "M-10 240L-10 " + str(117 + band * 14)
        for x in range(0, 670, 16):
            p += f"L{x} {int(92+band*22+13*math.sin(x/47+i)+rng.random()*12)}"
        s += path(p + "V280H-10Z", [mountain, "#777c6b", "#636d5d"][band], INK, 0.4)
    for x in range(-10, 656, 9):
        y = rng.randint(159, 190)
        s += tower(
            x,
            y,
            rng.randint(9, 24),
            rng.randint(21, 46),
            ["#a45f46", "#765146", "#b59867"][rng.randrange(3)],
            "#d0b894",
        )
    for x in [45, 155, 228, 360, 451, 550]:
        s += tower(x, 136 + rng.randint(-10, 15), 26, 82, "#a36852", "#d7c6a9")
    s += path("M0 205Q160 190 265 210T640 199V280H0Z", "#7e9791", INK, 1)
    for j in range(90):
        x = rng.randint(0, 640)
        y = rng.randint(209, 276)
        s += path(f"M{x} {y}q10 -1 24 0", "none", "#c2c3a4", 0.8)
    if i == 1:  # Cloister garden and medicinal beds in a damp spring.
        for x in range(10, 640, 45):
            s += group(sprig(0, 0, 0.60), "translate(%d 250)" % x)
        for x in range(12, 640, 84):
            s += path(
                f"M{x} 262V144Q{x+3} 91 {x+40} 78Q{x+79} 93 {x+83} 144V258H{x+75}V147Q{x+71} 107 {x+40} 92Q{x+9} 111 {x+8} 147V262Z",
                "#a99c83",
                INK,
                1,
            )
    if i == 2:  # Guild quarter. A drying gallery, sheets, cut quills and type trays.
        for start, end in [(10, 183), (390, 628)]:
            s += path(f"M{start} 82Q{(start+end)/2} 108 {end} 78", "none", INK, 1.4)
            for x in range(start + 9, end - 14, 21):
                y = 85 + 8 * math.sin(math.pi * (x - start) / (end - start))
                s += path(f"M{x} {y}l17 1 1 24 -19 -2Z", "#dbcaaa", INK, 0.7) + path(
                    f"M{x+3} {y+5}l11 1m-12 3 12 1m-12 3 7 0", "none", "#857458", 0.6
                )
    if i == 3:  # Late harbor audience, full sail cut against the ridge.
        for x, y, k in [
            (62, 221, 1.05),
            (141, 231, 0.73),
            (440, 220, 0.94),
            (521, 232, 0.59),
        ]:
            ship = (
                path("M0 0Q35 8 68 -3L54 11 19 14Z", "#584a3f", INK, 1.6)
                + path("M31 2V-75M49 1V-50", "none", "#453a30", 1.8)
                + path(
                    "M28 -68Q12 -43 4 -14L29 -19ZM34 -58Q50 -40 47 -19L34 -19ZM51 -45L66 -13 51 -13Z",
                    "#dacba9",
                    INK,
                    0.9,
                )
            )
            s += group(ship, f"translate({x} {y}) scale({k})")
    if i == 4:  # Snow over the grain stores; firs at the parapet.
        s += path(
            "M0 252Q83 236 151 254Q233 276 310 255Q415 237 490 256T640 251V281H0Z",
            "#d4d7cc",
            INK,
            1,
        )
        for x in [60, 100, 510, 550, 590]:
            for n in range(4):
                z = 9 + n * 3
                y = 175 + n * 13
                s += path(
                    f"M{x-z} {y+22}l{z} -27 {z} 27 -{z} -4Z", "#435b55", INK, 0.8
                ) + path(
                    f"M{x-z} {y+20}l{z} -25 {z*.45} 9 -{z*.6} -5Z", "#d7dbcd", "none"
                )
        for n in range(180):
            s += circle(
                rng.randrange(640), rng.randrange(240), rng.uniform(0.5, 1.6), "#ece9d8"
            )
    if i == 5:  # Festival pennons, strings of lanterns, evening light.
        for y in [56, 93]:
            s += path(f"M0 {y}Q295 {y+120} 640 {y-10}", "none", "#514536", 1.5)
            for x in range(15, 640, 26):
                f = x / 640
                yy = y + 225 * f * (1 - f) - 10 * f
                s += path(
                    f"M{x} {yy}l13 3 -8 19Z",
                    ["#914e42", "#ceb076", "#536f69"][(x // 26) % 3],
                    INK,
                    0.7,
                )
                if x % 3 == 0:
                    s += circle(x + 14, yy + 9, 4, "#ecd18c", INK, 0.7)
    # The observer sits beneath a pointed arcade. Side spandrels frame a distant city.
    col = ["#354b48", "#414847", "#5a4940", "#364751", "#454958", "#5b4242"][i]
    s += path(
        "M0 0H640V360H608V135Q603 60 495 20Q397 -8 331 -34Q251 -7 157 27Q49 60 32 135V360H0Z",
        col,
        INK,
        3,
    )
    for offset in [0, 6, 12]:
        s += path(
            f"M{9+offset} 310V136Q24 65 135 20L233 -12M{631-offset} 310V137Q615 62 505 23L409 -9",
            "none",
            GOLD,
            1.2,
        )
    for x in [1, 602]:
        s += group(sprig(23, 317, 0.58) + sprig(16, 237, 0.44), f"translate({x} 0)")
    s += path("M0 279Q320 261 640 279V360H0Z", "#624638", INK, 2)
    for k in range(56):
        x = rng.randint(-50, 640)
        y = rng.randint(279, 358)
        s += path(f"M{x} {y}q40 -3 75 1", "none", "#ab8057", 0.8, opacity=".64")
    if i in (0, 2, 5):
        s += path("M16 320L51 294 114 299 83 331Z", "#d4c196", INK, 1) + path(
            "M27 318L55 300 92 302M36 318L57 305 84 306", "none", "#927654", 0.9
        )
    return s


def cover():
    s = path("M0 0H480V360H0Z", "#283f41", "none")
    rng = random.Random(214)
    for i in range(116):
        x = rng.randint(14, 467)
        y = rng.randint(14, 307)
        s += star(x, y, rng.uniform(1, 3), "#ab996b")
    s += group(
        path(
            "M-105 50V-17Q-105 -77 0 -122Q105 -77 105 -17V50Q103 115 0 151Q-103 115 -105 50Z",
            "#a15a44",
            GOLD,
            2,
        )
        + path(
            "M-96 48V-17Q-96 -70 0 -112Q96 -70 96 -17V48Q94 107 0 140Q-94 107 -96 48Z",
            "none",
            "#e3ad6f",
            1,
        )
        + "".join(star(-65 + j * 32, -36 + (j % 2) * 6, 2.5) for j in range(5))
        + group(crown(), "translate(0 -35) scale(1.13)")
        + path("M-78 82Q0 58 78 82Q43 120 0 131Q-43 118 -78 82Z", "#56706c", GOLD, 1)
        + tower(-45, 46, 24, 39, "#51534c", "#e2c99a")
        + tower(16, 44, 28, 44, "#4e605c", "#dfc497")
        + tower(-14, 28, 28, 60, "#4c5751", "#d5be8c")
        + path("M-55 82Q0 71 55 82", "none", GOLD, 2),
        "translate(240 157)",
    )
    for mirror in [False, True]:
        floral = (
            sprig(169, 287, 1.10)
            + sprig(113, 225, 0.86)
            + sprig(131, 135, 0.62)
            + sprig(79, 280, 0.82)
        )
        s += group(
            floral, "translate(480 0) scale(-1 1)" if mirror else "translate(0 0)"
        )
    for x in [36, 444]:
        s += star(x, 43, 9) + star(x, 317, 9)
    s += path("M12 12H468V348H12ZM19 19H461V341H19Z", "none", GOLD, 0.9)
    return s


# One palette, face silhouette, hair, regalia, garment and object for each listener.
CAST_DATA = [
    ("mara", "#b77b53", "#d9a578", "#624636", "#314f53", "#ae8f56", "beret", "map"),
    ("orrin", "#b98365", "#d8a483", "#55413a", "#655656", "#9b5948", "helmet", "sword"),
    ("sister", "#aa7654", "#d4a47d", "#4d3e32", "#65736d", "#cbbf96", "veil", "key"),
    ("sable", "#88573e", "#b98260", "#332e2b", "#564657", "#b59666", "bonnet", "quill"),
    ("niko", "#b7805d", "#deb68c", "#40362c", "#546b51", "#bba27a", "cap", "flask"),
    ("hal", "#8a5848", "#b4795c", "#493429", "#824f3b", "#b09564", "turban", "scroll"),
    ("ves", "#bd8867", "#e4b892", "#cbbaa0", "#5b5860", "#ba8a50", "beret", "gear"),
    ("iva", "#a9775b", "#cc9470", "#8c7764", "#64744d", "#bd794c", "coif", "bough"),
    (
        "tamsin",
        "#a06a4e",
        "#c89573",
        "#42372f",
        "#944f4a",
        "#be976c",
        "kerchief",
        "quill",
    ),
    ("rowan", "#bc8566", "#e4b08a", "#864e34", "#884941", "#c7aa66", "diadem", "rose"),
    ("kest", "#905f49", "#bb8568", "#49403c", "#3b5860", "#b69469", "bonnet", "rope"),
    ("noor", "#845440", "#aa7658", "#3d3635", "#60505b", "#aca17b", "hood", "bough"),
]


def hat(style, cloth, trim, hair):
    if style in ["veil", "hood", "coif", "kerchief"]:
        veil = "#cfbea1" if style in ["veil", "coif"] else cloth
        return path(
            "M61 173Q59 138 67 97Q67 70 84 54Q107 32 136 46Q154 54 158 77Q168 116 189 158L161 171Q151 147 139 125L143 83Q113 72 102 56Q84 65 84 100L87 144Z",
            veil,
            INK,
            2,
        ) + path(
            "M66 158Q69 108 78 76Q87 53 102 47M173 158Q151 117 151 82M73 144Q77 111 85 95",
            "none",
            "#736958",
            1.2,
        )
    if style == "helmet":
        return path(
            "M66 91Q64 56 92 44Q104 38 116 34Q147 39 155 79L161 90 125 86 90 96 81 126 67 134Z",
            "#859191",
            INK,
            2,
        ) + path(
            "M70 87Q108 72 155 81L158 89Q114 84 71 99ZM103 76Q101 54 116 35Q115 54 119 76Z",
            "#b9b395",
            INK,
            1.2,
        )
    if style == "diadem":
        return group(crown(), "translate(109 62) scale(.87 .74)")
    if style == "turban":
        return path(
            "M63 90Q54 62 76 48Q94 25 121 39Q153 30 157 65L149 84Q117 66 66 97Z",
            "#c6a880",
            INK,
            2,
        ) + path(
            "M68 85Q101 49 143 45M65 72Q92 45 122 39M86 82Q125 60 152 58",
            "none",
            "#7a5b45",
            2,
        )
    if style in ["beret", "bonnet", "cap"]:
        return (
            path(
                "M55 80Q43 67 66 58Q74 37 96 39Q114 24 135 38Q163 39 167 57Q164 73 145 79L89 91Q69 95 55 80Z",
                cloth,
                INK,
                2,
            )
            + path("M66 84Q101 69 151 67L149 79Q110 77 76 95Z", trim, INK, 1.3)
            + path(
                "M64 74Q90 62 103 43M94 69Q120 64 134 45M132 66L151 54",
                "none",
                INK,
                0.9,
            )
            + circle(136, 35, 3.8, trim, INK)
        )
    return ""


def obj(k, trim):
    if k in ["map", "scroll"]:
        return path(
            "M130 208L161 186 187 198 174 226 142 240Z", "#ddc79e", INK, 1.8
        ) + path(
            "M141 209l16-10 13 5 7-4M150 225l5-12 9 1 8-10M157 191l-12 43",
            "none",
            "#876951",
            1,
        )
    if k in ["quill", "bough", "rose"]:
        return group(
            (
                sprig(0, 0, 0.49)
                if k != "quill"
                else path("M0 0Q-8 -36 14 -59Q16 -31 2 -15L1 0Z", "#e7d4a4", INK, 1.8)
                + path("M0 8Q2 -19 13 -54M3 -23l7-7m-6 2 -3-8", "none", INK, 1)
            ),
            "translate(170 226) rotate(24)",
        )
    if k == "rope":
        return "".join(
            f'<ellipse cx="{168+j*2}" cy="{210-j}" rx="16" ry="22" transform="rotate(18 168 210)" stroke="{trim}" fill="none" stroke-width="2"/>'
            for j in range(3)
        )
    if k == "flask":
        return (
            path("M161 185h10v13q18 17 8 28q-12 7-24-2q-6-10 7-27Z", "#8aab91", INK, 2)
            + path("M160 184h12v5h-12z", trim, INK, 1)
            + path("M160 217q3-12 6-14", "none", "#eadfc2", 2)
        )
    if k in ["gear", "key"]:
        return group(
            circle(0, 0, 10, "none", trim, 4)
            + star(0, 0, 7, trim)
            + path("M0 9v20h8v-4h-7", "none", trim, 3),
            "translate(169 197) rotate(-17)",
        )
    return path("M158 218l21-43m-20 23 17 9", "none", trim, 4) + circle(
        157, 219, 3.6, trim, INK, 1
    )


def portrait(n, data):
    name, skin, lit, hair, cloth, trim, style, tool = data
    rng = random.Random(36 + n)
    s = path(
        "M15 256Q23 206 51 185L91 166 100 149 135 147 145 163Q172 170 191 188Q212 202 225 256Z",
        cloth,
        INK,
        2.8,
    )
    # Sloped shoulders, folded mantle, turned linen collar and running embroidery.
    s += path(
        "M25 255Q39 215 61 194Q49 216 50 255ZM73 178Q85 207 103 220L144 164Q130 204 115 229L122 256H90L66 186Z",
        trim,
        INK,
        1.4,
    )
    s += path(
        "M119 255Q139 207 151 183Q144 211 140 244L163 202L153 255ZM59 206Q55 232 56 254H42Z",
        INK,
        "none",
        opacity=".27",
    )
    for j in range(18):
        x = 20 + j * 11
        s += path(
            f"M{x} 254q{rng.randint(-1,5)} -18 {rng.randint(3,10)} -{rng.randint(23,45)}",
            "none",
            INK,
            0.7,
            opacity=".55",
        )
    s += path("M92 166L94 141L125 128 138 157 133 174 111 195Z", skin, INK, 1.6) + path(
        "M94 146Q112 160 131 142L128 156 101 170 93 164Z", "#79523e", "none"
    )
    s += path(
        "M86 166L100 174 111 191 126 168 137 157 144 166 113 205 97 188Z",
        "#e3d4b0",
        INK,
        1.5,
    )
    for j in range(8):
        s += circle(88 + j * 2.9, 180 + j * 4, 1.35, GOLD)
    # Three-quarter head carved into shadow, midtone and warm illuminated planes.
    width = [1, 0.98, 0.90, 1.04, 0.97, 1.03, 1.04, 0.95, 0.93, 0.91, 1.08, 0.97][n]
    face = path(
        "M72 115Q58 91 74 66Q85 45 115 45Q145 43 155 68Q157 86 149 99L151 119Q149 130 139 139Q129 157 113 160Q95 158 85 145L75 142Z",
        hair,
        INK,
        2,
    )
    face += path(
        "M78 104Q75 90 87 76Q96 63 108 60Q130 58 145 72Q154 82 150 102L156 114 149 120Q147 139 132 151Q119 163 106 155Q92 147 86 133Q74 135 70 121Q66 106 78 104Z",
        skin,
        INK,
        1.8,
    )
    face += path(
        "M88 91Q98 69 113 65Q130 61 143 74L148 89 138 91 130 96 120 91Q101 87 88 95ZM101 112Q106 105 121 105L128 111 120 122 111 128 101 126ZM133 122Q137 124 146 119Q144 132 137 133L130 129ZM122 144L137 139Q131 150 120 154L112 151Z",
        lit,
        "none",
    )
    face += path(
        "M80 106Q70 102 74 116Q74 126 83 126Q81 122 78 120L83 116Q83 109 77 111M127 96Q127 102 125 109L121 118Q122 122 128 121L131 119M131 118Q136 118 137 121",
        "none",
        INK,
        1.3,
    )
    face += path(
        "M86 97Q97 87 116 95L119 98Q103 95 91 100ZM132 94Q140 87 149 91L149 94Q139 91 133 97Z",
        hair,
        "none",
    )
    eyes = ""
    for x, y, w in [(103, 102, 13), (141, 100, 8.5)]:
        eyes += group(
            path(f"M{-w} 1Q-3 -7 {w} -1Q1 5 {-w} 1Z", "#e5d7b6", INK, 1.2)
            + circle(2, -0.4, 2.8, INK)
            + circle(2.6, -1.7, 0.7, "#f2dfb6"),
            f"translate({x} {y})",
        )
    face += '<g class="lids">' + eyes + "</g>"
    face += path("M91 107Q101 111 111 106M137 105Q143 107 147 103", "none", INK, 0.65)
    face += (
        '<g class="speech">'
        + path(
            "M113 134Q119 131 122 132L126 131Q132 132 136 131Q127 139 119 138Z",
            "#a46757",
            INK,
            0.8,
        )
        + path("M114 134Q127 135 135 132", "none", INK, 0.95)
        + "</g>"
    )
    for j in range(10):
        x = 87 + j * 0.75
        y = 121 + j * 2.25
        face += path(f"M{x} {y}q1.6 3.2 4.7 5.2", "none", "#78543f", 0.75)
    # Distinct swept hairlocks or braided sidelocks and beards.
    if n in [1, 5, 6, 10]:
        face += path(
            "M85 117Q91 132 105 140Q119 147 137 136L144 132Q140 151 124 163L111 166Q94 155 87 140Z",
            hair,
            INK,
            1.2,
        )
        face += path(
            "M102 135Q114 125 123 130L130 129 139 127Q137 133 129 135L121 133 113 137Z",
            hair,
            INK,
            0.8,
        )
        for j in range(12):
            face += path(
                f"M{92+j*3.4} {139+3*math.sin(j/2):.1f}q2 6 0 10",
                "none",
                "#b8a482",
                0.75,
            )
    if n not in [2, 7, 11]:
        for j in range(12):
            x = 76 + j * 4.8
            face += path(f"M{x} {88-j*1.4:.1f}q-3 -11 13 -22", "none", hair, 2.1)
    else:
        face += circle(80, 131, 3.5, GOLD, INK, 1)
    face += hat(style, cloth, trim, hair)
    s += group(face, f"translate({113*(1-width):.2f} {n%3-1}) scale({width} 1)")
    s += obj(tool, trim) + circle(112, 201, 4.8, trim, INK) + star(112, 201, 3)
    return svg(240, 256, '<g class="bust">' + s + "</g>", (768, 819))


def raster(content, w, h, target):
    # ImageMagick via librsvg's Inkscape delegate, then deterministic paper grain.
    with tempfile.TemporaryDirectory() as temp:
        f = Path(temp) / "source.svg"
        f.write_text(content)
        png = Path(temp) / "plate.png"
        subprocess.run(
            [
                "inkscape",
                str(f),
                "--export-filename=" + str(png),
                f"--export-width={w}",
                f"--export-height={h}",
            ],
            check=True,
            capture_output=True,
        )
        im = np.asarray(Image.open(png).convert("RGB")).astype(float)
        rng = np.random.default_rng(451)
        broad = Image.fromarray(
            rng.integers(10, 245, (h // 24, w // 24), dtype=np.uint8)
        ).resize((w, h), Image.Resampling.BICUBIC)
        noise = (np.asarray(broad).astype(float) - 127) * 0.049 + rng.normal(
            0, 2.5, (h, w)
        )
        Image.fromarray(np.uint8(np.clip(im + noise[:, :, None], 0, 255))).save(
            target, quality=83, method=5
        )


def export_cast():
    """Bake the permanent ink as an image. Register the two small moving layers separately."""
    from xml.etree import ElementTree as ET

    ET.register_namespace("", "http://www.w3.org/2000/svg")
    directory = ART / "cast"
    directory.mkdir(exist_ok=True)
    symbols = []
    for n, data in enumerate(CAST_DATA):
        name = data[0]
        master = portrait(n, data)
        (CAST / (name + ".svg")).write_text(master)
        drawing = ET.fromstring(master)
        parents = {child: parent for parent in drawing.iter() for child in parent}
        # Regalia painted over an eye or mouth in the master must still occlude its moving ink.
        _, _, _, hair, cloth, trim, style, _ = data
        regalia = ET.fromstring("<g>" + hat(style, cloth, trim, hair) + "</g>")
        for mark in regalia.iter():
            for attr in ["fill", "stroke"]:
                if attr in mark.attrib and mark.get(attr) != "none":
                    mark.set(attr, "black")
        mask = f'<mask id="{name}-regalia" maskUnits="userSpaceOnUse" x="0" y="0" width="240" height="256"><rect width="240" height="256" fill="white"/>{ET.tostring(regalia, encoding="unicode")}</mask>'
        symbols.append(mask)
        for layer in ["lids", "speech"]:
            pose = next(node for node in drawing.iter() if node.get("class") == layer)
            parent = parents[pose]
            parent.remove(pose)
            details = f'<g mask="url(#{name}-regalia)">{ET.tostring(pose, encoding="unicode")}</g>'
            while parent is not drawing:
                if parent.get("transform"):
                    details = group(details, parent.get("transform"))
                parent = parents[parent]
            symbols.append(
                f'<symbol id="{name}-{layer}" viewBox="0 0 240 256">{details}</symbol>'
            )
        (directory / (name + ".svg")).write_text(
            ET.tostring(drawing, encoding="unicode")
        )
    (directory / "expressions.svg").write_text(svg(240, 256, "".join(symbols)))


if __name__ == "__main__":
    ART.mkdir(exist_ok=True, parents=True)
    CAST.mkdir(exist_ok=True, parents=True)
    export_cast()
    for i in range(4):
        (ART / f"crest-{i}.svg").write_text(svg(32, 32, shield(i)))
    for i in range(6):
        raster(svg(640, 360, scene(i)), 1920, 1080, ART / f"court-{i}.webp")
    raster(svg(480, 360, cover()), 960, 720, ART / "frontispiece.webp")
    strip = (
        path("M0 0H480V150H0Z", "#283f41", "none")
        + group(cover(), "translate(102 -28) scale(.575)")
        + sprig(92, 140, 1.05)
        + sprig(40, 132, 0.72)
        + group(
            sprig(92, 140, 1.05) + sprig(40, 132, 0.72), "translate(480 0) scale(-1 1)"
        )
        + path("M5 5H475V145H5Z", "none", GOLD, 0.9)
    )
    raster(svg(480, 150, strip), 960, 300, ART / "frontispiece-short.webp")
    (ART / "crown.svg").write_text(svg(116, 76, group(crown(), "translate(58 49)")))
    border = path("M2 2H94V94H2ZM6 6H90V90H6Z", "none", "#b09462", 0.9)
    for x, y, a in [(6, 6, 0), (90, 6, 90), (90, 90, 180), (6, 90, 270)]:
        border += group(
            path("M0 12L4 5 12 0 7 0 0 7Z", "#99784d", "none"),
            f"translate({x} {y}) rotate({a})",
        )
    (ART / "paper-border.svg").write_text(svg(96, 96, border))
    icon = path("M0 0H512V512H0Z", "#283f41", "none") + group(
        path(
            "M-150 -145Q-78 -133 0 -165Q74 -133 150 -145V0Q148 102 0 170Q-147 104 -150 0Z",
            "#9a5743",
            GOLD,
            4,
        )
        + group(crown(), "translate(0 10) scale(2.45)")
        + star(0, 95, 13),
        "translate(256 258)",
    )
    (ROOT / "public/icon.svg").write_text(svg(512, 512, icon))
    subprocess.run(["node", "scripts/icons.mjs"], cwd=ROOT, check=True)
