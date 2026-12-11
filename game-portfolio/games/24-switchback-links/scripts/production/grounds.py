"""Original woodcut plates, tile sheets and registered sprites. Run from any directory."""

from pathlib import Path
import math, random, json, sys
import numpy as np
from PIL import Image, ImageDraw, ImageColor

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public/grounds"
OUT.mkdir(parents=True, exist_ok=True)
sys.path.insert(0, str(ROOT.parents[2] / "asset-production"))
from tools.art import svg, path

INK = "#183b30"
PAPER = "#f4efd9"
KINDS = ["fairway", "sand", "water", "ice", "bank", "wind"]
PALETTES = [
    ["#e8dcc1", "#e5a56d", "#889e83", "#568474", "#29614f", "#829e65", "#496f47"],
    ["#efdfc4", "#d89d65", "#b4a78a", "#9c8e62", "#686e53", "#bdad74", "#8e885e"],
    ["#e0e0c9", "#d7a277", "#83a8a0", "#487e76", "#285b52", "#7da895", "#408777"],
    ["#e6e8dc", "#e0b498", "#a3b7ae", "#77928e", "#466c67", "#c6d5c8", "#93afa4"],
    ["#e6d9b6", "#d7a16e", "#a89e85", "#7c8d72", "#4f675c", "#92976c", "#697d55"],
    ["#e6dfbd", "#e4a07b", "#91a598", "#688c82", "#356657", "#a5ab72", "#768e5d"],
]


def textured(im, seed, strength=2.7):
    a = np.asarray(im.convert("RGB")).astype(np.int16)
    grain = (
        np.random.default_rng(seed).normal(0, strength, a.shape[:2]).astype(np.int16)
    )
    return Image.fromarray(np.uint8(np.clip(a + grain[:, :, None], 0, 255)))


def landscape(kind, cover=False, panorama=False):
    k = KINDS.index(kind)
    R = random.Random(421 + k)
    W = 800 if cover or panorama else 512
    H = 460 if panorama else 1100 if cover else 512
    p = PALETTES[k]
    im = Image.new("RGB", (W, H), p[0])
    d = ImageDraw.Draw(im)

    def pt(x, y):
        return (round(W * x / 400), round(H * y / 410))

    def line(pts, col, w=1):
        d.line(
            [pt(*q) for q in pts],
            fill=col,
            width=max(1, round(W * w / 400)),
            joint="curve",
        )

    def area(pts, col):
        d.polygon([pt(*q) for q in pts], fill=col)

    def ellipse(a, b, c, e, col):
        d.ellipse([pt(a, b), pt(c, e)], fill=col)

    ellipse(254, 31, 310, 85, p[1])
    for i in range(72):
        u = R.uniform(-18, 400)
        v = R.uniform(14, 112)
        line([(u, v), (u + R.uniform(6, 41), v)], "#d2cab1", 0.5)
    # Ridges drawn as engraved peaks, with branching shaded faces.
    for layer, (y, amp, col, shade) in enumerate(
        [(125, 37, p[2], "#b5bba4"), (156, 52, p[3], p[2]), (197, 47, p[4], p[3])]
    ):
        xs = np.arange(-30, 441, 1)
        knots = [R.uniform(0.05, 1) for _ in range(23)]
        vals = [
            y
            - np.interp(x, np.linspace(-30, 440, 23), knots) * amp
            + 2 * math.sin(x * 0.38 + layer)
            for x in xs
        ]
        pts = list(zip(xs, vals))
        area(pts + [(440, 415), (-30, 415)], col)
        for j in range(0, len(xs), 4):
            x = xs[j]
            v = vals[j]
            tilt = R.uniform(-0.7, -0.18)
            length = R.uniform(7, 32)
            line(
                [
                    (x, v + 1),
                    (x + length * tilt, v + length * 0.7),
                    (x + length * tilt - 3, v + length),
                ],
                shade,
                0.65,
            )

    def pine(x, y, h, col):
        line([(x, y - h), (x, y)], col, 1.1)
        for n in range(1, 9):
            v = n / 9
            width = h * (0.12 + 0.11 * v) * v
            yy = y - h * (1 - v)
            area(
                [
                    (x, yy - h * 0.23),
                    (x + width, yy + 2),
                    (x + width * 0.45, yy),
                    (x + width * 0.27, yy + 2),
                    (x - width, yy + 3),
                    (x - width * 0.6, yy - 1),
                ],
                col,
            )

    for _ in range(86):
        x = R.uniform(-7, 407)
        y = 205 + 12 * math.sin(x * 0.016)
        pine(x, y, R.uniform(11, 35), p[4])

    def ridge(base, phase, slope):
        return [
            (
                x,
                base
                + 19 * math.sin(x * 0.011 + phase)
                + 10 * math.sin(x * 0.024 + phase)
                + slope * x,
            )
            for x in range(-4, 407, 2)
        ]

    for i, (v, c) in enumerate([(208, p[5]), (240, p[6]), (267, p[5]), (326, p[6])]):
        crest = ridge(v, i + k * 0.38, -0.033 + i * 0.02)
        area(crest + [(410, 415), (-4, 415)], c)
        for row in range(2, 33, 4):
            curve = [(x, y + row * (1 + 0.14 * math.sin(x * 0.023))) for x, y in crest]
            line(curve, p[4] if i % 2 == 0 else p[5], 0.65)
    # Original links pavilion, veranda, slate gable and mullioned windows.
    x = 126
    y = 194
    s = 1.14

    def house(pts, col):
        area([(x + u * s, y + v * s) for u, v in pts], col)

    def trim(a, b, col, w=0.8):
        line([(x + a[0] * s, y + a[1] * s), (x + b[0] * s, y + b[1] * s)], col, w)

    house([(0, -8), (73, -9), (91, 0), (19, 5)], p[4])
    house([(6, -35), (61, -33), (61, -7), (6, -8)], PAPER)
    house([(61, -33), (78, -43), (91, -29), (91, -9), (61, -7)], "#c6b597")
    house([(0, -33), (16, -53), (77, -51), (61, -31)], "#21483e")
    for i in range(4):
        trim((4 + 3 * i, -35 - 4 * i), (62 + 3 * i, -33 - 4 * i), p[3], 0.7)
    house([(61, -31), (78, -52), (94, -29), (90, -29), (77, -45), (64, -30)], INK)
    house([(23, -48), (23, -61), (28, -60), (28, -48)], "#845941")
    for u in [11, 23, 36, 48, 69, 81]:
        house([(u, -26), (u + 6, -26), (u + 6, -16), (u, -16)], INK)
        trim((u + 3, -26), (u + 3, -16), PAPER, 0.7)
        trim((u, -22), (u + 6, -22), PAPER, 0.7)
    for i in range(5):
        trim((4, -9 - i * 1.8), (61, -8 - i * 1.8), p[3], 0.6)
    for u in [6, 18, 33, 47, 59]:
        trim((u, -21), (u, -8), INK, 1.1)
    trim((1, -23), (63, -21), INK, 2)
    for u in range(36, 128, 11):
        v = 201 + math.sin(u * 0.09) * 2
        line([(u, v - 5), (u, v + 3)], INK, 1)
    line([(35, 198), (128, 200)], INK, 1)
    # Printed approach green, collars, bunker cut, foreground flag.
    for n, col in enumerate([p[4], p[2], p[4], p[5]]):
        pts = []
        for i in range(181):
            a = i * math.tau / 180
            r = 1 + 0.14 * math.sin(2 * a + 0.5) + 0.08 * math.cos(3 * a)
            pts.append(
                (
                    260 + math.cos(a) * (127 - n * 3) * r,
                    299 + math.sin(a) * (34 - n * 1.5) * r - 12 * math.cos(a),
                )
            )
        area(pts, col)
    for i in range(23):
        u = 145 + i * 9
        line(
            [(u, 300 + 6 * math.sin(i * 0.17)), (u + 7, 299 + 6 * math.sin(i * 0.17))],
            p[6],
            0.7,
        )
    # Regional plates have distinct landmarks with silhouettes that survive a monochrome print.
    if k == 1:
        for j in range(9):
            pts = [(28 + u, 284 + math.sin(u * 0.042) * 8 + j * 2) for u in range(92)]
            line(pts, "#c9b57f" if j % 2 else "#746e4c", 1.1)
    elif k in [2, 3]:
        shore = [
            (x, 314 + 6 * math.sin(x * 0.023) + 0.06 * x) for x in range(-3, 401, 2)
        ]
        area(
            shore + [(405, 359), (350, 348), (195, 343), (130, 357), (-5, 359)],
            "#699795" if k == 2 else "#c2d4ce",
        )
        for j in range(32):
            u = R.uniform(0, 395)
            v = R.uniform(326, 344)
            line([(u, v), (u + R.uniform(5, 19), v + (0 if k == 2 else 4))], p[2], 0.85)
        if k == 2:
            for j in range(20):
                u = 15 + j * 3
                line([(u, 357), (u - 1, 346), (u - 3, 341 - R.uniform(0, 6))], INK, 1)
    elif k == 4:
        area([(5, 236), (104, 251), (104, 266), (5, 250)], "#5a665a")
        for j in range(6):
            u = 10 + j * 16
            v = 238 + j * 2
            area([(u, v), (u + 4, v + 1), (u + 3, v + 26), (u - 1, v + 26)], "#545e54")
        line([(4, 235), (106, 250)], PAPER, 1.5)
    elif k == 5:
        area([(72, 230), (76, 201), (80, 195), (85, 201), (90, 231)], "#ece4c6")
        area([(74, 202), (80, 192), (87, 203)], INK)
        for j in range(4):
            a = 0.45 + j * math.pi / 2
            dx, dy = math.cos(a), math.sin(a)
            area(
                [
                    (80, 201),
                    (80 + 23 * dx, 201 + 23 * dy),
                    (80 + 23 * dx - 3 * dy, 201 + 23 * dy + 3 * dx),
                    (80 + 7 * dx - 2 * dy, 201 + 7 * dy + 2 * dx),
                ],
                INK,
            )
    for x0, y0, h in [
        (14, 241, 73),
        (30, 237, 55),
        (374, 224, 44),
        (391, 228, 60),
        (-5, 257, 101),
    ]:
        pine(x0, y0, h, INK)
    ellipse(290, 291, 300, 294, INK)
    line([(295, 292), (295, 225)], INK, 1.9)
    area(
        [(296, 225), (321, 229), (342, 225), (330, 240), (311, 244), (296, 239)],
        "#c95432",
    )
    line([(298, 229), (313, 233), (331, 230)], "#f6cb97", 1.1)
    # Tufted fescues in the foreground, bending in one direction under the wind.
    for j in range(480):
        x = R.uniform(-5, 409)
        y = R.uniform(342, 425)
        l = R.uniform(1.7, 8)
        line(
            [(x - 2, y), (x - 1, y - l * 0.3), (x + R.uniform(-2, 3), y - l)],
            p[4] if j % 4 else p[5],
            0.8,
        )
    return textured(im, k + 45)


def materials():
    atlas = Image.new("RGB", (768, 512 * 3))
    for k, kind in enumerate(KINDS):
        for v in range(2):
            y, x = np.mgrid[0:256, 0:256]
            R = np.random.default_rng(k * 5 + v)
            base = np.array(
                ImageColor.getrgb(
                    ["#4a8156", "#dfc388", "#448283", "#c7dcd3", "#475843", "#819864"][
                        k
                    ]
                )
            )
            wave = np.sin(
                math.tau * (x / 256 + y / 128 + v * 0.25)
                + 0.65 * np.sin(math.tau * y / 256)
            )
            values = (wave > 0) * 5 - 2 + R.normal(0, 2.8, (256, 256))
            im = Image.fromarray(np.uint8(np.clip(base + values[:, :, None], 0, 255)))
            d = ImageDraw.Draw(im)
            if kind in ["fairway", "wind"]:
                for j in range(200):
                    a, b = R.integers(0, 256, 2)
                    d.line(
                        [(a, b), (a + 2, b - 2)],
                        fill="#5b8a61" if kind == "fairway" else "#91a374",
                    )
            if kind in ["water", "sand"]:
                for offset in range(-40, 290, 10 if kind == "sand" else 16):
                    pts = [
                        (
                            n,
                            offset
                            + (9 if k == 1 else 4) * math.sin(n * math.tau / 128 + v)
                            + 4 * math.sin(n * math.tau / 256),
                        )
                        for n in range(257)
                    ]
                    d.line(pts, fill="#bba06c" if k == 1 else "#579391", width=2)
                    if k == 2:
                        d.line(
                            [(a, b - 2) for a, b in pts[32:70]], fill="#90b4a5", width=1
                        )
            if kind == "ice":
                for a, b in [(14, 32), (80, 127), (160, 67), (210, 233)]:
                    a += v * 13
                    d.line(
                        [(a - 20, b - 18), (a, b), (a + 32, b + 9), (a + 55, b + 32)],
                        fill="#8faea8",
                        width=2,
                    )
                    d.line(
                        [(a, b), (a + 4, b + 25), (a, b + 45)], fill="#f4f3df", width=2
                    )
            if kind == "bank":
                for a in range(0, 256, 32):
                    d.line([(a, 0), (a, 255)], fill="#809078", width=3)
                    for b in range(0, 256, 64):
                        c = b + (a // 32 % 2) * 32
                        d.line([(a, c), (a + 32, c)], fill="#243b32", width=3)
            atlas.paste(im, ((k % 3) * 256, (k // 3 * 2 + v) * 256))
    # 3 columns, four active rows.
    atlas.crop((0, 0, 768, 1024)).save(OUT / "materials.webp", quality=84)


def equipment():
    clubs = ["draw", "punch", "skip", "brake", "bank", "windcut"]
    heads = [
        "M10 27 Q3 25 4 31 Q5 36 13 33 L18 27 Z",
        "M11 27 L3 28 L4 34 L16 31 L18 26 Z",
        "M11 29 Q5 30 3 33 Q10 38 18 28 Z",
        "M12 27 L4 27 L4 33 L16 33 L18 27 Z",
        "M12 26 L4 30 L6 35 L17 30 L18 26 Z",
        "M12 28 L2 33 L10 34 L19 28 Z",
    ]
    for i, name in enumerate(clubs):
        solid = path("M15 29 L31 5", "none", INK, 2.3) + path(
            "M27 10 L31 4", "none", "#985231", 4
        )
        head = path(heads[i], "#b6aa7a", INK, 1.6) + path(
            "M6 31 L13 29", "none", "#fcf1cb", 1.2
        )
        (OUT / (name + ".svg")).write_text(svg(36, 36, solid + head))
    for i, name in enumerate(["clay", "silver", "gold"]):
        color = ["#ba8563", "#b8c4bc", "#d7b45f"][i]
        teeth = " ".join(
            (
                "%0.2f,%0.2f"
                % (
                    24 + math.sin(n * math.pi / 24) * (21 if n % 2 else 20),
                    24 + math.cos(n * math.pi / 24) * (21 if n % 2 else 20),
                )
            )
            for n in range(48)
        )
        medal = f'<polygon points="{teeth}" fill="{color}" stroke="{INK}"/><circle cx="24" cy="24" r="15" fill="none" stroke="{INK}"/>'
        medal += path("M17 33 L18 15 L32 19 L19 24", "none", INK, 2)
        for mark in range(i + 1):
            medal += f'<circle cx="{24 + (mark - i * 0.5) * 3.5}" cy="30" r="1.15" fill="{INK}"/>'
        (OUT / (name + ".svg")).write_text(svg(48, 48, medal))


def sprites():
    S = 64
    im = Image.new("RGBA", (512, 192))
    frames = {}
    for i in range(8):
        frame = Image.new("RGBA", (S, S))
        d = ImageDraw.Draw(frame)
        for rad in range(27, 0, -1):
            a = 1 - rad / 27
            c = round(189 + 65 * a**0.65)
            dx = round(32 - 8 * a)
            dy = round(32 - 9 * a)
            d.ellipse(
                (dx - rad, dy - rad, dx + rad, dy + rad),
                fill=(c, c + min(255 - c, 2), c - 5),
            )
        for j in range(11):
            a = j * 2.4 + i * 0.42
            rr = math.sqrt(j + 1) * 6
            u = 32 + rr * math.cos(a)
            v = 32 + rr * math.sin(a)
            d.arc((u - 2, v - 2, u + 2, v + 2), 160, 345, fill="#abb6a6", width=1)
        d.ellipse((5, 5, 59, 59), outline=INK, width=3)
        im.paste(frame, (i * S, 0))
        frames["ball" + str(i)] = [i * S, 0, S, S, 32, 32]
    for i in range(6):
        frame = Image.new("RGBA", (S, S))
        d = ImageDraw.Draw(frame)
        d.line((5, 58, 5, 4), fill=INK, width=4)
        d.line((4, 57, 4, 5), fill=PAPER, width=2)
        y = round(math.sin(i / 6 * math.tau) * 3)
        d.polygon(
            [
                (7, 5),
                (18, 5 + y),
                (30, 10),
                (46, 7 - y),
                (39, 18),
                (29, 23),
                (18, 18 + y),
                (7, 19),
            ],
            fill="#d54d2c",
            outline=INK,
        )
        d.line([(9, 8), (19, 8 + y), (30, 13), (39, 11 - y)], fill="#f9b377", width=2)
        im.paste(frame, (i * S, 64))
        frames["flag" + str(i)] = [i * S, 64, S, S, 5, 58]
    for i, name in enumerate(["cup", "gate-x", "gate-y", "nose", "shadow"]):
        d = ImageDraw.Draw(im)
        xx = i * S
        yy = 128
        if name == "cup":
            d.ellipse(
                (xx + 4, yy + 4, xx + 60, yy + 60), fill="#d4d3aa", outline=INK, width=3
            )
            d.ellipse((xx + 8, yy + 8, xx + 56, yy + 55), fill="#233d31")
            d.arc((xx + 9, yy + 12, xx + 54, yy + 54), 16, 154, fill="#879575", width=3)
        elif name.startswith("gate"):
            d.rectangle((xx, yy + 14, xx + 63, yy + 49), fill=INK)
            d.rectangle(
                (xx + 2, yy + 16, xx + 61, yy + 44),
                fill="#b88a53",
                outline="#e4c894",
                width=3,
            )
            for u in range(6, 58, 10):
                d.line(
                    [(xx + u, yy + 20), (xx + u + (3 if i == 1 else -3), yy + 38)],
                    fill="#785740",
                    width=2,
                )
            for u in [6, 56]:
                d.ellipse((xx + u - 2, yy + 27, xx + u + 2, yy + 31), fill=INK)
        elif name == "nose":
            d.rectangle(
                (xx + 4, yy + 4, xx + 59, yy + 59), fill="#59674d", outline=INK, width=3
            )
            d.line([(xx + 8, yy + 8), (xx + 55, yy + 8)], fill="#b8bc96", width=5)
            for u in (13, 50):
                d.ellipse((xx + u - 2, yy + 19, xx + u + 2, yy + 23), fill=INK)
        else:
            d.ellipse((xx + 7, yy + 20, xx + 57, yy + 44), fill=(17, 43, 34, 90))
        frames[name] = [xx, yy, S, S, 32, 32]
    im.save(OUT / "hardware.webp", lossless=True)
    (ROOT / "src/frames.json").write_text(json.dumps(frames, indent=2) + "\n")


if __name__ == "__main__":
    materials()
    equipment()
    sprites()
    landscape("fairway", True).save(OUT / "clubhouse.webp", quality=87)
    landscape("fairway", panorama=True).save(OUT / "clubhouse-wide.webp", quality=87)
    for kind in KINDS:
        landscape(kind).save(OUT / (kind + "-plate.webp"), quality=80)
    stock = Image.new("RGB", (384, 384), "#f4f0e2")
    textured(stock, 209, 2.0).save(OUT / "stock.webp", quality=76)
    # The app icon keeps its maskable safe area and links identity.
    import subprocess, tempfile

    with tempfile.TemporaryDirectory() as temporary:
        for size, name in [
            (180, "apple-touch-icon"),
            (192, "icon-192"),
            (512, "icon-512"),
        ]:
            dest = Path(temporary) / (name + ".png")
            subprocess.run(
                [
                    "inkscape",
                    str(ROOT / "public/icon.svg"),
                    "-w",
                    str(size),
                    "-h",
                    str(size),
                    "--export-filename",
                    str(dest),
                ],
                check=True,
            )
            Image.open(dest).save(ROOT / "public" / (name + ".png"), optimize=True)
