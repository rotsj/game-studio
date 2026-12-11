"""Orthographic launcher stamp from the actual slip-cast bonsai and terrace meshes."""

from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "tools"))
from glb import read_glb

OUT = HERE.parents[1] / "game-portfolio/games/10-foldgarden/public"
models = read_glb(OUT / "studio/terraces.glb")
faces = []
for name, dy, scale in [
    ("foot", 0, 1),
    ("course", 0.12, 1),
    ("course", 0.32, 1),
    ("tree", 0.52, 1),
    ("plant-02", 0.65, 1.22),
]:
    pts, colors = models[name]
    for tri, col in zip(pts, colors):
        a = tri * scale + [0, dy, 0]
        ex = np.array([0.78, 0, -0.624])
        ey = np.array([0.32, -0.856, 0.4])
        depth = np.cross(ex, ey)
        v = np.cross(a[1] - a[0], a[2] - a[0])
        v /= max(np.linalg.norm(v), 1e-8)
        shade = 0.85 + 0.19 * max(0, v @ [-0.35, 0.86, -0.35]) + 0.055 * v[0]
        xy = np.stack((50 + a @ ex * 43, 70 + a @ ey * 43), axis=-1)
        faces.append(
            (
                a.mean(axis=0) @ depth,
                xy,
                np.uint8(np.clip(col.mean(axis=0) * shade, 0, 255)),
            )
        )
paths = [
    '<rect width="100" height="100" fill="#c6d2b7"/><circle cx="71" cy="27" r="13" fill="#dfad72"/>'
]
im = Image.new("RGB", (800, 800), "#c6d2b7")
d = ImageDraw.Draw(im)
d.ellipse((464, 112, 672, 320), fill="#dfad72")
for _, xy, col in sorted(faces, key=lambda item: item[0], reverse=True):
    points = " ".join(f"{x:.2f},{y:.2f}" for x, y in xy)
    paths.append(f'<polygon points="{points}" fill="#{bytes(col).hex()}"/>')
    d.polygon([tuple(pt * 8) for pt in xy], fill=tuple(col))
(OUT / "icon.svg").write_text(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
    + "".join(paths)
    + "</svg>"
)
for name, n in [("icon-192", 192), ("icon-512", 512), ("apple-touch-icon", 180)]:
    im.resize((n, n), Image.Resampling.LANCZOS).save(OUT / (name + ".png"))
