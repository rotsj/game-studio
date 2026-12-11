"""Engraved elevation of the house and matching plan tokens, drawn at their design size."""

from pathlib import Path
import math, random
import xml.etree.ElementTree as ET

OUT = Path(__file__).resolve().parents[2] / "public/atelier"
rng = random.Random(180)
gold = "#e7b66c"
cream = "#fff0c8"
navy = "#111f32"
blue = "#233e5d"
brass = "#a77849"


def path(d, fill="none", stroke="none", width=1, extra=""):
    return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{width}" {extra}/>'


def line(x, y, xx, yy, c, w=1):
    return path(f"M{x:.2f} {y:.2f}L{xx:.2f} {yy:.2f}", stroke=c, width=w)


def rect(x, y, w, h, c, edge="none"):
    return (
        f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{c}" stroke="{edge}"/>'
    )


def circle(x, y, r, c, edge="none", width=1):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}" stroke="{edge}" stroke-width="{width}"/>'


def svg(w, h, body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}">{body}</svg>'


def gear(x, y, r, teeth):
    pts = []
    for i in range(4 * teeth):
        a = math.tau * i / (4 * teeth)
        rad = r * (1 if i % 4 in (0, 1) else 0.83)
        pts.append(f"{x+rad*math.cos(a):.2f} {y+rad*math.sin(a):.2f}")
    return (
        path("M" + "L".join(pts) + "Z", brass)
        + circle(x, y, 0.62 * r, navy)
        + circle(x, y, 0.44 * r, navy, gold, 2)
        + circle(x, y, 0.13 * r, gold)
    )


def window(x, y, w, h, lit):
    arch = f"M{x} {y+h}v{-h+w/2}a{w/2} {w/2} 0 0 1 {w} 0V{y+h}Z"
    s = path(arch, "url(#light)" if lit else "#476581", brass, 2)
    for i in [1, 2]:
        s += line(x + w * i / 3, y + w * 0.42, x + w * i / 3, y + h, navy, 1.8)
    s += line(x + 1, y + w * 0.53, x + w - 1, y + w * 0.53, navy, 1.8) + line(
        x + 1, y + h * 0.70, x + w - 1, y + h * 0.70, navy
    )
    s += rect(x - 3, y + h, w + 6, 3, gold) + rect(x - 1, y + h + 3, w + 2, 2, navy)
    return s


def roof(x, y, w, h):
    d = f"M{x-10} {y}l{w/2+10} {-h} {w/2+10} {h}Z"
    s = path(d, "url(#roof)", brass, 2) + path(
        f"M{x-7} {y}L{x+w/2} {y-h+4}l{w/2+7} {h-4}", "none", gold, 1.4
    )
    for i in range(1, 7):
        a = i / 7
        s += line(
            x - 8 + (w / 2 + 8) * a,
            y - h * a,
            x + w + 8 - (w / 2 + 8) * a,
            y - h * a,
            "#47667a",
            0.9,
        )
    s += path(f"M{x+w/2} {y-h+3}l{w*.21} {h-3}h{-w*.21}Z", "#172b47")
    s += line(x + w / 2, y - h - 15, x + w / 2, y - h + 2, gold, 1.8) + circle(
        x + w / 2, y - h - 13, 2, gold
    )
    return s


s = '<defs><radialGradient id="sky" cx="47%" cy="37%" r="73%"><stop stop-color="#52647f"/><stop offset=".48" stop-color="#253c56"/><stop offset="1" stop-color="#101c2a"/></radialGradient><linearGradient id="light" x2=".28" y2="1"><stop stop-color="#fff5c3"/><stop offset=".53" stop-color="#edae63"/><stop offset="1" stop-color="#ab5543"/></linearGradient><linearGradient id="roof" x2="1" y2=".6"><stop stop-color="#385674"/><stop offset=".5" stop-color="#243d5b"/><stop offset="1" stop-color="#102437"/></linearGradient><pattern id="brick" width="17" height="9" patternUnits="userSpaceOnUse"><path d="M0 9h17M4 0v4h13M12 4v5" fill="none" stroke="#d09c69" opacity=".23" stroke-width=".7"/></pattern></defs>'
s += rect(0, 0, 640, 440, "url(#sky)")
for i in range(90):
    x = rng.uniform(8, 632)
    y = rng.uniform(6, 295)
    r = rng.choice([0.6, 0.9, 1.2])
    s += circle(round(x, 1), round(y, 1), r, "#b3b8b8")
for r in [54, 59, 65, 112, 159]:
    s += circle(231, 112, r, "none", "#a38d72", 0.6)
s += circle(231, 112, 47, "#e3cda9")
for y in range(68, 158, 4):
    w = math.sqrt(max(0, 47**2 - (y - 112) ** 2))
    s += line(231 - w, y, 231 + w, y + 0.45, "#ad9c89", 0.75)
for layer, c in enumerate(["#34485b", "#293d50", "#203244"]):
    pts = [
        (x, 232 + layer * 25 + 23 * math.sin(x / 65 + layer) + rng.randrange(22))
        for x in range(-10, 660, 12)
    ]
    s += path("M0 440L" + "L".join(f"{x} {y:.1f}" for x, y in pts) + "L640 440Z", c)
# Irregular ridge of chimneys, side wings and stepped foreground facade.
for x, y, w, h in [
    (117, 225, 74, 81),
    (389, 212, 90, 93),
    (155, 194, 81, 92),
    (439, 261, 53, 54),
    (208, 237, 212, 49),
]:
    s += rect(x, y, w, 368 - y, "#263843", brass) + rect(
        x, y, w, 368 - y, "url(#brick)"
    )
    s += roof(x, y, w, h)
    for j in range(2):
        for k in range(2):
            if y + 15 + j * 50 < 347:
                s += window(
                    x + 11 + k * (w - 20) / 2,
                    y + 11 + j * 51,
                    14,
                    34,
                    (j + k + int(x)) % 3 != 0,
                )
for x, y in [(217, 141), (378, 155), (145, 170)]:
    s += rect(x, y, 10, 78, walnut := "#533e3e", brass) + rect(
        x - 2, y - 2, 14, 5, brass
    )
x = 223
y = 209
w = 176
s += (
    rect(x, y, w, 161, "#6b554d", brass)
    + rect(x, y, w, 161, "url(#brick)")
    + roof(x, y, w, 72)
)
for yy in [216, 267, 322, 368]:
    s += (
        rect(x - 4, yy, w + 8, 4, brass)
        + line(x - 3, yy, x + w + 3, yy, gold)
        + rect(x, yy + 4, w, 3, navy)
    )
for xx in [237, 269, 346, 378]:
    for j in range(3):
        s += window(xx, 226 + j * 49, 15, 29, j != 2 or xx != 378)
# Belfry and clock drum.
s += rect(288, 119, 50, 251, "#514448", brass) + rect(288, 119, 50, 251, "url(#brick)")
for xx in [288, 334]:
    s += rect(xx, 122, 4, 244, "#c09868")
s += roof(281, 126, 64, 78) + rect(283, 126, 61, 6, gold)
for r, c in [(27, navy), (24, gold), (21.4, "#e4d1aa"), (18.5, "#edd9af")]:
    s += circle(313, 160, r, c, brass)
for i in range(60):
    a = math.tau * i / 60
    r = 17 if i % 5 == 0 else 19
    s += line(
        313 + r * math.sin(a),
        160 + r * math.cos(a),
        313 + 20 * math.sin(a),
        160 + 20 * math.cos(a),
        navy,
        1.3 if i % 5 == 0 else 0.6,
    )
s += path("M301 148l12 12 14-7", "none", navy, 2.4) + circle(313, 160, 2, navy)
s += (
    window(302, 202, 22, 82, False)
    + line(313, 208, 316, 262, gold, 2)
    + circle(316, 261, 6, gold)
)
s += window(300, 314, 26, 54, True)
for x, y in [(179, 310), (420, 313)]:
    s += (
        rect(x - 12, y - 17, 25, 48, navy, brass)
        + gear(x, y, 10, 9)
        + gear(x + 6, y + 13, 6, 7)
    )
# Cast-iron fence, dark ornamental trees and fine branches.
for x in range(78, 558, 9):
    yy = 372 + abs(x - 313) * 0.025
    s += line(x, yy - 15, x, yy + 8, "#192a35", 2) + path(
        f"M{x-2} {yy-13}l2 -6 2 6Z", brass
    )
for y in [369, 376]:
    s += line(76, y, 558, y, brass, 0.9)
for root, dy in [(65, 344), (543, 337), (108, 350), (593, 350)]:

    def branch(x, y, ang, length, depth):
        global s
        xx = x + math.cos(ang) * length
        yy = y + math.sin(ang) * length
        s += line(x, y, xx, yy, "#162a36", max(0.75, depth * 1.35))
        if depth:
            for d in [-1, 1]:
                branch(
                    xx,
                    yy,
                    ang + d * rng.uniform(0.25, 0.68),
                    length * rng.uniform(0.56, 0.78),
                    depth - 1,
                )

    branch(root, dy + 40, -1.56, 36, 5)
s += path("M0 380Q94 351 160 374T315 375Q403 359 484 375T640 365V440H0Z", "#192936")
for j in range(170):
    x = rng.randrange(5, 635)
    y = rng.randrange(385, 430)
    s += line(x, y, x + rng.randrange(2, 14), y - 1, "#38434a", 0.8)
s += rect(7, 7, 626, 426, "none", "#987e60") + rect(11, 11, 618, 418, "none", "#645f58")
for x in [14, 626]:
    for y in [14, 426]:
        s += circle(x, y, 2.2, gold)
(OUT / "elevation.svg").write_text(svg(640, 440, s))
# Plan tokens. Faces point north. Runtime turns the entire token around its centre.
tokens = {
    "key": '<path d="M14 9a5 5 0 1 1-3-4 5 5 0 0 1 3 4ZM13 13l13 13m-4-4 3-3m-7-1 3-3" fill="none" stroke="#ffcc72" stroke-width="3"/>',
    "memory": path("M16 3 25 14 16 28 7 14Z", "#82ddd2", cream, 1.5)
    + path("M16 4 14 14 16 27 20 14Z", "#4a9ea9")
    + line(8, 14, 24, 14, cream),
    "door": path("M5 28V12a11 11 0 0 1 22 0v16Z", brass, cream)
    + path("M8 27V13a8 8 0 0 1 16 0v14Z", navy)
    + circle(20, 19, 1.6, gold),
    "crate": rect(4, 4, 24, 24, "#886247", gold)
    + path("M7 6v20m18-20v20M9 23 23 9", "none", navy, 3),
    "plate": circle(16, 16, 11, navy, brass, 2)
    + circle(16, 16, 6.5, "#71a09b", cream, 1),
    "gate": path(
        "M5 26V9l3-6 3 6v17m3 0V9l3-6 3 6v17m3 0V9l3-6 3 6v17", "none", "#ec8c75", 2.2
    )
    + line(5, 18, 28, 18, gold, 2),
    "lever": path("M5 27h22l-3-5H8Z", gold)
    + line(15, 24, 22, 9, cream, 3)
    + circle(22, 8, 4, "#e17466"),
    "lift": rect(4, 4, 24, 24, navy, brass)
    + path("M10 24V10l-4 4m4-4 4 4m8-6v15l4-4m-4 4-4-4", "none", cream, 2),
    "bell": path("M5 24q4-3 4-9 0-8 7-8t7 8q0 6 4 9Z", gold, cream)
    + circle(16, 26, 2.4, gold),
    "gear": gear(16, 16, 14, 10),
    "lamp": path("M8 24 6 11l10-6 10 6-2 13-8 3Z", gold)
    + path("m11 13 5-4 5 4-1 8-4 2-4-2Z", cream),
}
for k, c in [
    ("courier", "#39aaa5"),
    ("sentry", "#ab70ba"),
    ("listener", "#b99163"),
    ("patrol", "#c66b60"),
    ("hunter", "#b36c7a"),
    ("lantern", "#789aba"),
]:
    v = (
        path("M16 1l4 4h-8Z", cream)
        + path("M5 26l3-10q8-7 16 0l3 10q-11 5-22 0Z", c, gold, 1)
        + path("M10 10q0-6 6-6t6 6v4q-6 7-12 0Z", cream, navy, 1.4)
    )
    if k == "courier":
        v += path("m8 10 1-4 7-3 7 4 1 4Z", c, navy) + rect(21, 18, 6, 7, gold, cream)
    if k == "sentry":
        v += path("m3 17 13 3 13-3-4 6H8Z", brass, cream)
    if k == "listener":
        v += path("m7 16-6-10 10-4-1 13Z", gold, navy) + line(3, 6, 9, 4, cream, 2)
    if k == "patrol":
        v += path("M8 10V4h15v6Z", navy, gold)
    if k == "hunter":
        v += path("m8 11-2-9 7 5m7 0 7-5-3 10M13 14l3-7 3 7-3 3Z", navy)
    if k == "lantern":
        v += path("M5 10 16 2l11 8Z", navy, gold) + rect(23, 16, 6, 8, gold, cream)
    tokens[k] = v + line(12, 12, 14, 12, navy, 1.6) + line(18, 12, 20, 12, navy, 1.6)
for k, v in tokens.items():
    (OUT / (k + ".svg")).write_text(svg(32, 32, v))
s = gear(128, 128, 100, 18)
for i in range(24):
    a = i * math.tau / 24
    s += line(
        128 + 102 * math.cos(a),
        128 + 102 * math.sin(a),
        128 + 121 * math.cos(a),
        128 + 121 * math.sin(a),
        gold,
    )
(OUT / "escapement.svg").write_text(svg(256, 256, s))
# Traced circles and registration marks on the cabinet's backing cloth.
s = ""
for i, r in enumerate([88, 138, 197, 222]):
    s += circle(220, 220, r, "none", "#a9b5b7", 0.65)
for i in range(84):
    a = math.tau * i / 84
    r = 196
    h = 7 if i % 7 == 0 else 3
    s += line(
        220 + math.cos(a) * r,
        220 + math.sin(a) * r,
        220 + math.cos(a) * (r + h),
        220 + math.sin(a) * (r + h),
        "#b2b6ad",
        0.75,
    )
for x, y in [(17, 18), (423, 18), (17, 422), (423, 422)]:
    s += line(x - 6, y, x + 6, y, "#b2b6ad")
    s += line(x, y - 6, x, y + 6, "#b2b6ad")
(OUT / "case-lining.svg").write_text(svg(440, 440, s))
# Install insignia retains the same clock-tower subject and PWA identity.
s = (
    rect(0, 0, 512, 512, navy)
    + circle(256, 246, 207, "#263f57", brass, 4)
    + circle(256, 246, 195, "none", brass, 1)
)
s += path("M120 405V211l136-108 136 108v194Z", "#624a40", gold, 4)
s += path("M99 223 256 85l157 138-14 3-143-116-143 116Z", blue, gold, 3)
for xx in [147, 332]:
    s += window(xx, 296, 30, 77, True)
s += (
    rect(190, 201, 132, 203, navy, brass)
    + circle(256, 237, 70, gold)
    + circle(256, 237, 60, cream)
)
for i in range(60):
    a = math.tau * i / 60
    r = 48 if i % 5 == 0 else 54
    s += line(
        256 + r * math.sin(a),
        237 + r * math.cos(a),
        256 + 57 * math.sin(a),
        237 + 57 * math.cos(a),
        navy,
        3 if i % 5 == 0 else 1,
    )
s += (
    path("M229 208l27 29 36-19", "none", navy, 6)
    + circle(256, 237, 5, navy)
    + window(238, 320, 36, 82, True)
)
(OUT.parent / "icon.svg").write_text(svg(512, 512, s))
