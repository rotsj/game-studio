"""Brass observatory, fittings, equipment sample cards and translucent water marks."""

from math import sin, cos, pi, sqrt
from PIL import Image, ImageDraw
from specimens import OUT, path, line, oval, render

copper = "#e09f3e"
paper = "#e2eef4"
dark = "#071622"
blue = "#0f273a"


def copperline(d, w=1):
    return line(d, w, copper)


def ship():
    body = []
    body.append(
        '<defs><linearGradient id="metal" x2=".82" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#e2eef4"/><stop offset=".18" stop-color="#e09f3e"/><stop offset=".5" stop-color="#9d7438"/><stop offset=".8" stop-color="#604d33"/><stop offset="1" stop-color="#0f273a"/></linearGradient><radialGradient id="glass" cx=".28" cy=".2" r=".88"><stop stop-color="#90a5ac"/><stop offset=".28" stop-color="#3d5664"/><stop offset=".8" stop-color="#0f273a"/><stop offset="1" stop-color="#071622"/></radialGradient><clipPath id="hull"><ellipse cx="153" cy="142" rx="79" ry="71"/></clipPath></defs>'
    )
    # Suspension cable, spliced eye and service basket.
    for i in range(3):
        body.append(copperline(f"M{144 + i * 3} -2 L{150 + i * 2} 51", 1.8))
    for y in range(0, 51, 5):
        body.append(copperline(f"M145 {y}l7 4", 0.8))
    body += [
        oval(153, 58, 7, 9, dark, copper, 4),
        path("M121 84 L135 70 141 66 H167 L174 70 189 84Z", "url(#metal)", dark, 2),
        path("M115 84 L190 83 198 88 191 94 H115 L109 88Z", "url(#metal)", dark, 2),
        oval(153, 142, 79, 71, "url(#metal)", copper, 2),
    ]
    # Meridians, lapped hull plate seams, hatch shading and rivets.
    shade = []
    for x in range(-65, 75, 18):
        shade.append(
            line(
                f"M{153 + x * 0.42} 68 Q{153 + x * 1.6} 138 {153 + x * 0.48} 217",
                1.2,
                dark,
            )
        )
    for y in [105, 148, 183]:
        shade.append(line(f"M68 {y} Q150 {y + 21} 237 {y - 2}", 2, dark))
    for i in range(90):
        x = 68 + i * 2.15
        shade.append(line(f"M{x} 167 l-18 25 m-4 5 l-10 15", 0.65, dark))
    for a in range(0, 360, 9):
        x = 153 + cos(a * pi / 180) * 73
        y = 142 + sin(a * pi / 180) * 64
        shade.append(oval(x, y, 1.65, 1.65, dark, copper, 0.75))
    body.append('<g clip-path="url(#hull)">' + "".join(shade) + "</g>")
    for x, y, r in [(176, 134, 37), (110, 134, 14)]:
        body += [
            oval(x, y, r + 3, r + 3, "url(#metal)", dark, 2),
            oval(x, y, r - 2, r - 2, dark, copper, 2),
            oval(x, y, r - 8, r - 8, "url(#glass)", copper, 1.5),
        ]
        for a in range(0, 360, 30):
            body.append(
                oval(
                    x + cos(a * pi / 180) * r,
                    y + sin(a * pi / 180) * r,
                    1.5,
                    1.5,
                    paper,
                    dark,
                    0.6,
                )
            )
        body.append(
            line(
                f"M{x - r * 0.47} {y + 1} q2 {-r * 0.54} {r * 0.52} {-r * 0.60}",
                1.5,
                paper,
            )
        )
    for y in [172, 180, 188]:
        body.append(path(f"M136 {y} q15 3 28 0 l-1 3 q-12 3 -27 0Z", dark, copper, 0.7))
    body.append(
        path(
            "M95 185 l7 1 -11 24 6 8 h111 l9 -5 -7 -23 6 -4 10 29 -15 10 H90 l-11 -9Z",
            "url(#metal)",
            dark,
            2,
        )
    )
    body += [
        path("M73 135 l-16 -4 -21 19 7 5 20 -13 11 4Z", "url(#metal)", dark, 1.6),
        path(
            "M65 138 Q44 131 43 114 Q61 117 64 132 Q82 149 76 161 Q65 155 63 139Z",
            "url(#metal)",
            dark,
            1.4,
        ),
        path("M225 138 L242 132 254 143 248 153 229 149Z", "url(#metal)", dark, 1.6),
        oval(249, 143, 4, 8, paper, copper, 2),
    ]
    # Open inspection panel below the lens: ribbed cable drum, pressure dial,
    # shaft and two illuminated copper pipes are visible beyond the cut skin.
    body.append(
        path("M165 177 Q187 178 215 160 L209 181 Q194 198 168 203Z", dark, copper, 2)
    )
    body.append(
        line(
            "M171 195 Q180 190 190 189 L202 174 M171 199 Q186 194 195 191 L207 173",
            1.2,
            copper,
        )
    )
    body += [
        oval(183, 185, 10, 6, "url(#metal)", dark, 1),
        oval(176, 185, 3, 6, blue, copper, 1),
    ]
    for j in range(5):
        body.append(line(f"M{179 + j * 2.7} 180 q-3 6 -1 10", 0.9, dark))
    body += [oval(201, 173, 4.5, 4.5, paper, dark, 0.8), line("M201 173l2 -3", 1, dark)]
    # Diving-lamp beam uses a soft light cone behind the forward cap.
    return "".join(body)


def gear(id):
    k = id // 6
    n = id % 6
    angle = 6 * n - 15
    pieces = []
    if k == 0:
        pieces += [
            oval(64, 20, 7, 8, blue, copper, 3),
            line(
                f"M64 29 V69 Q64 {106 + n} {87 + n} 93 Q102 82 92 {56 + n} l-6 15",
                6,
                copper,
            ),
        ]
        for i in range(5):
            pieces.append(line(f"M59 {32 + i * 4}l10 4", 1.8, paper))
        if n % 2:
            pieces.append(line(f"M64 63 Q44 106 31 73 l-1 -12 7 10", 3, copper))
        if n in [2, 4, 5]:
            pieces.append(line("M90 73l-9 -6", 3, copper))
    elif k == 1:
        for i in range(7):
            pieces.append(oval(63, 35 + i * 6, 27 + n, 10, blue, copper, 2))
            pieces.append(line(f"M{40 - n} {37 + i * 6} q19 8 41 1", 1, paper))
        pieces += [
            oval(63, 33, 31 + n, 10, blue, copper, 3),
            oval(63, 33, 11, 4, dark, paper, 1),
            copperline(f"M89 75 Q102 84 {86 - n} 96 T65 100", 2.4),
        ]
    else:
        pieces += [
            oval(63, 30, 10, 16, dark, copper, 3),
            path(f"M37 48 L48 33 H78 L90 48Z", "url(#metal)", copper, 2),
            path(f"M43 48 L{37 + n} 78 47 90 H81 L{89 - n} 78 83 48Z", blue, copper, 3),
            oval(63, 69, 11 + n, 16, paper, copper, 2),
            copperline("M47 48 l2 37 m28 -37 -1 37 M34 90 h57 l-10 6 H44Z", 3),
        ]
        for j in range(2 + n % 3):
            pieces.append(copperline(f"M{47 + j * 9} 49 l1 37", 1.7))
    return f'<g transform="rotate({angle} 64 64)">' + "".join(pieces) + "</g>"


def build():
    source = (
        '<svg xmlns="http://www.w3.org/2000/svg" width="330" height="250" viewBox="0 0 310 242">'
        + ship()
        + "</svg>"
    )
    (OUT / "bathysphere.svg").write_text(source)
    icon = (
        '<rect width="300" height="300" rx="54" fill="#071622"/>'
        + oval(150, 150, 129, 129, blue, copper, 3)
        + oval(150, 150, 118, 118, dark, copper, 1)
        + '<g transform="translate(22,39) scale(.83)">'
        + ship()
        + "</g>"
    )
    for size, name in [(192, "icon-192"), (512, "icon-512"), (180, "apple-touch-icon")]:
        render(icon, size, "0 0 300 300").save(OUT.parent / (name + ".png"))
    (OUT.parent / "icon.svg").write_text(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300">'
        + icon
        + "</svg>"
    )
    gearpage = Image.new("RGBA", (6 * 128, 3 * 128))
    for i in range(18):
        gearpage.paste(
            render(gear(i), 128, "0 0 128 128"), ((i % 6) * 128, (i // 6) * 128)
        )
    gearpage.save(OUT / "locker.webp", lossless=True)
    fx = Image.new("RGBA", (8 * 96, 96))
    d = ImageDraw.Draw(fx)
    for i in range(6):
        x = i * 96
        for n in range(6):
            cx = x + 17 + n * 10 + sin(n + i * 0.9) * 3
            cy = 81 - ((n * 19 + i * 3) % 68)
            r = 2 + (n % 3)
            d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=(226, 238, 244, 125))
            d.point((cx - r / 2, cy - r / 2), fill=(226, 238, 244, 220))
    for j in range(4):
        d.arc(
            (580 + j * 3, 15 + j * 6, 660, 73 - j * 4),
            100,
            260,
            fill=(226, 238, 244, 100 - j * 14),
            width=2,
        )
    d.line(
        [
            (680, 75),
            (703, 50),
            (698, 38),
            (712, 52),
            (724, 20),
            (731, 41),
            (742, 32),
            (737, 59),
            (752, 71),
        ],
        fill="#ff4d4d",
        width=4,
    )
    fx.save(OUT / "water.webp", lossless=True)
    mask = Image.new("RGBA", (256, 256))
    pixels = mask.load()
    for y in range(256):
        for x in range(256):
            pixels[x, y] = (
                226,
                238,
                244,
                round(
                    16
                    * max(0, 1 - sqrt(((x - 112) / 140) ** 2 + ((y - 124) / 150) ** 2))
                    ** 2
                ),
            )
    mask.save(OUT / "lamp.webp", lossless=True)


if __name__ == "__main__":
    build()
