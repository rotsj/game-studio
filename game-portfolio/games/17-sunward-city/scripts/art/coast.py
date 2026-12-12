"""Pigment, shore atlas, charter sheets and letterpress symbols. No imported artwork."""

from pathlib import Path
import math
import random
import numpy as np
from PIL import Image, ImageDraw, ImageColor

OUT = Path(__file__).resolve().parents[2] / "public" / "coast"
R = random.Random(63217)


def color(value):
    return np.array(ImageColor.getrgb(value))


def grain(im, seed=17, amount=1.5):
    pixels = np.array(im.convert("RGB")).astype(float)
    noise = np.random.default_rng(seed).normal(0, amount, (*pixels.shape[:2], 1))
    return Image.fromarray((pixels + noise).clip(0, 255).astype("uint8"))


def panorama():
    w, h = 1440, 840
    horizon = 331
    im = Image.new("RGB", (w, h))
    d = ImageDraw.Draw(im)
    for y in range(h):
        c1, c2, t = (
            ("#91b5ae", "#f3d9a0", y / horizon)
            if y < horizon
            else ("#80b4a9", "#246d72", (y - horizon) / (h - horizon))
        )
        rgb = tuple((color(c1) * (1 - t) + color(c2) * t).astype(int))
        d.line((0, y, w, y), fill=rgb)
    d.ellipse((970, 62, 1102, 194), fill="#f8dd97")
    for _ in range(34):
        x = R.randrange(w)
        y = R.randrange(24, 240)
        width = R.randrange(18, 115)
        d.polygon(
            [
                (x, y),
                (x + width * 0.42, y - 3),
                (x + width * 0.78, y - 2),
                (x + width, y),
                (x + width * 0.42, y + 2),
            ],
            fill="#d5ccab",
        )

    def land(points, base, shade, ridges):
        d.polygon(
            points + [points[-1][:1] + (horizon + 5,), (points[0][0], horizon + 5)],
            fill=base,
        )
        for i in ridges:
            x, y = points[i]
            d.polygon(
                [
                    (x, y),
                    (x - 26, y + 26),
                    (x - 57, horizon),
                    (x + 16, horizon),
                    (x + 29, y + 43),
                ],
                fill=shade,
            )

    land(
        [
            (-60, 271),
            (30, 251),
            (93, 260),
            (188, 208),
            (254, 197),
            (335, 235),
            (399, 226),
            (468, 253),
            (543, 266),
            (599, 299),
            (715, 319),
            (801, 331),
        ],
        "#90aa9b",
        "#9bb3a0",
        [2, 4, 6, 8],
    )
    land(
        [
            (855, 329),
            (912, 309),
            (985, 292),
            (1036, 274),
            (1126, 281),
            (1207, 243),
            (1300, 229),
            (1364, 253),
            (1470, 224),
        ],
        "#aab7a0",
        "#bcc1a0",
        [2, 4, 6],
    )
    land(
        [
            (-40, 188),
            (64, 205),
            (124, 241),
            (160, 244),
            (238, 271),
            (291, 280),
            (333, 303),
            (429, 315),
            (521, 329),
        ],
        "#718e77",
        "#81997c",
        [1, 3, 5, 7],
    )
    for _ in range(850):
        y = R.randrange(horizon + 3, h)
        x = R.randrange(w)
        depth = (y - horizon) / (h - horizon)
        width = R.uniform(4, 21) * (1 + depth * 2.7)
        alpha = R.uniform(0.04, 0.21)
        col = tuple(
            (
                np.array(im.getpixel((x, y))) * (1 - alpha) + color("#f4e3b2") * alpha
            ).astype(int)
        )
        d.polygon(
            [
                (x, y),
                (x + width * 0.68, y - 1),
                (x + width, y),
                (x + width * 0.3, y + 1 + int(depth)),
            ],
            fill=col,
        )
    # Quayside village climbing the headland, each facade fitted to its slope.
    for j in range(95):
        x = R.randint(5, 445)
        top = 195 + x * 0.29
        y = R.uniform(top + 12, 322) if top < 308 else 322
        ww = R.randint(5, 16)
        hh = R.randint(6, 17)
        d.polygon(
            [(x, y), (x + ww, y), (x + ww, y - hh), (x, y - hh)],
            fill=R.choice(["#f0d7a4", "#dcc293", "#e7c68e"]),
        )
        d.polygon(
            [
                (x + ww, y),
                (x + ww + ww * 0.4, y - 2),
                (x + ww + ww * 0.4, y - hh - 2),
                (x + ww, y - hh),
            ],
            fill="#b5aa88",
        )
        d.polygon(
            [(x - 2, y - hh), (x + ww * 0.43, y - hh - 5), (x + ww + 2, y - hh)],
            fill="#b96b4e",
        )
        if ww > 8:
            d.rectangle((x + 3, y - hh + 3, x + 4, y - hh + 5), fill="#6d8379")
    for x in range(2, 440, 13):
        y = int(202 + x * 0.27 + R.randrange(10))
        height = R.randrange(10, 25)
        d.polygon(
            [(x, y), (x - 3, y - 3), (x, y - height), (x + 3, y - 4)], fill="#54765e"
        )
    # A distant beacon with two galleries.
    x, y = 321, 295
    d.polygon(
        [(x - 6, y), (x - 4, y - 34), (x + 4, y - 34), (x + 7, y)], fill="#f5dfb2"
    )
    d.rectangle((x - 5, y - 37, x + 5, y - 32), fill="#677d72")
    d.polygon([(x - 7, y - 37), (x, y - 45), (x + 7, y - 37)], fill="#ae684b")

    def boat(x, y, s):
        pts = lambda coords: [(x + a * s, y + b * s) for a, b in coords]
        d.polygon(pts([(-22, 0), (24, -1), (15, 5), (-15, 5)]), fill="#8c6750")
        d.line(pts([(2, 1), (2, -39)]), fill="#736f57", width=max(1, int(s)))
        d.polygon(pts([(0, -36), (-18, -4), (0, -5)]), fill="#e8a579")
        d.polygon(pts([(5, -29), (20, -4), (5, -4)]), fill="#f7e9be")
        d.line(pts([(-23, 7), (20, 7)]), fill="#96bdb0", width=max(1, int(s)))

    for x, y, s in [
        (875, 380, 0.55),
        (1289, 465, 1.35),
        (135, 538, 0.88),
        (564, 345, 0.34),
        (1127, 686, 0.73),
    ]:
        boat(x, y, s)
    for x, y, s in [(857, 156, 1), (879, 148, 0.65), (923, 172, 0.83), (680, 235, 0.5)]:
        d.line(
            [
                (x - 8 * s, y - 1 * s),
                (x - 3 * s, y),
                (x, y + 3 * s),
                (x + 5 * s, y - 1 * s),
                (x + 10 * s, y - 2 * s),
            ],
            fill="#728a7c",
            width=2,
        )
    # A higher horizon keeps the playable island below the distant shoreline.
    harbor = Image.new("RGB", (1024, 1024))
    # Keep the solar disc, boats and distant architecture in proportion in the tall map plate.
    map_print = im.copy()
    fill = ImageDraw.Draw(map_print)
    for y in range(160, 198):
        fill.line((969, y, 1104, y), fill=im.getpixel((951, y)))
    sky = map_print.crop((0, 160, w, horizon + 6)).resize(
        (1024, 127), Image.Resampling.LANCZOS
    )
    harbor.paste(sky, (0, 0))
    sea = Image.new("RGB", (1024, 897))
    sea_draw = ImageDraw.Draw(sea)
    for yy in range(897):
        u = yy / 896
        sea_draw.line(
            (0, yy, 1024, yy),
            fill=tuple((color("#80b4a9") * (1 - u) + color("#397b7c") * u).astype(int)),
        )
    for _ in range(1800):
        xx = R.randrange(1024)
        yy = R.randrange(897)
        width = R.randrange(4, 22)
        col = tuple(
            (np.array(sea.getpixel((xx, yy))) + R.randrange(3, 14))
            .clip(0, 255)
            .astype(int)
        )
        sea_draw.line(
            [(xx, yy), (xx + width * 0.48, yy + 1), (xx + width, yy - 1)],
            fill=col,
            width=1,
        )
    harbor.paste(sea, (0, 127))
    previous = d
    d = ImageDraw.Draw(harbor)
    d.ellipse((748, 12, 803, 67), fill="#f8d990")
    for xx, yy, ss in [(69, 180, 0.49), (916, 329, 0.98), (745, 775, 0.62)]:
        boat(xx, yy, ss)
    d = previous
    grain(harbor).save(OUT / "riviera.webp", quality=90)
    # Menu print includes a larger, close foreground promontory.
    d.polygon(
        [
            (0, 508),
            (101, 552),
            (181, 568),
            (239, 610),
            (319, 624),
            (442, 680),
            (533, 730),
            (635, 746),
            (745, 840),
            (0, 840),
        ],
        fill="#a6906e",
    )
    d.polygon(
        [
            (0, 494),
            (105, 534),
            (184, 557),
            (259, 600),
            (315, 609),
            (402, 650),
            (465, 677),
            (402, 683),
            (313, 644),
            (227, 625),
            (167, 591),
            (80, 577),
            (0, 550),
        ],
        fill="#76885d",
    )
    for j in range(29):
        x = R.randint(-30, 330)
        y = 510 + x * 0.39 + R.randrange(30)
        ww = R.randint(21, 62)
        hh = R.randint(20, 49)
        side = ww * 0.3
        d.polygon(
            [(x, y), (x + ww, y + 3), (x + ww, y - hh), (x, y - hh - 3)], fill="#efcd93"
        )
        d.polygon(
            [
                (x + ww, y + 3),
                (x + ww + side, y - side / 2),
                (x + ww + side, y - hh - side / 2),
                (x + ww, y - hh),
            ],
            fill="#c49571",
        )
        d.polygon(
            [
                (x - 3, y - hh - 3),
                (x + ww * 0.25, y - hh - 16),
                (x + ww + side + 2, y - hh - side / 2),
                (x + ww, y - hh + 1),
            ],
            fill="#b56648",
        )
        for q in [0.2, 0.65]:
            d.rectangle(
                (x + ww * q, y - hh * 0.7, x + ww * q + 4, y - hh * 0.4), fill="#477471"
            )
    for x, y, hc in [
        (32, 567, 206),
        (55, 552, 144),
        (12, 576, 170),
        (278, 625, 92),
        (301, 628, 118),
        (405, 679, 60),
    ]:
        d.polygon(
            [
                (x - 3, y),
                (x - 3, y - 20),
                (x - hc * 0.08, y - hc * 0.22),
                (x - hc * 0.061, y - hc * 0.67),
                (x, y - hc),
                (x + hc * 0.06, y - hc * 0.58),
                (x + hc * 0.085, y - hc * 0.28),
                (x + 4, y - 18),
                (x + 3, y),
            ],
            fill="#3d6559",
        )
    grain(im, 987, 2).save(OUT / "harbor-print.webp", quality=90)


def surfaces():
    palette = ["#acc18b", "#60a6a4", "#abab92", "#93b399", "#cc9872", "#dfca98"]
    for i, base in enumerate(palette):
        im = Image.new("RGB", (512, 512), base)
        d = ImageDraw.Draw(im)
        for _ in range(235):
            x = R.randrange(512)
            y = R.randrange(512)
            w = R.randrange(4, 35)
            n = R.randrange(-14, 14)
            col = tuple((color(base) + n).clip(0, 255).astype(int))
            if i == 1:
                d.line(
                    [(x, y), (x + w * 0.48, y + 2), (x + w, y - 2)], fill=col, width=3
                )
            elif i == 2 or i == 4:
                d.polygon(
                    [(x, y), (x + w, y - 4), (x + w + 8, y), (x + 4, y + 4)], fill=col
                )
            elif i == 5:
                d.arc((x, y, x + w * 2, y + 7), 1, 155, fill=col, width=2)
            else:
                d.line(
                    [(x, y), (x + 2, y - 6), (x + 3, y - 1), (x + 7, y - 5)],
                    fill=col,
                    width=2,
                )
        # Make the ground legible from a whole-board distance, including low contrast furrows and sea foam.
        if i in (0, 3):
            for _ in range(13):
                x = R.randrange(500)
                y = R.randrange(510)
                length = R.randrange(16, 54)
                d.arc(
                    (x, y, x + length, y + 12),
                    182,
                    332,
                    fill=tuple((color(base) - 16).astype(int)),
                    width=5,
                )
        if i == 1:
            for j in range(7):
                x = R.randrange(380)
                y = 24 + j * 70
                d.line(
                    [(x, y), (x + 40, y + 4), (x + 89, y - 1)], fill="#9cc2b6", width=5
                )
        grain(im, i).save(OUT / f"terrain-{i}.webp", quality=87)
    for family in range(6):
        im = Image.new("RGB", (512, 512), "#e9dfc4")
        d = ImageDraw.Draw(im)
        for depth in range(13):
            line = [
                (
                    x,
                    180
                    + 31 * math.sin(x / 90 + family)
                    + 38 * math.cos(x / 174 + family * 2)
                    + depth * 7
                    + math.sin(x / 53 + depth / 10) * 12,
                )
                for x in range(-2, 515, 3)
            ]
            d.line(line, fill="#c4b998" if depth < 2 else "#d3c8ac", width=2)
        d.rectangle((9, 9, 502, 502), outline="#a89f83", width=2)
        for j in range(16, 499, 16):
            d.line((j, 10, j, 14 + (j % 32 == 0) * 3), fill="#a89f83")
        grain(im, family).save(OUT / f"charter-{family}.webp", quality=82)


SIGNS = {
    "road": "M8 25l5-18m6 0 5 18m-8-4 1-4m1-4 1-4",
    "water": "M16 4q-9 10-9 15a9 9 0 0018 0q0-5-9-15z",
    "power": "M18 3L7 18h8l-1 10 12-16h-9z",
    "food": "M9 26L23 7m-6 10q-8 0-7-8 7 0 7 8zm2-3q0-7 7-8 1 7-7 8z",
    "pollution": "M5 23h21m-18-5q-5-6 2-7-2-9 6-7 4 0 4 6 8-2 7 5",
    "home": "M5 15l11-9 11 9m-19-2v13h16V13m-10 13v-8h5v8",
    "clinic": "M13 5h6v8h8v6h-8v8h-6v-8H5v-6h8z",
    "wind": "M16 16l-8-8q7-5 8 8zm0 0 12-2q0 8-12 2zm0 0-3 13q-7-3 3-13z",
    "tourism": "M5 21q11 6 22 0l-4 6H9zm11-2V4l8 13h-8",
    "fire": "M16 3q2 8 6 10l2-4q8 17-8 19Q3 27 7 15l4 4z",
    "shield": "M6 8l10-4 10 4v9q-2 8-10 12-8-4-10-12z",
    "budget": "M5 10l11-6 11 6zm3 3v10m8-10v10m8-10v10M5 26h22",
    "sun": "M11 16a5 5 0 1010 0 5 5 0 10-10 0m5-13v5m0 16v5M3 16h5m16 0h5M6 6l4 4m12 12 4 4m-20 0 4-4M22 10l4-4",
    "select": "M4 13V4h9m6 0h9v9m0 6v9h-9m-6 0H4v-9",
    "invalid": "M7 7l18 18M25 7L7 25",
}


def signs():
    for name, p in SIGNS.items():
        (OUT / f"{name}.svg").write_text(
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path d="{p}" fill="none" stroke="#285956" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>\n'
        )
    ids = [
        "sun",
        "pollution",
        "home",
        "clinic",
        "wind",
        "tourism",
        "fire",
        "water",
        "road",
        "food",
        "shield",
        "budget",
    ]
    for i, id in enumerate(ids):
        (OUT / f"seal-{i}.svg").write_text(
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M24 2l6 3 7 1 3 6 5 6-1 7 1 6-6 5-4 6-7 1-6 3-7-4-6-2-3-7-4-6 2-7 1-6 6-5 5-5z" fill="#b46e4e"/><circle cx="24" cy="24" r="15" fill="none" stroke="#f8dda5"/><path transform="translate(11 10) scale(.83)" d="{SIGNS[id]}" fill="none" stroke="#ffedbd" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>\n'
        )
    im = Image.new("RGBA", (256, 256))
    d = ImageDraw.Draw(im)
    for row in range(3):
        for frame in range(4):
            for j in range(12):
                x = frame * 64 + 32 + R.uniform(-1, 1) * (9 + 4 * frame)
                y = row * 64 + 38 - R.uniform(0, 9 + frame * 6)
                col = [
                    (218, 187, 145, 160),
                    (175, 218, 216, 195),
                    (255, 216, 134, 215),
                ][row]
                if row == 1:
                    d.line((x, y, x - 2, y + 8), fill=col, width=2)
                else:
                    d.ellipse((x - 2, y - 2, x + 2, y + 2), fill=col)
    im.save(OUT / "particles.webp", lossless=True)


if __name__ == "__main__":
    panorama()
    surfaces()
    signs()
