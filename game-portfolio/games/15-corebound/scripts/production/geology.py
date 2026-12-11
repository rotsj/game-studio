"""Original seeded geological illustrations. Run from the game directory with NumPy, Pillow and SciPy."""

from pathlib import Path
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import map_coordinates, gaussian_filter
from scipy.spatial import cKDTree

OUT = Path("public/geology")
OUT.mkdir(parents=True, exist_ok=True)
# Shadow, mineral body, cleaved face, emissive vein
STRATA = [
    ("Cinder Shelf", "#162431", "#425363", "#9db1ad", "#ff884f"),
    ("Violet Mantle", "#221f38", "#6a487d", "#c3a5db", "#e596ec"),
    ("Moss Moon", "#102d30", "#366f64", "#94bfa0", "#bdea8e"),
    ("Sable Belt", "#191f33", "#49496a", "#a4aac9", "#8ba7fc"),
    ("Ember Vault", "#35232a", "#8e5c46", "#d0ab71", "#ffaf48"),
    ("Pearl Drift", "#142a39", "#487783", "#b2d8dc", "#98f4ef"),
    ("Iron Halo", "#2a2730", "#686067", "#c4b8aa", "#f7ba7c"),
    ("The Core Below", "#261e38", "#66416b", "#bb91af", "#ff80ab"),
]


def rgb(value):
    return np.array(tuple(bytes.fromhex(value[1:])), dtype=float)


def noise(rng, shape, spacing):
    h, w = shape
    grid = rng.normal(size=(math.ceil(h / spacing) + 3, math.ceil(w / spacing) + 3))
    yy, xx = np.mgrid[:h, :w] / spacing
    return map_coordinates(grid, [yy + 1, xx + 1], order=3, mode="wrap")


def image(arr):
    return Image.fromarray(np.uint8(np.clip(arr, 0, 255)))


def blend(a, b, t):
    return a + (b - a) * t[..., None]


def color(value, n):
    return tuple(np.uint8(np.clip(value * n, 0, 255)))


def web(im, name, q=84):
    im.save(OUT / (name + ".webp"), quality=q, method=5)


def mineral(rng, h, w):
    ny, nx = np.mgrid[:h, :w]
    field = (
        noise(rng, (h, w), 48) * 8
        + noise(rng, (h, w), 15) * 4
        + noise(rng, (h, w), 5) * 2
    )
    pts = rng.uniform([-20, -20], [h + 20, w + 20], size=(max(10, h * w // 210), 2))
    distance, sites = cKDTree(pts).query(
        np.stack([ny + field * 0.48, nx + field * 0.3], axis=-1), k=2
    )
    gap = distance[:, :, 1] - distance[:, :, 0]
    facets = rng.uniform(0.7, 1.3, len(pts))[sites[:, :, 0]]
    return field, facets, gap


def backdrop(index):
    rng = np.random.default_rng(150300 + index)
    w, h = 630, 1050
    y, x = np.mgrid[:h, :w]
    depth = noise(rng, (h, w), 110)
    lamina = np.sin(y * 0.075 + x * 0.011 + depth * 2 + noise(rng, (h, w), 34) * 0.4)
    light = np.exp(
        -(((x - w * 0.44) / (w * 0.47)) ** 2) - ((y - h * 0.42) / (h * 0.49)) ** 2
    )
    dark, body, face, vein = map(rgb, STRATA[index][1:])
    a = blend(
        dark * 0.25,
        body * 0.45,
        np.clip(0.4 * light + depth * 0.04 + lamina * 0.035, 0, 1),
    )
    # A distant thermal lake and stepped columnar escarpments make the open
    # centre read as depth. Their value stays below the interactive mineral faces.
    horizon = 0.64 * h + 12 * np.sin(index)
    mist = np.exp(-(((y - horizon) / (h * 0.11)) ** 2)) * np.exp(
        -(((x - w * 0.55) / (w * 0.47)) ** 2)
    )
    a += mist[..., None] * (vein * np.array([0.13, 0.14, 0.15]))
    for layer in range(4):
        span = 55 - layer * 7
        sx = np.arange(-span, w + span * 2, span)
        sy = horizon - 80 + layer * 52 + rng.normal(0, 30 + layer * 4, len(sx))
        ridge = np.interp(x[0], sx, sy)[None, :]
        cliff = y > ridge
        descent = np.maximum(0, y - ridge)
        # Exposed planes and fractures align with the cliff, then disappear in its shadow.
        rib = np.sin(x * 0.087 + depth * 0.9 + descent * 0.007)
        stone = blend(
            dark * 0.42, body * 0.72, np.clip(0.27 + 0.15 * rib + depth * 0.08, 0, 1)
        )
        stone *= np.clip(1.05 - descent[..., None] / 190, 0.4, 1)
        stone += np.exp(-descent / 7)[..., None] * face * 0.16
        stone += np.exp(-abs(rib - 0.2) / 0.12)[..., None] * face * 0.035
        a = np.where(cliff[..., None], stone, a)
        if layer == 1:
            shelf = np.exp(-abs(descent - 4 - np.sin(x * 0.022) * 3) / 2)
            a += shelf[..., None] * vein * 0.23 * cliff[..., None]
    # Rounded mineral bands under the nozzle merge back into the shadow.
    a = blend(a, dark * 0.48, np.clip((y - h * 0.75) / (h * 0.21), 0, 0.72))
    # Nested cliff sections, irregular margins and relief along foliation planes.
    for side in [0, 1]:
        dist = x if not side else w - x
        for layer in range(3):
            cuts = np.arange(-90, h + 120, 46 + 9 * layer)
            edge = np.interp(
                y[:, 0], cuts, rng.normal(70 - layer * 21, 18 - layer * 4, len(cuts))
            )[:, None]
            seam = y * 0.14 + x * (0.055 if side else -0.055) + depth * 2.7
            mass = np.clip(
                0.24 + layer * 0.12 + np.sin(seam) * 0.055 + depth * 0.07, 0.04, 0.68
            )
            a = np.where((dist < edge)[..., None], blend(dark * 0.69, body, mass), a)
            shade = np.exp(-abs(dist - edge) / 1.8)
            a = blend(a, face * 0.65, shade * 0.46)
            band = np.exp(-abs(np.sin(seam * 0.32 + index)) / 0.038)
            a += ((dist < edge) * band * 0.11)[..., None] * vein
    # Deep thermal fissures with a dark quiet lane immediately around the nozzle.
    glow = np.exp(
        -(((x - w * 0.55) / (w * 0.33)) ** 2) - ((y - h * 0.94) / (h * 0.14)) ** 2
    )
    a += glow[..., None] * np.array([18, 7, 3])
    a += rng.normal(0, 1.8, (h, w, 1))
    im = image(a)
    d = ImageDraw.Draw(im, "RGBA")
    for i in range(270):
        xx = int(rng.integers(10, w - 10))
        yy = int(rng.integers(10, h - 10))
        if min(xx, w - xx) > 65 and rng.random() > 0.12:
            continue
        length = rng.integers(2, 15)
        d.line(
            (xx, yy, xx + length, yy - int(length * 0.45)),
            fill=(*color(face, 0.8), int(rng.integers(12, 65))),
            width=1,
        )
    web(im, f"shaft-{index}", 77)


KINDS = ["ore", "armor", "anchor", "glass", "splitter", "volatile", "gravity"]


def mineral_cell(idx, kind, variant, hp):
    rng = np.random.default_rng(456800 + idx * 902 + kind * 45 + variant * 7)
    size = 128
    y, x = np.mgrid[:size, :size]
    dark, body, face, vein = map(rgb, STRATA[idx][1:])
    k = KINDS[kind]
    if k == "glass":
        face = face * 0.4 + np.array([143, 229, 244]) * 0.6
        body = face * 0.6
    if k == "volatile":
        face = np.array([239, 155, 83])
        body = face * 0.5
    if k == "gravity":
        face = np.array([192, 173, 237])
        body = face * 0.55
    if k == "armor":
        face = np.array([161, 185, 194])
        body = face * 0.55
    if k == "anchor":
        face = np.array([201, 160, 103])
        body = face * 0.49
    if k == "splitter":
        face = np.array([114, 206, 173])
        body = face * 0.55
    field, facets, gap = mineral(rng, size, size)
    lam = np.sin(0.15 * y + 0.085 * x + field * 0.25)
    surf = (
        blend(
            body,
            face,
            np.clip(0.30 + field * 0.019 + lam * 0.09 + np.sin(lam * 10) * 0.045, 0, 1),
        )
        * facets[..., None]
    )
    surf += np.exp(-gap / 1.05)[..., None] * face * 0.29
    surf -= np.exp(-abs(gap - 2) / 1.25)[..., None] * body * 0.32
    surf += rng.normal(0, 4, (size, size, 1)) + (100 - x - y)[..., None] * 0.17
    im = image(surf).convert("RGBA")
    d = ImageDraw.Draw(im)
    outline = [
        (4, 17),
        (14, 5),
        (100, 4),
        (122, 13),
        (125, 96),
        (115, 119),
        (99, 125),
        (14, 122),
        (3, 106),
    ]
    mask = Image.new("L", im.size)
    ImageDraw.Draw(mask).polygon(outline, fill=255)
    d.line(outline + [outline[0]], fill=color(dark, 0.8), width=6)
    d.line(outline[:4], fill=color(face, 1.16), width=3)
    d.polygon(
        [(7, 103), (18, 114), (103, 115), (122, 99), (113, 118), (99, 123), (16, 120)],
        fill=color(dark, 0.98),
    )

    # Embedded mineral or engineering motif takes up the face; its contour identifies the behavior.
    def path(seq, a, width, close=False):
        if close:
            seq = seq + [seq[0]]
        d.line(seq, fill=color(dark, 0.85), width=width + 6, joint="curve")
        d.line(seq, fill=color(a, 1), width=width, joint="curve")

    if k == "ore":
        for cx, cy, r in [(36, 66, 21), (62, 46, 16), (83, 68, 24)]:
            p = [
                (cx - r, cy + 4),
                (cx - 8, cy - r),
                (cx + 7, cy - r - 4),
                (cx + r, cy + 2),
                (cx + 4, cy + r),
            ]
            d.polygon(p, fill=color(face, 0.82))
            d.polygon([p[1], p[2], p[3], (cx, cy)], fill=color(face, 1.25))
            d.polygon([p[3], p[4], (cx, cy)], fill=color(body, 0.85))
            d.line(p[:3], fill=color(face, 1.45), width=2)
    elif k == "armor":
        for cy in [31, 54, 77]:
            path([(22, cy), (63, cy + 12), (103, cy)], face, 8)
    elif k == "anchor":
        path([(64, 23), (64, 93)], face, 10)
        path([(30, 58), (32, 76), (64, 93), (94, 76), (97, 58)], face, 8)
        d.ellipse(
            (54, 17, 74, 37), fill=color(dark, 1), outline=color(face, 1), width=4
        )
    elif k == "glass":
        for cx, cy, r in [(35, 63, 18), (65, 59, 27), (87, 75, 15)]:
            p = [
                (cx, cy - r - 12),
                (cx + r * 0.6, cy - 4),
                (cx + 6, cy + r),
                (cx - 9, cy + r * 0.6),
                (cx - r * 0.5, cy - 3),
            ]
            d.polygon(p, fill=color(face, 0.9))
            d.polygon([p[0], p[1], p[2]], fill=color(face, 1.35))
            d.line([p[0], p[4], p[3]], fill=color(face, 1.22), width=2)
    elif k == "splitter":
        for cx, cy in [(43, 68), (75, 49)]:
            path(
                [(cx, cy - 22), (cx + 18, cy), (cx, cy + 22), (cx - 18, cy)],
                face,
                5,
                True,
            )
    elif k == "volatile":
        path([(63, 22), (101, 88), (26, 88)], face, 7, True)
        path([(68, 42), (54, 65), (69, 62), (61, 79)], face * 1.25, 4)
    else:
        for i in range(3):
            r = 12 + i * 11
            d.arc(
                (64 - r, 62 - r, 64 + r, 62 + r),
                50 + i * 66,
                330 + i * 66,
                fill=color(face, 1.18),
                width=5,
            )
        d.ellipse((58, 56, 70, 68), fill=color(face, 1.35))
    if hp:
        for j in range(hp + 1):
            start = [(4, 34), (92, 5), (121, 87)][j]
            finish = [(70, 80), (61, 50), (68, 75)][j]
            pts = [start]
            for f in [0.24, 0.49, 0.73]:
                pts.append(
                    tuple(
                        a + (b - a) * f + rng.uniform(-7, 7)
                        for a, b in zip(start, finish)
                    )
                )
            pts += [finish]
            d.line(pts, fill=color(face, 1.35), width=6)
            d.line(pts, fill=color(dark, 0.45), width=4)
    im.putalpha(mask)
    return im


def core():
    s = 512
    y, x = np.mgrid[:s, :s]
    xx = (x - 255) / 240
    yy = (y - 255) / 240
    r = np.hypot(xx, yy)
    th = np.arctan2(yy, xx)
    atlas = Image.new("RGBA", (s * 3, s))
    rng = np.random.default_rng(9215)
    field, facets, gap = mineral(rng, s, s)
    for i in range(3):
        wav = (
            r
            + 0.04 * np.sin(4 * th + field * 0.04)
            + 0.017 * np.sin(11 * th - field * 0.08)
        )
        heat = np.clip(1.05 - wav, 0, 1)
        ring = np.exp(-(np.sin(wav * 17 + field * 0.12) ** 2) / 0.022)
        magma = np.stack([135 + heat * 151, 28 + heat**2 * 176, 8 + heat**4 * 112], -1)
        mantle = (
            np.stack(
                [
                    65 + 25 * np.cos(2 * th),
                    51 + 13 * np.cos(2 * th),
                    59 + 12 * np.cos(2 * th),
                ],
                -1,
            )
            * facets[..., None]
        )
        cracks = np.exp(-gap / (1.25 + i * 0.85))
        mantle = blend(mantle, np.array([255, 159, 68]), cracks * (0.6 + i * 0.16))
        arr = np.where(
            (wav < 0.55 + i * 0.055)[..., None], magma + ring[..., None] * 32, mantle
        )
        arr += np.exp(-abs(wav - 0.58 - i * 0.055) / 0.025)[..., None] * np.array(
            [90, 58, 18]
        )
        arr += np.exp(-abs(r - 0.95) / 0.012)[..., None] * np.array([153, 97, 47])
        im = image(arr).convert("RGBA")
        im.putalpha(Image.fromarray(np.uint8(np.clip((1 - r) * 70, 0, 1) * 255)))
        atlas.paste(im, (i * s, 0))
    web(atlas, "heart", 88)


def hero():
    w, h = 1100, 680
    rng = np.random.default_rng(831501)
    y, x = np.mgrid[:h, :w]
    X = (x - w * 0.52) / 242
    Y = (y - h * 0.5) / 242
    rho = np.hypot(X, Y)
    theta = np.arctan2(Y, X)
    sky = noise(rng, (h, w), 125)
    bg = blend(
        np.array([9, 17, 26]),
        np.array([34, 52, 65]),
        np.clip(0.31 + 0.14 * sky + 0.3 * np.exp(-(rho**2)), 0, 1),
    )
    im = image(bg)
    d = ImageDraw.Draw(im, "RGBA")
    for j in range(650):
        xx = int(rng.uniform(0, w))
        yy = int(rng.uniform(0, h))
        v = int(rng.uniform(22, 150))
        d.point((xx, yy), fill=(191, 215, 223, v))
    for j in [-1, 0, 1]:
        d.arc(
            (78, 156 + j * 10, 1020, 557 + j * 10),
            174,
            347,
            fill=(139, 175, 179, 80 if not j else 20),
            width=2,
        )
    bg = np.array(im).astype(float)
    fleck, facet, gap = mineral(rng, h, w)
    z = np.sqrt(np.clip(1 - rho * rho, 0, 1))
    shade = np.clip(0.37 - X * 0.66 - Y * 0.65 + 0.26 * z, 0, 1.35)
    surface = (
        (np.array([89, 117, 129]) + fleck[..., None] * 1.45)
        * shade[..., None]
        * facet[..., None]
    )
    fol = np.sin(X * 30 + Y * 43 + z * 2 + fleck * 0.2)
    surface *= (0.87 + 0.12 * fol)[..., None]
    surface += np.exp(-gap / 1.6)[..., None] * np.array([16, 24, 24])
    center = np.hypot((X + 0.15) * 1.12, (Y - 0.01) * 1.04)
    phi = np.arctan2(Y - 0.01, X + 0.15)
    cut = center + 0.05 * np.sin(phi * 4) + 0.04 * np.sin(phi * 7 - 1) + fleck * 0.003
    for radius, c in [
        (0.79, [43, 49, 60]),
        (0.73, [156, 134, 113]),
        (0.64, [101, 70, 69]),
        (0.54, [192, 91, 64]),
        (0.43, [76, 42, 45]),
        (0.35, [239, 101, 46]),
        (0.25, [255, 159, 68]),
        (0.15, [253, 210, 126]),
    ]:
        v = 0.9 + 0.15 * np.sin(cut * 149 + fleck * 0.16) + 0.05 * fol + fleck * 0.008
        arr = (
            np.array(c)
            * v[..., None]
            * np.clip(0.86 - 0.19 * X - 0.14 * Y, 0.55, 1.15)[..., None]
        )
        arr += np.exp(-abs(cut - radius) / 0.012)[..., None] * np.array([65, 43, 20])
        surface = np.where((cut < radius)[..., None], arr, surface)
    ridge = np.exp(-abs(rho - 0.986) / 0.012) * np.clip(0.2 - X * 0.6 - Y * 0.85, 0, 1)
    surface += ridge[..., None] * np.array([96, 132, 142])
    boundary = rho + fleck * 0.0011
    bg = blend(bg, surface, np.clip((1 - boundary) * 200, 0, 1))
    im = image(bg)
    d = ImageDraw.Draw(im, "RGBA")
    # Ejected rock fragments recede through the plane of the cut.
    for i in range(115):
        ang = rng.uniform(-math.pi, math.pi)
        rr = rng.uniform(1.07, 1.94)
        cx = w * 0.52 + math.cos(ang) * 242 * rr
        cy = h * 0.50 + math.sin(ang) * 192 * rr
        if ((cx - w * 0.52) / 242) ** 2 + ((cy - h * 0.5) / 242) ** 2 < 1:
            continue
        size = rng.uniform(1, 8) * rr
        pts = [
            (
                cx + math.cos(a) * size * rng.uniform(0.46, 1),
                cy + math.sin(a) * size * 0.6,
            )
            for a in np.arange(0, 6.27, 1.22)
        ]
        d.polygon(pts, fill=(51, 70, 79, 240))
        d.polygon([pts[0], pts[1], (cx, cy)], fill=(134, 154, 151, 240))
    d.arc((78, 156, 1020, 557), 2, 135, fill=(166, 189, 183, 120), width=2)
    for xx, yy in [(73, 90), (1026, 90), (73, 601), (1026, 601)]:
        d.line((xx - 9, yy, xx + 9, yy), fill=(162, 187, 190, 150))
        d.line((xx, yy - 9, xx, yy + 9), fill=(162, 187, 190, 150))
    web(im, "cutaway", 88)


def map_samples():
    atlas = Image.new("RGB", (384, 8 * 64))
    for i in range(8):
        with Image.open(OUT / f"shaft-{i}.webp") as shaft:
            strip = shaft.crop((12, 610, 618, 735)).resize(
                (384, 64), Image.Resampling.LANCZOS
            )
            atlas.paste(strip, (0, i * 64))
    web(atlas, "map-samples", 80)


if __name__ == "__main__":
    import sys

    if "--map" in sys.argv:
        map_samples()
        raise SystemExit
    if "--shafts" in sys.argv:
        for i in range(8):
            backdrop(i)
        raise SystemExit
    for i in range(8):
        backdrop(i)
        sheet = Image.new("RGBA", (2048, 384))
        for kind in range(7):
            for variant in range(2):
                for hp in range(3):
                    sheet.paste(
                        mineral_cell(i, kind, variant, hp),
                        ((kind * 2 + variant) * 128, hp * 128),
                    )
        web(sheet, f"mineral-{i}", 86)
    hero()
    core()
    map_samples()
