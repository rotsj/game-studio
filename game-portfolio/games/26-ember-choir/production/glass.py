"""Build the Ember Choir window cartoons with Inkscape and Pillow."""

import json
import random
import subprocess
import tempfile
from pathlib import Path
import numpy as np
from PIL import Image
from panes import paint
from wall import paint as paint_wall

OUT = Path(__file__).resolve().parents[1] / "public/glass"
OUT.mkdir(exist_ok=True)
rng = random.Random(2681)


def path(d, fill, stroke="none", sw=1):
    return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" stroke-linejoin="round" stroke-linecap="round"/>'


def circle(x, y, r, fill, stroke="none", sw=1):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>'


def group(parts, transform):
    return f'<g transform="{transform}">{parts}</g>'


def svg(w, h, parts):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">{parts}</svg>'


def raster(source, w, h):
    with tempfile.TemporaryDirectory() as d:
        target = Path(d) / "cartoon.svg"
        target.write_text(source)
        subprocess.run(
            [
                "inkscape",
                str(target),
                "--export-filename=" + d + "/r.png",
                "-w",
                str(w),
                "-h",
                str(h),
            ],
            capture_output=True,
            check=True,
        )
        return Image.open(d + "/r.png").convert("RGBA")


def glassgrain(w, h, amp, seed):
    randoms = np.random.default_rng(seed)

    def field(pitch):
        small = Image.fromarray(
            randoms.integers(
                0, 255, (max(2, h // pitch), max(2, w // pitch)), dtype=np.uint8
            )
        )
        return (
            np.asarray(small.resize((w, h), Image.Resampling.BICUBIC)).astype(float)
            / 128
            - 1
        )

    return amp * (0.6 * field(11) + 0.4 * field(47) + 0.42 * field(2) + 0.16 * field(1))


def finish(image, name, grit=8):
    arr = np.array(image)
    shade = glassgrain(image.width, image.height, grit, 74)
    arr[:, :, :3] = np.clip(arr[:, :, :3].astype(float) + shade[:, :, None], 0, 255)
    Image.fromarray(arr).save(OUT / name, quality=88, method=6)


lead = "#332831"
voice_data = [
    (
        "pink",
        ["#ac3357", "#e85472", "#ff9aa0", "#ffddad"],
        "M31 3 C37 17 29 20 40 29 Q47 26 45 18 C60 36 53 54 34 58 C9 62 4 43 15 29 Q15 39 22 36 C16 24 29 18 31 3Z",
        [
            ("M31 5Q32 20 26 31L18 43L15 31Q10 53 28 56Q18 45 30 33Z", 2),
            ("M40 29C43 40 34 45 34 54Q49 50 49 35L46 26Z", 0),
            ("M32 31Q37 42 31 48L27 54Q22 47 25 41Z", 3),
        ],
    ),
    (
        "lime",
        ["#476c49", "#87b862", "#d2e58e", "#f1ebbd"],
        "M8 11Q31 10 30 39Q34 15 56 8Q60 40 39 47L31 56L24 52L26 43Q7 40 8 11Z",
        [
            ("M10 13L27 37Q28 19 10 13Z", 2),
            ("M56 10L38 36L31 48L39 44Q53 39 56 10Z", 0),
            ("M54 13Q38 20 34 36L42 32Z", 2),
            ("M10 15L17 33L25 39Z", 0),
        ],
    ),
    (
        "gold",
        ["#9e5433", "#d59448", "#f1c568", "#ffe9a0"],
        "M29 9Q32 2 36 9L36 13Q44 16 45 27L47 38L54 44Q35 50 10 45L18 38L21 25Q22 16 29 13Z M26 48Q32 62 39 48Z",
        [
            ("M28 16Q24 21 24 32L20 39L29 37Q26 28 31 16Z", 3),
            ("M35 14Q44 21 42 31L46 40L39 38Z", 0),
            ("M14 44Q33 38 51 44Q31 47 14 44Z", 2),
        ],
    ),
    (
        "wild",
        ["#52728a", "#89abba", "#d1e6df", "#fff2ca"],
        "M32 3L38 24L59 31L39 39L32 60L24 39L4 32L25 24Z",
        [
            ("M32 5L31 31L25 24Z", 3),
            ("M57 31L31 31L38 24Z", 2),
            ("M31 31L38 39L32 58Z", 0),
            ("M7 32L31 31L24 39Z", 0),
            ("M32 24L38 31L31 39L25 32Z", 3),
        ],
    ),
]


def creature(idx, frame):
    _, colors, outline, cuts = voice_data[idx]
    pulse = [0, 0.08, 0.12, 0.2, 0.16, 0.08][frame]
    body = path(outline, colors[1], lead, 3.3)
    body += "".join(path(d, colors[c], lead, 1.1) for d, c in cuts)
    if idx != 3:
        # Faces keep the character visibly singing inside the silhouette's lower pane.
        for x in [27, 36]:
            body += path(f"M{x - 2} 34q1.5 -2.5 3 0", "none", lead, 1.6)
        body += f'<ellipse cx="32" cy="39" rx="{1.6 + pulse * 3}" ry="{1.2 + pulse * 13}" fill="{lead}"/>'
    body += path(
        "M21 49q3 3 6 3"
        if idx == 0
        else "M38 24l4 -6"
        if idx == 1
        else "M24 26l2 -5"
        if idx == 2
        else "M29 26l3 -8",
        "none",
        colors[3],
        1.3,
    )
    aura = "" if not frame else path(outline, "none", "#fff1b9", 2.6)
    return group(
        aura + body,
        f"translate(32 32) scale({0.91 + pulse * 0.28} {0.91 + pulse * 0.4}) translate(-32 -32)",
    )


atlas = Image.new("RGBA", (864, 576))
for y in range(4):
    source = svg(
        384,
        64,
        "".join(group(creature(y, x), f"translate({64 * x} 0)") for x in range(6)),
    )
    atlas.paste(raster(source, 864, 144), (0, y * 144))
finish(atlas, "voices.webp")
(OUT / "voices.json").write_text(
    json.dumps(
        {
            "tile": [144, 144],
            "rows": [x[0] for x in voice_data],
            "columns": ["rest", "selected", "sung-1", "sung-2", "sung-3", "sung-4"],
            "pivot": [72, 72],
        }
    )
)


# Stone ribs, glazed upper stories, organ gallery and tall, foreshortened crossing.
def lancet(cx, bottom, width, height, bright):
    x = width / 2
    y = -height
    peak = 0.66 * y
    lead = "#28232c"
    silhouette = f"M{-x} 0V{peak}Q{-x} {y * 0.84} 0 {y}Q{x} {y * 0.84} {x} {peak}V0Z"
    result = path(silhouette, "#5a4851", "#282129", max(2, width * 0.08))
    palette = (
        ["#335267", "#b87253", "#ba9972", "#7c677a", "#7f8892"]
        if bright
        else ["#423b49", "#55434c", "#53464b", "#5d5357"]
    )
    for k in range(4):
        lo = peak * (k / 4)
        hi = peak * ((k + 1) / 4)
        for j in [-1, 1]:
            result += path(
                f"M0 {lo}L{x * j} {lo}V{hi}L0 {hi}Z",
                rng.choice(palette),
                lead,
                width * 0.035,
            )
            result += path(f"M0 {lo}l{x * j} {hi - lo}", "none", lead, width * 0.025)
    result += path(
        f"M0 0V{y * 0.89} M{-x} {peak}Q0 {peak * 0.94} 0 {y * 0.87}Q0 {peak * 0.94} {x} {peak}",
        "none",
        lead,
        width * 0.055,
    )
    return group(result, f"translate({cx} {bottom})")


def rose(radius):
    dark = "#302731"
    brass = "#c9a477"
    r = circle(0, 0, 100, "#50414b", brass, 1.3) + circle(
        0, 0, 96, "#27242c", "#977b64", 2
    )
    colors = ["#d9926b", "#b66577", "#d8ab7a", "#7f99a2", "#749187", "#ae7582"]
    for i in range(12):
        a = i * 30
        l = path(
            "M0 -88Q12 -83 15 -70Q16 -58 8 -48L0 -35L-8 -48Q-16 -60 -15 -70Q-12 -84 0 -88Z",
            colors[i % 6],
            dark,
            2.4,
        )
        l += path("M0 -86L3 -68L0 -54L-5 -66Z", "#f6cea0", dark, 1.4)
        l += path("M0 -53L9 -64L11 -74M0 -53L-9 -62", "none", dark, 1.6)
        l += path("M15 -84L23 -89L28 -76L22 -65Z", colors[(i + 3) % 6], dark, 2)
        l += circle(0, -92.1, 1.55, brass)
        r += group(l, f"rotate({a})")
    r += circle(0, 0, 35, "#8e7156", dark, 3) + circle(0, 0, 31, "#382e39", brass, 1)
    r += group(creature(0, 1), "translate(-29 -29) scale(.9)")
    return group(r, f"scale({radius / 100})")


parts = '<defs><radialGradient id="sky"><stop stop-color="#997765"/><stop offset=".43" stop-color="#705360"/><stop offset="1" stop-color="#29242e"/></radialGradient><linearGradient id="beam" x2=".6" y2="1"><stop stop-color="#ffdfaa" stop-opacity=".28"/><stop offset="1" stop-color="#e7b598" stop-opacity="0"/></linearGradient></defs><rect width="768" height="1024" fill="url(#sky)"/>'
# Central apse and three lancets with an oculus.
for x in [242, 284, 328, 384, 440, 484, 526]:
    y = 560 - abs(x - 384) * 0.35
    parts += lancet(x, y, 32 if x != 384 else 42, 218 if x == 384 else 158, True)
parts += group(rose(98), "translate(384 226)")
for depth, (left, top, bottom) in enumerate(
    [(215, 108, 604), (141, 4, 705), (44, -152, 866), (-101, -310, 1080)]
):
    for side in [1, -1]:
        r = ""
        for j in range(3):
            at = left + j * 7
            r += path(
                f"M{at} {bottom}V{top + 188}Q{at + 1} {top + 75} 384 {top - 5 + j * 5}",
                "none",
                ["#39313c", "#776363", "#443847"][j],
                7 + j,
            )
        for y in range(top + 210, bottom - 16, 30):
            r += path(f"M{left - 7} {y}l33 5", "none", "#3c313b", 1.4)
        r += path(f"M{left - 10} {bottom}l-6 10h48l-7 -10Z", "#53444a", "#2f2931", 2)
        r += path(f"M{left - 9} {top + 182}l3 10h28l4 -10Z", "#7b6662", "#41343c", 2.1)
        if depth < 3:
            r += lancet(left - 29, top + 385, 34, 132, depth == 0)
        parts += r if side == 1 else group(r, "translate(768 0) scale(-1 1)")
# Choir stalls, carved finials, paving seams and atmosphere in perspective.
for i in range(12):
    for mirror in [False, True]:
        x = 285 - i * 26
        y = 555 + i * 24
        stall = path(
            f"M{x} {y}l-7 -20l-3 15l-3 -4l-6 17v36l21 -6Z", "#372d36", "#241f27", 2
        )
        stall += path(f"M{x - 16} {y + 6}l11 -5v21l-11 5Z", "#4a3940", "#281e26", 1)
        parts += group(stall, "translate(768 0) scale(-1 1)") if mirror else stall
for x in range(-800, 1700, 117):
    parts += path(f"M384 542L{x} 1024", "none", "#54454a", 2)
for j in range(1, 15):
    y = 551 + j * j * 2.6
    parts += path(f"M0 {y}Q384 {y + 7} 768 {y}", "none", "#55464c", 2)
parts += path("M312 170L423 168L702 835L480 761Z", "url(#beam)") + path(
    "M350 166L379 167L603 746L550 716Z", "url(#beam)"
)
finish(raster(svg(768, 1024, parts), 768, 1024), "nave.webp", 12)
finish(
    raster(svg(240, 240, group(rose(112), "translate(120 120)")), 384, 384),
    "rose.webp",
    7,
)

# Physical window details: six quatrefoil bosses and cast outer corner mounts.
symbols = {
    "seal": "M12 3L20 8V15L12 21L4 15V8Z M8 10L12 8L16 10L16 14L12 16L8 14Z",
    "armor": "M4 5L12 2L20 5V12Q19 17 12 22Q5 17 4 12Z M8 7v6l4 4l4 -4V7",
    "rescue": "M4 20h16 M6 19V9Q7 3 12 2Q18 4 18 9v10 M9 17l1 -5h4l1 5 M12 8v1",
    "ember": "M12 2Q16 9 13 11Q19 9 18 7Q24 16 16 21Q8 24 4 17Q1 12 8 8Q7 14 10 13Z",
    "boss": "M2 7L8 10L12 3L16 10L22 7L19 18H5Z M6 21H18",
    "switch": "M3 17h18v4H3Z M8 17L16 6 M15 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0",
    "chorister": "M5 20V8l12 -4v12 M5 17q-5 -1 -4 3q1 4 5 1 M17 13q-5 -1 -4 3q1 4 5 1",
    "spark": "M14 2L4 14H10L8 22L20 9H14Z",
    "candle": "M8 20V10h8v10Z M12 2q6 6 0 7q-4 -1 0 -7 M5 22h14",
    "ward": "M3 11q4 -8 9 -9q6 2 9 9q-3 8 -9 11q-6 -3 -9 -11Z M7 11l5 -4l5 4l-5 5Z",
    "turn": "M5 3h14 M6 4Q7 10 12 12Q17 15 18 20 M18 4Q17 10 12 12Q7 15 6 20 M5 21h14",
    "pressure": "M3 18a9 9 0 1 1 18 0 M12 15l5 -6 M7 19h10",
    "resonance": "M12 2L18 12L12 22L6 12Z M12 8v8",
}
sym = ""
for key, d in symbols.items():
    sym += f'<symbol id="{key}" viewBox="0 0 24 24">{path(d, "none", "currentColor", 1.8)}</symbol>'
(OUT / "symbols.svg").write_text(svg(24, 24, sym))
for n, (family, d) in enumerate(list(symbols.items())[:6]):
    filigree = path(
        "M1 18V1H18L13 4H7L4 7V13Z M47 30V47H30L35 44H41L44 41V35Z",
        "#bd9972",
        "#3a2b34",
        1.1,
    )
    filigree += path("M1 35L4 31V40L8 44H17L13 47H1Z", "#866c5c", "#302534", 1)
    filigree += path("M28 1H47V19L41 23L25 8Z", "#463642", "#d0ab7e", 1.1)
    filigree += group(path(d, "none", "#fff0c8", 2.5), "translate(30 1) scale(.66)")
    (OUT / f"{family}.svg").write_text(svg(48, 48, filigree))
    motif = path(
        "M0 9H65l10 -6h30l10 6h65 M0 13h62l11 -7h34l11 7h62", "none", "#a5896f", 1
    ) + group(path(d, "none", "#cdb698", 1.6), "translate(81 1) scale(.75)")
    (OUT / f"tracery-{family}.svg").write_text(svg(180, 20, motif))
grain = np.uint8(127 + glassgrain(512, 512, 68, 634))
Image.fromarray(grain).save(OUT / "grain.webp", quality=74)
sweep = Image.new("RGBA", (320, 64))
for frame in range(5):
    x = -35 + frame * 26
    strip = path(f"M{x} 0h23l-29 64h-24Z", "#fff1be")
    sweep.paste(raster(svg(64, 64, strip), 64, 64), (frame * 64, 0))
sweep.save(OUT / "sweep.webp", lossless=True)

# Preserve PWA names and maskable safe zone while matching the title window.
icon = svg(
    256,
    256,
    '<rect width="256" height="256" fill="#211b24"/>'
    + group(rose(100), "translate(128 128)"),
)
(OUT.parent / "icon.svg").write_text(icon)
for size, file in [
    (512, "icon-512.png"),
    (192, "icon-192.png"),
    (180, "apple-touch-icon.png"),
]:
    raster(icon, size, size).save(OUT.parent / file, optimize=True)
paint(OUT)
paint_wall(OUT)
