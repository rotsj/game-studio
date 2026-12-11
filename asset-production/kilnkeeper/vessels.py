"""Wheel-thrown profile plates. --masters DIR also exports the transparent 512px source states."""

import argparse
import random
from pathlib import Path
from PIL import Image
from workshop import OUT, svg, rect, path, line, ellipse, circ, raster, group, INK

# Coordinates are relative to the center line. Four neck/shoulder/foot proportions per form.
FORMS = {
    "beaker": (27, 38, 21, 86),
    "mug": (25, 30, 23, 73),
    "basin": (49, 45, 18, 60),
    "footed": (43, 42, 18, 68),
    "bottle": (13, 30, 22, 107),
    "urn": (18, 39, 19, 99),
}
GLAZES = {
    "ochre": ("#cf8744", "#f4c778", "#884228", "#ffe2a8", "#844729"),
    "jade": ("#74a49b", "#c4d6b1", "#315c61", "#ecdfb0", "#365f65"),
    "chalk": ("#ded1aa", "#f9e9c2", "#948771", "#597c98", "#34556e"),
}
STATES = ["raw", "exact", "near", "cracked", "finished"]


def vessel(form, variant, glaze, state):
    lip, belly, foot, height = FORMS[form]
    lip += [-2, 1, -1, 3][variant]
    belly += [1, -2, 3, -1][variant]
    h = height + [0, 5, -4, 1][variant]
    foot += [1, 0, -1, 2][variant]
    y = 116 - h

    def side(sign):
        def p(x, y):
            return f"{64+sign*x:.1f} {y:.1f}"

        if form in ("bottle", "urn"):
            return f"C{p(lip*.8,y+12)} {p(lip*.75,y+19)} {p(lip+1,y+h*.24)}C{p(belly+9,y+h*.43)} {p(belly+5,84)} {p(foot,108)}"
        if form in ("basin", "footed"):
            return f"C{p(lip+2,y+h*.25)} {p(belly*.72,97)} {p(foot-2,105)}"
        return f"C{p(lip+2,y+h*.27)} {p(belly,92)} {p(foot,108)}"

    # Make the opposite curve by mirroring a half-profile around the spindle.
    half = (
        f"M64 {y}H{64+lip}"
        + side(1)
        + f"Q{64+foot-2} 112 {64+foot} 115Q{64+foot/2} 118 64 117Z"
    )
    outline = f'<path id="half" d="{half}"/><g id="body"><use href="#half" xlink:href="#half"/><use href="#half" xlink:href="#half" transform="translate(128) scale(-1 1)"/></g>'
    clay, light, shade, slip, ink = GLAZES[glaze]
    fired = state in ("exact", "finished")
    if state == "raw":
        light = {"ochre": "#e5bf87", "jade": "#bbcbad", "chalk": "#e8dabe"}[glaze]
    yband = y + h * 0.39
    # Inlaid or dipped band with irregular slip drips, wheel chatter and four hand-carved ornament plates.
    rng = random.Random(310 + variant * 3 + list(FORMS).index(form))
    b = [
        rect(0, 0, 128, 128, "url(#clay)"),
        path(
            f"M0 {yband-15}Q43 {yband-19} 67 {yband-14}T128 {yband-15}V{yband+26}Q96 {yband+22} 90 {yband+27}t-14 -1q-3 15 -7 0q-18 -5 -34 -1t-35 -1Z",
            clay,
        ),
        line(f"M0 {yband-14}Q58 {yband-7} 128 {yband-13}", slip, 2.1),
        line(f"M0 {yband+19}Q61 {yband+28} 128 {yband+19}", ink, 1.3),
    ]
    for k in range(-2, 9):
        x = 6 + k * (15 if variant % 2 == 0 else 17)
        offset = ((x - 64) / 46) ** 2 * -3
        pattern = [
            [
                path("M0 10Q-9 5 -7 -1Q3 0 0 10M1 7Q0 -2 9 -5Q10 2 1 7Z", slip),
                line("M-3 15 3 2", ink, 1.2),
            ],
            [line("M-8 9Q-2 2 0 -7Q3 3 9 10", slip, 2.4), circ(0, 7, 1.9, ink)],
            [
                path("M0 -7Q8 -1 8 4Q5 9 0 11Q-6 7 -8 3Q-6 -2 0 -7", slip),
                line("M0 -3 0 7", ink, 1.1),
            ],
            [
                line("M-8 10Q-2 10 1 4T8 -5M-6 4Q-4 -1 -2 -1", slip, 2.6),
                circ(5, 9, 1.6, ink),
            ],
        ][(variant + list(GLAZES).index(glaze)) % 4]
        b.append(group(pattern, f"translate({x} {yband+offset:.1f})"))
    for i in range(23):
        yy = y + 3 + i * (h - 5) / 23
        b.append(
            path(
                f"M18 {yy:.1f}Q64 {yy+6:.1f} 111 {yy-1:.1f}",
                "none",
                shade,
                0.45,
                'opacity=".36"',
            )
        )
    for i in range(175):
        x = rng.uniform(14, 114)
        yy = rng.uniform(y, 116)
        b.append(
            ellipse(
                f"{x:.2f}",
                f"{yy:.2f}",
                rng.choice([".45", ".62", ".75"]),
                ".48",
                rng.choice([shade, light, clay]),
            )
        )
    b.extend(
        [
            path(
                "M76 0Q96 51 84 94Q80 111 74 119H128V0Z", shade, extra='opacity=".27"'
            ),
            path("M17 0H43Q24 72 46 118H0V0Z", shade, extra='opacity=".20"'),
            path("M16 106Q64 117 115 106V128H0Z", "#b07751"),
            line("M24 111Q62 122 102 111", ink, 1.8),
        ]
    )
    if fired:
        b.extend(
            [
                path(
                    f"M{54-lip*.36} {y+7}q-5 5 -5 {min(18,h/3)}q6 -5 7 -14z", "#fff0bd"
                ),
                line(f"M{49-lip*.32} {y+30}l-1 4", "#f9edd4", 2.4),
            ]
        )
    elif state == "near":
        b.append(
            path(
                f"M37 {y+10}q10 -8 13 1t-4 18q-8 11 -15 5t6 -24z",
                "#bcad89",
                extra='opacity=".66"',
            )
        )
    if state == "cracked":
        crack = f"M69 {y-4}l-5 {h*.19} 7 6 -12 {h*.15} 6 6 -11 {h*.19} 4 9 -4 13"
        b += [
            line(crack, "#e1bd89", 4.4),
            line(crack, "#342c29", 2.8),
            line(f"M60 {y+h*.49}l-11 -7 -5 2", "#423832", 1.8),
        ]
    defs = (
        "<defs>"
        + outline
        + f'<linearGradient id="clay"><stop stop-color="{shade}"/><stop offset=".23" stop-color="{light}"/><stop offset=".48" stop-color="{clay}"/><stop offset=".76" stop-color="{clay}"/><stop offset="1" stop-color="{shade}"/></linearGradient><clipPath id="crop"><path d="{half}"/><path d="{half}" transform="translate(128) scale(-1 1)"/></clipPath></defs>'
    )
    items = [ellipse(65, 118, belly * 0.88, 4, "#42362a")]
    if form == "mug":
        d = f"M{64+lip-3} {y+11}Q120 {y-1} 107 {y+36}Q101 {y+49} {64+belly-8} {y+48}"
        items += [
            line(d, ink, 10),
            line(d, clay, 6),
            line(f"M{64+lip+5} {y+10}q19 -7 16 8", light, 1.7),
        ]
    items += [
        '<g clip-path="url(#crop)">' + "".join(b) + "</g>",
        ellipse(64, y, lip + 1, 4.0, ink),
        ellipse(64, y - 1, lip + 1, 3.8, light),
        ellipse(64, y - 1, lip - 2, 2.45, shade),
        line(f"M{65-lip} {y-.5}q{lip*.85} 5 {lip*1.6} 1", slip, 1),
    ]
    if state == "cracked":
        items.append(path(f"M66 {y-5}l6 1 -6 8z", "#463730"))
    # A thin, uneven key line keeps the shoulder distinct against the orange firebrick.
    for sign in (-1, 1):
        items.append(line(f"M{64+sign*lip} {y+1}" + side(sign), ink, 1.35))
    items.append(line(f"M{64-foot} 115Q64 120 {64+foot} 115", ink, 1.5))
    if state == "finished":
        items.extend(
            [ellipse(64, 100, 6, 5, ink), line("M61 101l2 2 4 -5", light, 1.3)]
        )
    drawing = "".join(items)
    if state == "cracked":
        seam = (
            f"M69 0V{y-4}l-5 {h*.19} 7 6 -12 {h*.15} 6 6 -11 {h*.19} 4 9 -4 13L50 128"
        )
        defs += f'<defs><clipPath id="shard-left"><path d="{seam}H0V0Z"/></clipPath><clipPath id="shard-right"><path d="{seam}H128V0Z"/></clipPath></defs>'
        drawing = group(
            ['<g clip-path="url(#shard-left)">' + drawing + "</g>"],
            "translate(-1 0) rotate(-1 60 112)",
        ) + group(
            ['<g clip-path="url(#shard-right)">' + drawing + "</g>"],
            "translate(2 2) rotate(2 62 110)",
        )
    return svg(128, 128, defs + drawing)


def build(masters=None, plates=None):
    if masters:
        masters.mkdir(exist_ok=True, parents=True)
    for form in FORMS:
        for glaze in GLAZES:
            atlas = Image.new("RGBA", (128 * 11, 128 * 4))
            for n in range(4):
                frames = []
                for name in STATES:
                    filename = f"{form}-{n}-{glaze}-{name}.webp"
                    if plates:
                        with Image.open(plates / filename) as source:
                            img = source.convert("RGBA")
                    else:
                        img = raster(vessel(form, n, glaze, name), 512, 512)
                    if masters:
                        img.save(masters / filename, lossless=True)
                    frames.append(img.resize((128, 128), Image.Resampling.LANCZOS))
                # Six registered frames under the closing door. Each reveal selects its authoritative final plate.
                for k in range(6):
                    base = Image.blend(frames[0], frames[1], k / 5)
                    pixels = Image.new("RGBA", base.size, (241, 153, 69, 0))
                    pixels.putalpha(
                        base.getchannel("A").point(
                            lambda alpha: round(alpha * (5 - abs(k * 2 - 5)) * 0.054)
                        )
                    )
                    frames.append(Image.alpha_composite(base, pixels))
                for i, img in enumerate(frames):
                    atlas.paste(img, (128 * i, 128 * n))
            filename = OUT / f"{form}-{glaze}"
            atlas.save(filename.with_suffix(".webp"), method=5, quality=84)
            atlas.quantize(colors=170, method=Image.Quantize.FASTOCTREE).save(
                filename.with_suffix(".png"), optimize=True
            )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--masters", type=Path)
    parser.add_argument(
        "--plates", type=Path, help="pack pre-rendered 512px source states"
    )
    options = parser.parse_args()
    build(options.masters, options.plates)
