"""Generate the course relief, watercolour separations, camera bakes and foil poses.
Requires Python 3, numpy, Pillow with AVIF/WebP support. No network or GPU.
"""

import base64
import json
import math
import random
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / "source"))
from river import Part, color, boulder, pine, reed, lathe, foil

OUT = HERE.parents[1] / "game-portfolio/games/05-countercurrent/public/river"
OUT.mkdir(exist_ok=True)
WIDTH, LENGTH, RISE = 5.4, 16, 0.64
NAMES = [
    "Harbor Wake",
    "Signal Cut",
    "Cinder Swerve",
    "North Fork",
    "Turbine Run",
    "Whitecap Mile",
    "Splitwater",
    "Steel Mouth",
    "Sluice Ghost",
    "Breaker Bay",
    "Redline Canal",
    "Night Rapids",
    "Twin Locks",
    "Gale Bridge",
    "Floodplain",
    "Iron Estuary",
    "Final Current",
    "Renegade Loop",
]
# Water, shallows, cut stone, sunlit turf, deep foliage, sandy lip
PALETTES = [
    ("19548a", "509db1", "5c6672", "a1a275", "436865", "ebcc96"),
    ("205c81", "6ca6ab", "725d59", "b38b63", "677648", "e0b583"),
    ("25557b", "5b99ac", "545965", "91a17d", "3d665c", "d7cba8"),
    ("274b77", "5799aa", "686779", "a9a574", "586951", "dcb283"),
    ("225e83", "63aab0", "62646b", "adb77a", "6c8655", "e5cdaa"),
    ("224b7b", "4e96ab", "616778", "9f967f", "536b67", "e6bc95"),
]


def rgb(s):
    return tuple(bytes.fromhex(s))


def tint(c, gain):
    return tuple(int(np.clip(v * gain, 0, 255)) for v in c)


def station(part, region):
    """Navigation landmarks seen from the channel: pilot house, headframe, fishery,
    sluice drum and tide station. The harbour reach carries the freestanding light.
    """

    def block(x, y, z, w, h, d, pigment):
        def pt(a, b, c):
            return (x + a * w, y + b * h, z + c * d)

        for corners, shade in [
            ([(-1, 1, -1), (1, 1, -1), (1, 1, 1), (-1, 1, 1)], 1.12),
            ([(-1, 0, -1), (1, 0, -1), (1, 1, -1), (-1, 1, -1)], 0.84),
            ([(1, 0, -1), (1, 0, 1), (1, 1, 1), (1, 1, -1)], 0.74),
            ([(-1, 0, 1), (-1, 0, -1), (-1, 1, -1), (-1, 1, 1)], 0.98),
        ]:
            part.quad(*[pt(*pos) for pos in corners], color(pigment) * shade, False)

    block(0, 0, 0, 0.27, 0.12, 0.42, "706e64")
    if region in (1, 3):
        block(0, 0.12, 0, 0.20, 0.29, 0.30, "ddc197" if region == 1 else "bbad87")
        for side in (-1, 1):
            part.quad(
                (0, 0.63, -0.35),
                (side * 0.24, 0.42, -0.35),
                (side * 0.24, 0.42, 0.35),
                (0, 0.63, 0.35),
                color("b65a3e" if side < 0 else "844f43"),
                False,
            )
            for k in (-1, 0, 1):
                block(side * 0.203, 0.225, k * 0.18, 0.007, 0.13, 0.048, "345663")
        block(0.10, 0.51, -0.14, 0.043, 0.19, 0.05, "645852")
    elif region in (2, 4):
        for x in (-0.18, 0.18):
            for z in (-0.18, 0.18):
                block(x, 0.12, z, 0.027, 0.75, 0.029, "554f4a")
        block(0, 0.79, 0, 0.245, 0.09, 0.26, "a66e46")
        if region == 2:
            block(0, 0.88, 0, 0.15, 0.23, 0.15, "dbc49b")
            block(0, 1.10, 0, 0.21, 0.045, 0.19, "695b53")
            for x in (-0.15, 0.15):
                block(x, 0.95, 0, 0.008, 0.085, 0.11, "476472")
        else:
            lathe(
                part,
                0,
                0,
                [(0.88, 0.18), (0.94, 0.21), (1.2, 0.21), (1.27, 0.04)],
                ["665850", "828d83", "bbb696"],
            )
            for off in (0.98, 1.15):
                lathe(part, 0, 0, [(off, 0.215), (off + 0.018, 0.215)], ["524d47"])
        for side in (-1, 1):
            part.ribbon(
                [(side * 0.18, 0.18, -0.18), (side * 0.18, 0.77, 0.18)],
                0.022,
                color("ac8b65"),
            )
    else:
        lathe(
            part,
            0,
            0,
            [(0.12, 0.15), (0.28, 0.14), (0.32, 0.08), (0.93, 0.065), (0.99, 0.035)],
            ["9b7052", "e4c69b", "d6bd91", "56626a"],
        )
        for angle in range(4):
            a = angle * math.pi / 2 + 0.24
            rotor = [
                (
                    math.cos(a) * r - math.sin(a) * v,
                    0.93 + math.sin(a) * r + math.cos(a) * v,
                    -0.085,
                )
                for r, v in [(0, 0), (0.38, -0.045), (0.38, 0.083), (0.09, 0.035)]
            ]
            part.quad(*rotor, color("e5bc7b"), False)


def terrain(i):
    rng = random.Random(18031 + i)
    pal = PALETTES[i // 3]
    bank = Part()
    rocks, grass, tree = Part(), Part(), Part()
    boulder(rocks, 0, 0, 0.24, 0.28, 914 + i)
    reed(grass, 0, 0, 0, 0.44, rng)
    pine(tree, 0, 0, 0, 1.04, rng)
    # A striped shore beacon has a weather hood, lantern glass and a pennant.
    tower = Part()
    lathe(
        tower,
        0,
        0,
        [
            (0, 0.15),
            (0.09, 0.17),
            (0.11, 0.12),
            (0.39, 0.105),
            (0.53, 0.093),
            (0.7, 0.083),
            (0.72, 0.14),
            (0.76, 0.14),
            (0.86, 0.10),
            (0.91, 0.16),
            (1.00, 0),
        ],
        [
            "374a54",
            "c4b391",
            "f2d8ab",
            "cd5935",
            "efe0bc",
            "493f3a",
            "48474b",
            "aed3c4",
            "423d39",
            "c65632",
        ],
    )
    tower.tri((0, 0.95, 0), (0.31, 1.02, -0.015), (0, 1.06, 0), color("e67947"))
    if i // 3:
        tower = Part()
        station(tower, i // 3)
    meshes = {
        "cut-bank": bank.faces,
        "schist": rocks.faces,
        "sedge": grass.faces,
        "pine": tree.faces,
        "daymark": tower.faces,
    }
    nodes = [("cut-bank", (0, 0, 0), (1, 1, 1), 0)]

    def edge(side, z):
        a = z / LENGTH * math.tau
        return side * (
            1.79
            + 0.085 * (1 + math.sin(3 * a + side + i))
            + 0.045 * (1 + math.cos(7 * a + i * 0.3))
        )

    for side in (-1, 1):
        for j in range(72):
            z, zz = j * LENGTH / 72, (j + 1) * LENGTH / 72

            def section(z):
                e = edge(side, z)
                return [
                    (e - side * 0.078, 0, z),
                    (e, 0, z),
                    (e + side * 0.035, 0.035, z),
                    (e + side * 0.12, 0.16, z),
                    (e + side * 0.16, 0.17, z),
                    (e + side * 0.23, 0.26, z),
                    (e + side * 0.31, 0.28, z),
                    (side * 3.1, 0.29, z),
                ]

            a, b = section(z), section(zz)
            for k, col in enumerate(
                ("376786", pal[5], "969381", pal[2], "b7aa91", pal[2], pal[3])
            ):
                bank.quad(
                    a[k],
                    a[k + 1],
                    b[k + 1],
                    b[k],
                    tint(rgb(col), rng.uniform(0.94, 1.03)),
                    False,
                )
            if j % 2 == 0:
                x = edge(side, z) + side * rng.uniform(0.25, 0.68)
                s = rng.uniform(0.4, 1.65)
                nodes.append(
                    ("schist", (x, 0.21, z), (s, 0.65 * s, s), rng.uniform(-1, 1))
                )
            if j % 3 != 0:
                x = edge(side, z) + side * rng.uniform(0.25, 0.93)
                s = rng.uniform(0.45, 1.35)
                nodes.append(("sedge", (x, 0.28, z), (s, s, s), rng.uniform(-3, 3)))
            if j % 7 == i % 6:
                x = edge(side, z) + side * rng.uniform(0.46, 0.79)
                s = rng.uniform(0.63, 1.15)
                nodes.append(("pine", (x, 0.29, z), (s, s, s), rng.uniform(-2, 2)))
        nodes.append(
            (
                "daymark",
                (
                    side * (2.22 + 0.04 * (i % 3)),
                    0.25,
                    (3.4 if side == 1 else 12.1) + 0.15 * (i % 5),
                ),
                (1, 1, 1),
                side * 0.4,
            )
        )
    return meshes, nodes


def transform(v, node):
    _, offset, scale, rot = node
    a = v * np.array(scale)
    c, s = math.cos(rot), math.sin(rot)
    return (
        np.stack(
            (a[..., 0] * c + a[..., 2] * s, a[..., 1], -a[..., 0] * s + a[..., 2] * c),
            axis=-1,
        )
        + offset
    )


def gltf(path, meshes, nodes, extras):
    blob = bytearray()
    views = []
    accessors = []
    models = []

    def accessor(data, typ, component, normalized=False):
        while len(blob) % 4:
            blob.append(0)
        data = np.ascontiguousarray(data)
        views.append(dict(buffer=0, byteOffset=len(blob), byteLength=data.nbytes))
        blob.extend(data.tobytes())
        a = dict(
            bufferView=len(views) - 1,
            componentType=component,
            count=len(data),
            type=typ,
        )
        if component == 5126:
            a.update(min=data.min(axis=0).tolist(), max=data.max(axis=0).tolist())
        if normalized:
            a["normalized"] = True
        accessors.append(a)
        return len(accessors) - 1

    for name, faces in meshes.items():
        v = np.asarray([x for x, c in faces]).reshape(-1, 3).astype("<f4")
        c = (
            np.array([np.broadcast_to(c, (3, 3)) for x, c in faces])
            .reshape(-1, 3)
            .clip(0, 255)
            / 255
        )
        c = np.round(
            255 * np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
        ).astype("u1")
        c = np.column_stack([c, np.full(len(c), 255, "u1")])
        ids = np.unique(np.column_stack([v, c]), axis=0, return_inverse=True)
        vc, indices = ids
        attrs = {
            "POSITION": accessor(vc[:, :3].astype("<f4"), "VEC3", 5126),
            "COLOR_0": accessor(vc[:, 3:].astype("u1"), "VEC4", 5121, True),
        }
        models.append(
            dict(
                name=name,
                primitives=[
                    dict(
                        attributes=attrs,
                        indices=accessor(
                            indices.flatten().astype("<u2"), "SCALAR", 5123
                        ),
                        material=0,
                    )
                ],
            )
        )
    doc = dict(
        asset={"version": "2.0", "generator": "Countercurrent relief press"},
        scene=0,
        scenes=[{"nodes": list(range(len(nodes)))}],
        nodes=[
            dict(
                name=n,
                mesh=list(meshes).index(n),
                translation=pos,
                scale=scale,
                rotation=(0, math.sin(rot / 2), 0, math.cos(rot / 2)),
            )
            for n, pos, scale, rot in nodes
        ],
        meshes=models,
        materials=[dict(doubleSided=True, extensions={"KHR_materials_unlit": {}})],
        extensionsUsed=["KHR_materials_unlit"],
        buffers=[
            dict(
                byteLength=len(blob),
                uri="data:application/octet-stream;base64,"
                + base64.b64encode(blob).decode(),
            )
        ],
        bufferViews=views,
        accessors=accessors,
        extras=extras,
    )
    if "pigment" in extras:
        doc["images"] = [{"uri": extras[k]} for k in ("pigment", "normal", "roughness")]
        doc["textures"] = [{"source": i} for i in range(3)]
        doc["materials"].append(
            {
                "name": "Cobalt wash",
                "doubleSided": True,
                "normalTexture": {"index": 1},
                "pbrMetallicRoughness": {
                    "baseColorTexture": {"index": 0},
                    "metallicFactor": 0,
                    "metallicRoughnessTexture": {"index": 2},
                },
            }
        )
        v = np.array(
            [
                [-WIDTH / 2, -0.06, 0],
                [WIDTH / 2, -0.06, 0],
                [WIDTH / 2, -0.06, LENGTH],
                [-WIDTH / 2, -0.06, LENGTH],
            ],
            dtype="<f4",
        )
        uv = np.array([[0, 1], [1, 1], [1, 0], [0, 0]], dtype="<f4")
        col = np.full((4, 4), 255, dtype="u1")
        attrs = {
            "POSITION": accessor(v, "VEC3", 5126),
            "COLOR_0": accessor(col, "VEC4", 5121, True),
            "TEXCOORD_0": accessor(uv, "VEC2", 5126),
        }
        models.append(
            {
                "name": "river",
                "primitives": [
                    {
                        "attributes": attrs,
                        "material": 1,
                        "indices": accessor(
                            np.array([0, 2, 1, 0, 3, 2], dtype="<u2"), "SCALAR", 5123
                        ),
                    }
                ],
            }
        )
        doc["nodes"].append(
            {
                "name": "river",
                "mesh": len(models) - 1,
                "translation": [0, 0, 0],
                "rotation": [0, 0, 0, 1],
                "scale": [1, 1, 1],
            }
        )
        for i, g in enumerate(extras["gatePlanes"]):
            doc["nodes"].append(
                {
                    "name": f"gate-{i+1:02}-waterline",
                    "translation": [g["x"], 0, g["z"] / 11],
                    "extras": {
                        "collisionMapId": f"{extras['course']}/{i}",
                        "halfWidth": g["width"],
                    },
                }
            )
        doc["scenes"][0]["nodes"] = list(range(len(doc["nodes"])))
        doc["buffers"][0].update(
            byteLength=len(blob),
            uri="data:application/octet-stream;base64,"
            + base64.b64encode(blob).decode(),
        )
    if "posesDegrees" in extras:
        doc["scenes"] = [{"name": n[0], "nodes": [i]} for i, n in enumerate(nodes)]
        time = accessor(np.array([[0]], dtype="<f4"), "SCALAR", 5126)
        doc["animations"] = []
        for angle in extras["posesDegrees"]:
            half = math.radians(angle) / 2
            quat = accessor(
                np.array([[0, math.sin(half), 0, math.cos(half)]], dtype="<f4"),
                "VEC4",
                5126,
            )
            doc["animations"].append(
                {
                    "name": f"Helm {angle:+d} degrees",
                    "samplers": [
                        {"input": time, "output": quat, "interpolation": "STEP"}
                    ],
                    "channels": [
                        {"sampler": 0, "target": {"node": i, "path": "rotation"}}
                        for i in range(3)
                    ],
                }
            )
        doc["buffers"][0].update(
            byteLength=len(blob),
            uri="data:application/octet-stream;base64,"
            + base64.b64encode(blob).decode(),
        )
    path.write_text(json.dumps(doc, separators=(",", ":")))


def paint(i):
    rng = random.Random(6809 + i)
    pal = PALETTES[i // 3]
    # Indexed low-frequency pigment washes leave a quiet area behind moving gates.
    size = 512
    y, x = np.mgrid[0:size, 0:size] / size * math.tau
    wave = (
        np.sin(2 * x + 1.4 * np.sin(y + i * 0.32)) * 0.19
        + np.sin(5 * x + np.cos(2 * y + i)) * 0.10
        + np.sin(12 * x + 3 * y + np.sin(4 * y)) * 0.034
        + np.cos(17 * x - 2 * y) * 0.019
    )
    level = (0.30 + wave + 0.31 * (abs(x - math.pi) / math.pi) ** 2).clip(0, 1)
    indices = (level * 36).astype("u1")
    im = Image.fromarray(indices).convert("P")
    deep = np.array(rgb(pal[0]))
    shoal = np.array(rgb(pal[1]))
    palette = [
        tuple((deep * (1 - t) + shoal * t).astype(int)) for t in np.linspace(0, 1, 37)
    ]
    palette += [
        (81, 139, 164),
        (108, 161, 182),
        (148, 190, 195),
        (205, 222, 210),
        (240, 233, 193),
    ]
    im.putpalette(list(sum(palette, ())))
    d = ImageDraw.Draw(im)
    for k in range(1600):
        xx, yy = rng.randrange(size), rng.randrange(size)
        ln = rng.choice([1, 2, 2, 3, 7, 9])
        bend = math.sin(yy / size * math.tau + i + xx * 0.032)
        d.line(
            [(xx, yy), (xx + bend, yy + ln * 0.62), (xx + bend * 1.6, yy + ln)],
            fill=rng.choice([17, 20, 24, 27, 37, 38]),
        )
    for k in range(75):
        xx = rng.choice([rng.randrange(12, 86), rng.randrange(420, 501)])
        yy = rng.randrange(size)
        d.arc((xx - 6, yy - 5, xx + 9, yy + 6), 15, 135, fill=39)
    return im


def arrays(meshes):
    return {
        key: (
            np.array([v for v, c in faces]),
            np.array([np.broadcast_to(c, (3, 3)).mean(axis=0) for v, c in faces])
            .clip(0, 255)
            .astype("u1"),
        )
        for key, faces in meshes.items()
    }


def render_nodes(canvas, mesh_arrays, nodes, project, shadow=False, repeat=False):
    draw = ImageDraw.Draw(canvas)
    polys = []
    colors = []
    for node in nodes:
        name, off, scale, rot = node
        v, c = mesh_arrays[name]
        vv = transform(v, node)
        if shadow and name not in ("cut-bank", "sedge"):
            a = vv.copy()
            a[:, :, 0] += a[:, :, 1] * 0.32
            a[:, :, 2] -= a[:, :, 1] * 0.52
            a[:, :, 1] = 0.003
            polys.append(a)
            colors.append(np.tile([51, 75, 78], (len(a), 1)))
        polys.append(vv)
        colors.append(c)
    v = np.concatenate(polys)
    col = np.concatenate(colors)
    # The lift term is identical to the orthographic shear in the game camera.
    order = np.argsort((v[:, :, 1] - 0.64 * v[:, :, 2]).mean(axis=1), kind="stable")
    pts = project(v).round().astype(int).reshape(-1, 6).tolist()
    for k in order:
        p = pts[k]
        ink = tuple(col[k].tolist())
        draw.polygon(p, fill=ink)
        if repeat and min(p[1::2]) < 0:
            draw.polygon(
                [n + canvas.height if j % 2 else n for j, n in enumerate(p)], fill=ink
            )
        if repeat and max(p[1::2]) >= canvas.height:
            draw.polygon(
                [n - canvas.height if j % 2 else n for j, n in enumerate(p)], fill=ink
            )


def course(i, debug):
    name = f"course-{i+1:02}"
    meshes, nodes = terrain(i)
    mats = paint(i)
    mats.resize((2048, 2048), Image.Resampling.NEAREST).save(
        OUT / f"{name}-pigment.png", optimize=True
    )
    y, x = np.mgrid[:128, :128] / 128 * math.tau
    f = np.sin(5 * x + np.sin(2 * y + i)) * np.cos(y + i * 0.3)
    normal = Image.fromarray(
        np.stack(
            (128 + 19 * f, 128 + 9 * np.sin(4 * y + x), 252 + 2 * f), axis=-1
        ).astype("u1")
    ).quantize(64)
    normal.resize((1024, 1024), Image.Resampling.NEAREST).save(
        OUT / f"{name}-normal.png", optimize=True
    )
    rough = Image.fromarray((174 + 19 * f).astype("u1")).resize(
        (1024, 1024), Image.Resampling.NEAREST
    )
    rough.save(OUT / f"{name}-rough.png", optimize=True)
    meta = dict(
        course=i,
        name=NAMES[i],
        tileLength=LENGTH,
        worldWidth=WIDTH,
        lift=RISE,
        unitsPerModelZ=11,
        pigment=f"{name}-pigment.png",
        normal=f"{name}-normal.png",
        roughness=f"{name}-rough.png",
        **debug,
    )
    gltf(OUT / f"{name}.gltf", meshes, nodes, meta)
    w, h = 1024, 2048
    plate = mats.convert("RGB").resize((w, h), Image.Resampling.BICUBIC)

    def project(p):
        return np.stack(
            (
                (p[:, :, 0] / WIDTH + 0.5) * w,
                (1 - (p[:, :, 2] + RISE * p[:, :, 1]) / LENGTH) * h,
            ),
            axis=-1,
        )

    render_nodes(plate, arrays(meshes), nodes, project, shadow=True, repeat=True)
    plate.resize((2048, 4096), Image.Resampling.BICUBIC).save(
        OUT / f"{name}.avif", quality=52, speed=9, max_threads=2
    )
    if i == 0:
        plate.resize((450, 900)).save(OUT / "harbor-print.webp", quality=82)


def fleet():
    all_models = {}
    neutral = foil()
    for name, sx, sz, accent in [
        ("dart", 0.87, 1.2, "vermillion"),
        ("drifter", 1, 1.05, "yellow"),
        ("bulwark", 1.22, 0.95, "cream"),
    ]:
        surfaces = []
        for part, faces in neutral.items():
            for vert, c in faces:
                c = np.asarray(c).copy()
                if part == "dart-hull" and c[0] > c[2] * 1.3:
                    if accent == "yellow":
                        c = c * np.array([1.08, 0.94, 0.76])
                    elif accent == "cream":
                        c = c * 0.62 + np.array([93, 87, 68])
                    else:
                        c = c * np.array([1.15, 0.88, 0.79])
                surfaces.append((vert * [sx, 1, sz], c))
        all_models[name] = surfaces
    for name, cols in [
        ("fast-post", ["dc683b", "f9e3b8", "ea7840"]),
        ("safe-post", ["e7e1ca", "3c697c", "f8efd2"]),
    ]:
        p = Part()
        lathe(
            p,
            0,
            0,
            [
                (0, 0.05),
                (0.06, 0.069),
                (0.13, 0.064),
                (0.15, 0.038),
                (0.30, 0.037),
                (0.36, 0.034),
                (0.47, 0.028),
                (0.49, 0.002),
            ],
            ["583f3b", cols[0], cols[1], cols[0], cols[1], cols[2], cols[1]],
        )
        all_models[name] = p.faces
    p = Part()
    boulder(p, 0, 0, 0.20, 0.27, 692)
    all_models["rock"] = p.faces
    p = Part()
    lathe(
        p,
        0,
        0,
        [(0, 0.08), (0.10, 0.12), (0.20, 0.08), (0.28, 0.025)],
        ["b84f34", "e7cda1", "bf5739"],
    )
    all_models["buoy"] = p.faces
    p = Part()
    lathe(
        p,
        0,
        0,
        [(0, 0.16), (0.055, 0.19), (0.17, 0.135), (0.20, 0.09)],
        ["29495a", "a0c2ba", "e6e2c7"],
    )
    all_models["breaker"] = p.faces
    p = Part()
    for ox, oy, oz, sx, sy, sz, col in [
        (0, 0.04, 0, 0.36, 0.12, 0.17, "394952"),
        (-0.09, 0.15, 0, 0.19, 0.09, 0.13, "998a71"),
        (0.12, 0.17, 0, 0.08, 0.14, 0.12, "d56c44"),
    ]:

        def cube(dx, dy, dz):
            return (ox + dx * sx, oy + dy * sy, oz + dz * sz)

        for corners, k in [
            ([(-1, 1, -1), (1, 1, -1), (1, 1, 1), (-1, 1, 1)], 1.2),
            ([(-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1)], 0.83),
            ([(1, -1, -1), (1, -1, 1), (1, 1, 1), (1, 1, -1)], 0.64),
        ]:
            p.quad(*[cube(*v) for v in corners], color(col) * k, False)
    all_models["barge"] = p.faces
    nodes = [(key, (0, 0, 0), (1, 1, 1), 0) for key in all_models]
    gltf(
        OUT / "regatta.gltf",
        all_models,
        nodes,
        {"posesDegrees": [-21, -15, -9, -3, 3, 9, 15, 21], "spriteCells": 256},
    )
    # Atlas cells encode world widths/heights. The runtime projects both the sprite
    # rectangle and the model from the same world pivot, including steering yaw.
    arr = arrays(all_models)
    atlas = Image.new("RGBA", (8 * 256, 4 * 256))
    for row, node in enumerate(nodes):
        for col, deg in enumerate([-21, -15, -9, -3, 3, 9, 15, 21] if row < 3 else [0]):
            cell = Image.new("RGBA", (256, 256))
            n = (*node[:3], math.radians(deg))

            def project(p):
                return np.stack(
                    (
                        (0.5 + p[:, :, 0] / 1.8) * 256,
                        (0.5 - (p[:, :, 2] + p[:, :, 1] * RISE) / 1.8) * 256,
                    ),
                    axis=-1,
                )

            render_nodes(cell, arr, [n], project)
            atlas.paste(cell, ((col if row < 3 else row - 3) * 256, min(row, 3) * 256))
    atlas.save(OUT / "regatta.webp", lossless=True)
    portraits = Image.new("RGBA", (768 * 3, 768))
    for k, node in enumerate(nodes[:3]):
        cell = Image.new("RGBA", (768, 768))

        def portrait_project(p):
            return np.stack(
                (
                    (0.5 + p[:, :, 0] / 1.45) * 768,
                    (0.5 - (p[:, :, 2] + p[:, :, 1] * RISE) / 1.7) * 768,
                ),
                axis=-1,
            )

        render_nodes(cell, arr, [node], portrait_project)
        portraits.paste(cell, (768 * k, 0))
    portraits.save(OUT / "fleet.webp", lossless=True)
    # Twenty-four phase-continuous spray frames, 512 px each, 6 x 4.
    spray = Image.new("RGBA", (3072, 2048))
    for j in range(24):
        rng = random.Random(613)
        cell = Image.new("RGBA", (512, 512))
        d = ImageDraw.Draw(cell)
        for side in (-1, 1):
            for k in range(180):
                seed = rng.random()
                t = (seed + j / 24) % 1
                width = rng.uniform(0.67, 1.27)
                x = (
                    256
                    + side * (13 + 160 * t**0.74) * width
                    + math.sin(12 * t + k) * 7 * t
                )
                y = 15 + 465 * t
                a = int((1 - t) * rng.uniform(78, 215))
                s = rng.uniform(1, 4) * (1.2 - t * 0.5)
                ink = (195, 230, 222, a)
                d.line((x, y, x + side * s, y + 3 * s), fill=ink, width=round(s))
            for k in range(7):
                pts = [
                    (
                        256
                        + side
                        * (
                            9
                            + t * 155 * (0.65 + k * 0.08)
                            + 3 * math.sin(15 * t + j * math.tau / 24)
                        ),
                        14 + 465 * t,
                    )
                    for t in np.linspace(0, 1, 81)
                ]
                d.line(pts, fill=(171, 219, 218, round(75 - k * 6)), width=2)
        spray.paste(cell, (j % 6 * 512, j // 6 * 512))
    spray.save(OUT / "spray.webp", quality=78, method=3)
    (OUT / "gate-ribbon.svg").write_text(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 12"><path d="M1 2v8h78V2" fill="none" stroke="#fff1d2" stroke-width="2" stroke-dasharray="4 4"/><path d="m34 4 6 6 6-6" fill="none" stroke="#ffb872" stroke-width="2"/></svg>'
    )


if __name__ == "__main__":
    import subprocess

    game = OUT.parents[1]
    result = subprocess.check_output(
        [
            "node",
            "--input-type=module",
            "-e",
            "import {courses} from './src/rules.ts';console.log(JSON.stringify(courses.map((c)=>({gatePlanes:c.gates,obstacles:c.rocks,movingObstacles:c.hazards,waterline:1.74,surgeWaterline:1.64}))))",
        ],
        cwd=game,
    )
    debug = json.loads(result)
    (HERE / "projection.json").write_text(
        json.dumps(
            dict(
                width=WIDTH,
                tile=LENGTH,
                lift=RISE,
                lookahead=112,
                foilY=0.79,
                courses=debug,
            ),
            separators=(",", ":"),
        )
    )
    fleet()
    for i in range(18):
        course(i, debug[i])
        print(NAMES[i], flush=True)
