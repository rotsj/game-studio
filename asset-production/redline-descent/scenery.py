"""Paint six service levels in depth planes. Left atlas half is distant machinery.
Right half is a keyed, transparent foreground containing the rail, stanchions and cable."""

from PIL import Image, ImageDraw, ImageFilter
import numpy as np
import random, math
from pathlib import Path
from figures import *

palettes = [
    ((31, 70, 69), (148, 109, 66), (222, 157, 83)),
    ((31, 59, 80), (109, 125, 124), (122, 195, 206)),
    ((71, 58, 68), (155, 103, 87), (234, 150, 99)),
    ((57, 68, 43), (155, 126, 60), (218, 189, 90)),
    ((45, 56, 71), (131, 119, 150), (184, 170, 215)),
    ((81, 43, 37), (154, 74, 47), (248, 139, 65)),
]


def rgb(c, mult=1, add=0):
    return tuple(max(0, min(255, round(p * mult + add))) for p in c)


def draw_level(n, folder):
    rng = random.Random(3109 + n)
    ocean, metal, glow = palettes[n]
    y, x = np.mgrid[:1024, :1024]
    f = np.exp(-((x - 280) ** 2 / 340000 + (y - 275) ** 2 / 540000))
    bg = np.array(ocean)[None, None, :] * (0.48 + f[:, :, None] * 0.8)
    im = Image.fromarray(np.uint8(bg), "RGB")
    d = ImageDraw.Draw(im)

    def poly(pts, c):
        d.polygon(pts, fill=c)

    def line(pts, c, w):
        d.line(pts, fill=c, width=w, joint="curve")

    def box(b, c):
        d.rectangle(b, fill=c)

    def circle(a, b, r, c, o=None, w=1):
        d.ellipse((a - r, b - r, a + r, b + r), fill=c, outline=o, width=w)

    def girder(a, b, w, tint):
        x1, y1 = a
        x2, y2 = b
        line([a, b], rgb(tint, 0.19), w + 5)
        line([(x1 - 2, y1 - 3), (x2 - 2, y2 - 3)], rgb(tint, 0.62), w)
        line([(x1 - 2, y1 - 3), (x2 - 2, y2 - 3)], rgb(tint, 0.32), max(2, w - 5))

    def pipe(xx, y0, y1, width, tint):
        for i in range(width):
            l = (
                0.16
                + 0.54 * math.exp(-(((i / width - 0.28) / 0.25) ** 2))
                + 0.18 * math.exp(-(((i / width - 0.88) / 0.06) ** 2))
            )
            line([(xx + i, y0), (xx + i, y1)], rgb(tint, l), 1)
        for yy in range(y0 + 34, y1, 109):
            box((xx - 2, yy, xx + width + 1, yy + 7), rgb(tint, 0.36))
            line([(xx, yy), (xx + width, yy)], rgb(tint, 0.72), 2)

    # Back wall clad in discoloured firebrick and inset lamp windows
    for yy in range(-10, 1024, 44):
        for xx in range(-130 + (yy // 44 % 2) * 62, 1024, 124):
            box((xx, yy, xx + 120, yy + 39), rgb(ocean, rng.uniform(0.49, 0.85)))
            line([(xx + 4, yy + 1), (xx + 118, yy + 1)], rgb(ocean, 0.9), 1)
    for i in range(14):
        px = rng.randrange(1024)
        pipe(px, -100, 1100, rng.randrange(8, 29), ocean)
    # Major silhouette of each backlit mine machine.
    cx = [320, 670, 255, 620, 340, 540][n]
    cy = [295, 350, 380, 410, 330, 430][n]
    if n in [0, 1, 4]:
        radius = [183, 237, 0, 0, 196, 0][n]
        for factor, col in [
            (1.15, 0.22),
            (1.11, 0.76),
            (1.08, 0.32),
            (1, 0.85),
            (0.96, 0.27),
            (0.9, 0.2),
        ]:
            circle(cx, cy, int(radius * factor), rgb(metal, col))
        for a in range(0, 360, 15):
            th = math.radians(a)
            circle(
                cx + 1.04 * radius * math.cos(th),
                cy + 1.04 * radius * math.sin(th),
                4,
                rgb(metal, 0.72),
            )
        for j in range(6 if n == 1 else 10):
            a = 2 * math.pi * j / (6 if n == 1 else 10)

            def pt(rad, off):
                return (
                    cx + radius * rad * math.cos(a + off),
                    cy + radius * rad * math.sin(a + off),
                )

            poly(
                [pt(0.14, 0.08), pt(0.86, 0.06), pt(0.91, 0.34), pt(0.6, 0.42), pt(0.19, 0.42)],
                rgb(metal, 0.67),
            )
            line([pt(0.14, 0.08), pt(0.86, 0.06)], rgb(metal, 0.95), 4)
        circle(cx, cy, radius * 0.21, rgb(metal, 0.8), rgb(metal, 0.22), 6)
        if n == 4:
            for i in range(-2, 3):
                girder((cx + i * 60, cy - 150), (cx + i * 60, cy + 151), 18, metal)
    elif n == 2:
        for i in range(9):
            xx = 80 + i * 67
            top = 155 + abs(i - 4) * 12
            bot = top + rng.randrange(145, 280)
            poly(
                [
                    (xx, top),
                    (xx + 36, top + 3),
                    (xx + 55, bot - 40),
                    (xx + 43, bot),
                    (xx + 16, bot - 20),
                ],
                rgb(metal, 0.68),
            )
            line([(xx + 3, top), (xx + 18, bot - 23)], rgb(glow, 0.85), 4)
        girder((0, 135), (780, 135), 31, metal)
    elif n == 3:
        for row in range(4):
            for col in range(5):
                hx = cx - 245 + col * 94 + row % 2 * 47
                hy = cy - 150 + row * 83
                points = [
                    (
                        hx + 55 * math.cos(i * math.pi / 3 + 0.5),
                        hy + 55 * math.sin(i * math.pi / 3 + 0.5),
                    )
                    for i in range(6)
                ]
                poly(points, rgb(metal, 0.32))
                line(points + [points[0]], rgb(metal, 0.72), 6)
                circle(hx, hy, 14, rgb(glow, 0.64))
    else:
        for j in range(4):
            xx = 150 + j * 174
            pipe(xx, -80, cy - 69, 70, metal)
            poly(
                [
                    (xx - 23, cy - 82),
                    (xx + 88, cy - 82),
                    (xx + 102, cy + 13),
                    (xx + 74, cy + 49),
                    (xx + 64, cy + 114),
                    (xx + 38, cy + 129),
                    (xx + 20, cy + 91),
                    (xx - 20, cy + 35),
                ],
                rgb(metal, 0.67),
            )
            for k in range(4):
                box((xx + k * 20 - 10, cy - 37, xx + k * 20 - 3, cy + 5), rgb(glow, 0.92))
    for yy in [117, 549, 861]:
        # Catwalk trusses and low-level lamplight.
        girder((-20, yy + 30), (1040, yy + 30), 16, metal)
        line([(0, yy - 11), (1024, yy - 11)], rgb(metal, 0.68), 5)
        for xx in range(-33, 1025, 68):
            line([(xx, yy - 12), (xx, yy + 23)], rgb(metal, 0.51), 4)
            line([(xx, yy + 43), (xx + 52, yy + 75), (xx + 80, yy + 43)], rgb(metal, 0.43), 5)
        for xx in [123, 769]:
            box((xx, yy + 37, xx + 39, yy + 44), rgb(glow, 0.76))
    # Cold backlight and settling oxide in the air; avoid baking noise in transparent pixels.
    a = np.asarray(im).astype(float)
    prng = np.random.default_rng(92 + n)
    fog = (
        Image.fromarray(np.uint8(prng.uniform(0, 255, (22, 22))))
        .resize((1024, 1024), Image.Resampling.BICUBIC)
        .filter(ImageFilter.GaussianBlur(12))
    )
    mist = np.asarray(fog)[:, :, None] / 255
    a += mist * rgb(ocean, 0.24)
    beam = np.exp(-(((x - 230 - y * 0.23) / 145) ** 2)) * np.exp(-y / 790)
    a += beam[:, :, None] * np.array(glow) * 0.13
    a += prng.normal(0, 1.8, (1024, 1024, 1))
    a *= 0.69
    im = Image.fromarray(np.uint8(np.clip(a, 0, 255)))
    # Foreground riveted retaining walls with side-mounted pressure pipes.
    fg = Image.new("RGBA", (1024, 1024))
    d = ImageDraw.Draw(fg)
    for mirror in [False, True]:

        def flip(xx):
            return 1023 - xx if mirror else xx

        def rail_rect(x1, y1, x2, y2, c):
            box((min(flip(x1), flip(x2)), y1, max(flip(x1), flip(x2)), y2), c)

        for by in range(-50, 1025, 194):
            wid = rng.randint(95, 135)
            points = [
                (flip(0), by),
                (flip(wid - 12), by),
                (flip(wid), by + 17),
                (flip(wid - 3), by + 161),
                (flip(wid - 25), by + 191),
                (flip(0), by + 191),
            ]
            poly(points, rgb(metal, 0.50))
            line(points[1:5], rgb(metal, 0.84), 4)
            rail_rect(8, by + 9, wid - 24, by + 51, rgb(ocean, 0.33))
            for k in range(6):
                rail_rect(14, by + 13 + k * 6, wid - 28, by + 16 + k * 6, rgb(metal, 0.61))
            for k in range(110):
                px = rng.randint(8, wid - 16)
                py = rng.randint(by + 62, by + 176)
                line(
                    [(flip(px), py), (flip(px + rng.randrange(1, 9)), py - 1)],
                    rgb(metal, rng.uniform(0.28, 0.65)),
                    rng.randint(1, 2),
                )
            for px, py in [(12, by + 5), (wid - 10, by + 45), (wid - 17, by + 156), (12, by + 177)]:
                circle(flip(px), py, 4, rgb(metal, 0.24))
                circle(flip(px) - 1, py - 1, 2, rgb(metal, 1.1))
        pipe(24 if not mirror else 1000 - 35, -80, 1110, 26, metal)
        for off in [148, 154, 168]:
            pts = [(flip(off + 12 * math.sin(1.8 * j + off)), j * 95) for j in range(-1, 13)]
            line(pts, rgb(ocean, 0.31), 6 if off == 154 else 3)
        for yy in [90, 497, 908]:
            xx = 161
            girder((flip(81), yy - 16), (flip(xx), yy), 14, metal)
            rail_rect(xx - 16, yy - 8, xx + 15, yy + 10, rgb(metal, 0.36))
            rail_rect(xx - 9, yy - 5, xx + 10, yy + 2, glow)
    atlas = Image.new("RGBA", (2048, 1024))
    atlas.paste(im, (0, 0))
    atlas.paste(fg, (1024, 0))
    atlas.save(folder / f"level-{n}.webp", quality=78, method=5)
    return im, fg
