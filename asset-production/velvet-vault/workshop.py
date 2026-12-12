"""Bake the fixed-light dice, velvet, district inserts, jewelry case and metal hardware."""

import math

import numpy as np
from PIL import Image, ImageFilter
from treasury import (
    DARK,
    DEFS,
    LIGHT,
    OUT,
    B,
    G,
    circle,
    el,
    grp,
    line,
    path,
    rect,
    render,
    star,
)


def cloth(w, h, seed):
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:h, 0:w]
    u = x / w
    v = y / h
    nap = (
        rng.normal(0, 1.45, (h, w))
        + 0.65 * np.sin(2.9 * (x - y))
        + 0.45 * np.sin((2 * x + y) * 1.3)
    )
    folds = 4 * np.sin(u * 18 + v * 5 + 0.8 * np.sin(v * 7)) + 2 * np.cos(
        u * 23 + v * 19
    )
    light = 15 * np.exp(-(((u - 0.36) / 0.47) ** 2) - ((v - 0.32) / 0.6) ** 2) + folds
    rgb = np.stack(
        [9 + 0.7 * light + nap, 28 + 1.3 * light + nap, 24 + light + nap], -1
    )
    return Image.fromarray(rgb.clip(0, 255).astype("uint8"))


def baize():
    # The desk extends across tall album pages. Integer-frequency waves wrap
    # exactly at the tile edges; the directional grazing light lives in CSS.
    size = 512
    y, x = np.mgrid[0:size, 0:size] * (2 * np.pi / size)
    curl = np.sin(x + y) + 0.45 * np.sin(2 * x - y) + 0.18 * np.sin(4 * x + y)
    pile = 1.45 * np.random.default_rng(77).standard_normal((size, size))
    pile += 0.8 * np.cos(181 * (x - y)) + 0.42 * np.sin(146 * x + 75 * y)
    rgb = np.stack(
        [14 + 2 * curl + pile, 38 + 3.4 * curl + pile, 29 + 2.8 * curl + pile], -1
    )
    Image.fromarray(rgb.clip(0, 255).astype("uint8")).save(
        OUT / "baize.webp", quality=85
    )


def plates():
    baize()
    # Plate is a complete 768 x 1024 lid insert, gameplay uses its center crop.
    for i in range(3):
        w, h = 768, 1024
        yt, xt = np.mgrid[0:h, 0:w]
        u = xt / w
        v = yt / h
        a = np.array(cloth(w, h, 123 + i), dtype=float)
        for band in range(5):
            ridge = v - (0.44 + band * 0.084 - 0.22 * u + 0.022 * np.sin(u * 8 + band))
            wave = 6 * np.exp(-((ridge / 0.016) ** 2)) - 7 * np.exp(
                -(((ridge + 0.017) / 0.021) ** 2)
            )
            a += wave[:, :, None] * np.array([0.48, 1, 0.78])[None, None, :]
        a += ([0, 0, 0], [6, -2, -1], [6, -4, 6])[i]
        im = Image.fromarray(a.clip(0, 255).astype("uint8")).convert("RGBA")
        cuts = ""
        # Silk-screen filigree on the satin, away from the object center.
        for x, y, flip in [(6, 234, 1), (762, 234, -1), (6, 790, 1), (762, 790, -1)]:
            cuts += grp(
                f"translate({x} {y}) scale({flip} 1)",
                line(
                    "M0 0h72l10 8h20m-102 5h54l8 7h18m-57-20v22l10 10v22",
                    "#818264",
                    1.4,
                )
                + star(17, 9, 3),
            )
        for k in range(3 + i):
            cuts += grp(
                f"translate({44 + 34 * k} {661 - 13 * k})",
                line("M-9 0l9-9 9 9-9 9z", "#727559", 1.3),
            )
        im.alpha_composite(render(cuts, w, h, "0 0 768 1024"))
        im.convert("RGB").save(OUT / f"wing-{i}.webp", quality=85)
    # Oblique closed velvet case, hand-cut brass corners, two buckles and center lock.
    case = path("M36 65 146 31 218 65 218 120 110 159 36 121z", "#102e26")
    case += path("M36 65 146 31 218 65 110 102z", "#386250", LIGHT, 1.15)
    case += path("M40 65 146 34 211 65 110 98z", "none", "#aeb59a", 0.8)
    case += path("M47 65 146 37 205 65 110 94z", "none", "#a0a788", 0.5)
    case += path("M36 66 110 103 110 123 36 85z", "#254b3e") + path(
        "M110 103 218 66 218 84 110 123z", "#1b3c33"
    )
    case += path("M36 86 110 124 218 85v5L110 129 36 91z", G)
    case += path("M36 92 110 130 110 158 36 120z", "#173e34") + path(
        "M110 130 218 91v29l-108 39z", "#102c27"
    )
    for x, y in [(41, 83), (101, 113), (118, 115), (204, 86)]:
        case += grp(
            f"translate({x} {y}) rotate({24 if x < 110 else -20})",
            rect(0, 0, 9, 24, G, DARK, 0.6, 1)
            + circle(4.5, 3, 1.1, DARK)
            + circle(4.5, 21, 1.1, DARK),
        )
    case += grp(
        "translate(151 101) skewY(-19)",
        rect(0, 0, 21, 24, G, DARK, 1, 3)
        + rect(4, 5, 13, 13, B, LIGHT, 0.7, 2)
        + path("M9 9q2-3 4 0l-1 2 1 3H9l1-3z", DARK, "none"),
    )
    for x, y, rot in [(38, 65, 25), (109, 99, -21), (213, 66, -21), (147, 32, -17)]:
        case += grp(
            f"translate({x} {y}) rotate({rot})",
            path("M-2-1h13L9 2H3v6l-5-1z", G, DARK, 0.4),
        )
    emblem = grp(
        "translate(127 65) matrix(1 -.31 .78 .4 0 0)",
        el(0, 0, 28, 22, "none", LIGHT, 0.8)
        + el(0, 0, 25, 19, "none", "#c3bd8c", 0.6)
        + line("M-16-8 -9 11 0-10 8 11 17-8", LIGHT, 2.2)
        + star(0, 15, 2.4),
    )
    case += emblem
    bg = cloth(768, 1024, 711).convert("RGBA")
    im = render(case, 768, 608, "0 0 240 190")
    bg.alpha_composite(im, (0, 170))
    bg.convert("RGB").save(OUT / "case.webp", quality=90)
    icon_body = rect(0, 0, 240, 240, "#122a20", "none") + grp(
        "translate(8 36) scale(.92)", case
    )
    icon = render(icon_body, 512, 512, "0 0 240 240").convert("RGB")
    public = OUT.parent
    (public / "icon.svg").write_text(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><defs>'
        + DEFS
        + "</defs>"
        + icon_body
        + "</svg>\n"
    )
    for n, name in [(512, "icon-512"), (192, "icon-192"), (180, "apple-touch-icon")]:
        icon.resize((n, n), Image.Resampling.LANCZOS).save(
            public / f"{name}.png", optimize=True
        )


def mesh_surface(mat, res):
    # Six welded rounded-square patches. Barycentric interpolation gives the visible
    # material coordinate at each pixel, shared by all six pip maps and tumble poses.
    points = np.linspace(-0.94, 0.94, 17)
    surface = np.zeros((res, res, 3))
    depth = np.full((res, res), -np.inf)
    for axis in range(3):
        for sign in [-1, 1]:
            verts = np.zeros((len(points), len(points), 3))
            verts[..., axis] = sign * 0.94
            verts[..., (axis + 1) % 3], verts[..., (axis + 2) % 3] = np.meshgrid(
                points, points
            )
            core = np.clip(verts, -0.74, 0.74)
            delta = verts - core
            verts = core + 0.20 * delta / np.linalg.norm(delta, axis=2, keepdims=True)
            screen = verts @ mat.T
            screen[..., :2] = screen[..., :2] * (res * 0.366) + res / 2 - 0.5
            for j in range(len(points) - 1):
                for i in range(len(points) - 1):
                    for corners in [
                        [(j, i), (j, i + 1), (j + 1, i)],
                        [(j, i + 1), (j + 1, i + 1), (j + 1, i)],
                    ]:
                        pa, pb, pc = [screen[y, x] for y, x in corners]
                        x0 = max(0, math.ceil(min(pa[0], pb[0], pc[0])))
                        x1 = min(res - 1, math.floor(max(pa[0], pb[0], pc[0])))
                        y0 = max(0, math.ceil(min(pa[1], pb[1], pc[1])))
                        y1 = min(res - 1, math.floor(max(pa[1], pb[1], pc[1])))
                        if x0 > x1 or y0 > y1:
                            continue
                        b = pb - pa
                        c = pc - pa
                        den = b[0] * c[1] - c[0] * b[1]
                        if abs(den) < 1e-8:
                            continue
                        yy, xx = np.mgrid[y0 : y1 + 1, x0 : x1 + 1]
                        xx = xx - pa[0]
                        yy = yy - pa[1]
                        u = (xx * c[1] - yy * c[0]) / den
                        v = (yy * b[0] - xx * b[1]) / den
                        z = pa[2] + u * b[2] + v * c[2]
                        current = depth[y0 : y1 + 1, x0 : x1 + 1]
                        mask = (
                            (u >= -1e-6)
                            & (v >= -1e-6)
                            & (u + v <= 1.000001)
                            & (z > current)
                        )
                        if not mask.any():
                            continue
                        current[mask] = z[mask]
                        a, b, c = [verts[y, x] for y, x in corners]
                        surface[y0 : y1 + 1, x0 : x1 + 1][mask] = (
                            a + u[mask, None] * (b - a) + v[mask, None] * (c - a)
                        )
    return surface, np.isfinite(depth)


def die(face, angle_x=-0.17, angle_y=0.20, angle_z=-0.065, res=240):
    y, x = np.mgrid[0:res, 0:res]
    x = (x + 0.5 - res / 2) / (res * 0.366)
    y = (y + 0.5 - res / 2) / (res * 0.366)

    def rot(a, axes):
        m = np.eye(3)
        c = math.cos(a)
        s = math.sin(a)
        i, j = axes
        m[i, i] = m[j, j] = c
        m[i, j] = -s
        m[j, i] = s
        return m

    mat = rot(angle_x, (1, 2)) @ rot(angle_y, (0, 2)) @ rot(angle_z, (0, 1))
    pt, hit = mesh_surface(mat, res)
    q = np.abs(pt) - 0.74
    normal = np.sign(pt) * np.maximum(q, 0)
    normal /= np.maximum(1e-8, np.linalg.norm(normal, axis=-1))[..., None]
    frac = np.zeros_like(x)
    inset = np.zeros_like(x)
    dots = [
        [],
        [(0, 0)],
        [(-1, -1), (1, 1)],
        [(-1, -1), (0, 0), (1, 1)],
        [(-1, -1), (1, -1), (-1, 1), (1, 1)],
        [(-1, -1), (1, -1), (0, 0), (-1, 1), (1, 1)],
        [(x, y) for x in [-1, 1] for y in [-1, 0, 1]],
    ]
    for axis, u, v, side in [
        (2, 0, 1, face),
        (1, 0, 2, 1 + face % 6),
        (0, 2, 1, 1 + (face + 1) % 6),
    ]:
        for px, py in dots[side]:
            uu = pt[..., u] - px * 0.43
            vv = pt[..., v] - py * 0.43
            rr = np.sqrt(uu**2 + vv**2)
            sel = np.abs(pt[..., axis]) > 0.91
            frac = np.maximum(frac, sel * np.clip((0.135 - rr) * 74, 0, 1))
            inset += sel * (rr < 0.132) * np.clip((uu + vv + 0.07) * 3, 0, 1)
    world = normal @ mat.T
    shade = np.clip(world @ np.array([-0.42, -0.6, 0.68]), -0.6, 1)
    shine = np.maximum(0, world @ np.array([-0.24, -0.31, 0.92])) ** 20
    bone = (
        np.array([205, 193, 164]) * (0.64 + 0.43 * shade[..., None])
        + shine[..., None] * 35
    )
    speck = np.random.default_rng(face).normal(0, 1.35, frac.shape)
    rgb = (
        (1 - frac[..., None]) * bone
        + frac[..., None] * (np.array([26, 35, 35]) + inset[..., None] * 37)
        + speck[..., None]
    )
    return Image.fromarray(
        np.dstack((rgb.clip(0, 255).astype("uint8"), hit.astype("uint8") * 255))
    ).resize((128, 128), Image.Resampling.LANCZOS)


def hardware():
    atlas = Image.new("RGBA", (768, 768))
    for face in range(1, 7):
        pose = die(face)
        pose.save(OUT / f"die-{face}.webp", lossless=True)
        for idx, spin in enumerate([1.42, -1.08, 0.75, -0.47, 0.22, 0]):
            sprite = (
                pose
                if spin == 0
                else die(
                    face,
                    -0.17 + spin * 0.46,
                    0.20 + spin * 0.38,
                    -0.065 + spin,
                    res=148,
                ).filter(ImageFilter.GaussianBlur(abs(spin) * 0.85))
            )
            atlas.alpha_composite(sprite, (idx * 128, (face - 1) * 128))
    atlas.save(OUT / "recast.webp", quality=86)
    for state in ["held", "open"]:
        bar = path(
            "M2 7 8 3 12 3 13 12 49 12 50 3 55 3 60 7 58 15 5 15z",
            G if state == "held" else B,
            DARK,
            1,
        ) + line("M5 14h51", LIGHT, 0.7)
        if state == "held":
            bar += (
                rect(12, 6, 39, 7, G, DARK, 0.7, 1)
                + rect(26, 5, 11, 9, B, LIGHT, 0.7, 1)
                + circle(31, 9, 1.3, DARK)
            )
        render(bar, 128, 32, "0 0 62 16").save(
            OUT / f"clamp-{state}.webp", lossless=True
        )
    stamps = Image.new("RGBA", (256, 128))
    for i in range(2):
        ink = "#c9ae71" if i == 0 else "#f07d75"
        body = (
            circle(64, 64, 49, "none", ink, 2.5)
            + circle(64, 64, 43, "none", ink, 1)
            + "".join(
                grp(f"rotate({k * 15} 64 64)", line("M64 23v4", ink, 1.5))
                for k in range(24)
            )
        )
        body += line(
            "M44 62l14 13 27-31" if i == 0 else "M48 48l32 32m0-32L48 80", ink, 5
        )
        stamps.alpha_composite(render(body, 128, 128, "0 0 128 128"), (128 * i, 0))
    stamps.save(OUT / "stamps.webp", lossless=True)


if __name__ == "__main__":
    plates()
    hardware()
