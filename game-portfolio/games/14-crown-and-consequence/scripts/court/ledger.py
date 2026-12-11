"""Engrave seals, embroidery and illuminated chapter initials from the actual records."""

import json, subprocess
from illustrate import *

code = """import {ARCS,CARDS,TRAITS,ENDINGS,ERAS} from './src/content.ts';
console.log(JSON.stringify({arcs:ARCS.map(a=>a.id),traits:TRAITS.map(t=>t.id),endings:ENDINGS.map(e=>e.id),
cards:CARDS.map(c=>({id:c.id,character:c.character,era:ARCS.find(a=>a.id===c.arc).era,variant:c.conditional?.flag,delay:!!(c.left.delay||c.right.delay)}))}));"""
data = json.loads(
    subprocess.check_output(["node", "--input-type=module", "-e", code], cwd=ROOT)
)
motifs = {
    "leaf": "M8 24Q4 6 25 4Q27 22 8 24ZM7 26L21 10M13 18L12 12M16 15L21 15",
    "waves": "M3 12Q8 7 15 12T29 12M3 18Q8 13 15 18T29 18M6 24Q11 19 17 24T27 24",
    "book": "M3 7Q10 5 16 10Q23 5 29 7L27 25Q21 23 16 27Q10 23 5 25ZM16 10V27",
    "tower": "M6 25H26M9 24V10L6 8V4H10V7H14V4H18V7H22V4H26V9L23 11V24M14 24V18Q16 14 18 18V24",
    "star": "M16 3L19 12 28 11 22 18 25 27 16 22 8 27 10 18 4 11 13 12Z",
    "gear": "M13 4H19L20 9 25 8 28 14 24 17 26 22 22 26 18 24 14 28 10 24 6 25 4 19 8 16 5 11 10 8ZM12 16Q12 10 18 11Q24 14 20 20Q14 24 12 16Z",
    "boat": "M3 19H29L23 25H9ZM15 4V19M17 5Q24 11 24 16H17ZM12 8L6 16H12Z",
    "candle": "M11 25H21M13 24V14H19V24M16 12Q9 9 17 3Q18 7 20 9Q20 12 16 12Z",
    "key": "M13 17L6 25 8 27 12 24 10 22 16 17M13 11Q15 3 22 6Q29 11 22 17Q14 20 13 11Z",
    "sun": "M8 16Q8 8 16 8Q24 8 24 16Q24 24 16 24Q8 24 8 16ZM16 2V5M2 16H5M27 16H30M16 27V30M5 5L8 8M25 25L27 27M5 27L8 24M24 8L27 5",
    "feather": "M5 28L22 7M8 23Q5 7 23 4Q30 15 16 21L11 21M15 15L21 14",
    "tree": "M13 27H21L18 23V17Q29 21 28 13Q27 9 22 10Q23 3 17 3Q10 2 10 9Q3 7 4 14Q5 20 14 17V23Z",
    "sword": "M6 26L12 20M7 17L16 25M12 19L22 5 27 3 26 10 15 22",
    "table": "M4 13H28V17H4ZM8 17V25M24 17V25M11 10Q11 5 16 5Q21 5 21 10Z",
    "crown": "M4 9L11 15 16 5 21 15 28 9 24 24H8ZM8 20H24",
    "bell": "M7 21Q11 19 11 12Q11 6 16 6Q21 7 21 13Q21 19 25 21ZM11 24H21M16 6V3",
    "ear": "M8 14Q6 6 14 4Q24 2 24 12Q24 16 18 19Q15 21 15 24Q12 29 8 24M12 13Q12 8 16 8Q22 9 19 14L15 17",
    "hand": "M8 24L4 16Q4 13 7 14L11 17V7Q12 4 14 7V14L15 5Q17 2 18 6V14L20 8Q23 6 23 10L22 17L26 13Q29 12 27 17L22 25Q15 30 8 24Z",
    "eye": "M3 16Q15 4 29 16Q16 28 3 16ZM12 16Q12 11 16 11Q21 11 21 16Q21 21 16 21Q12 21 12 16Z",
}
keys = data["traits"] + data["endings"] + [c["id"] for c in data["cards"] if c["delay"]]
meaning = [
    "ear",
    "key",
    "candle",
    "sword",
    "eye",
    "hand",
    "tower",
    "leaf",
    "tree",
    "waves",
    "book",
    "tower",
    "star",
    "gear",
    "boat",
    "candle",
    "key",
    "sun",
    "boat",
    "feather",
    "sword",
    "table",
    "crown",
    "tower",
]
arcArt = [
    "waves",
    "bell",
    "leaf",
    "tree",
    "feather",
    "gear",
    "boat",
    "tree",
    "sun",
    "star",
    "crown",
    "candle",
]


def emblem(k):
    return path(motifs[k], "none", "#edd3a0", 1.8)


def wax(i, key):
    rng = random.Random(i + 216)
    edge = []
    for n in range(66):
        a = n * math.tau / 66
        r = 14.7 + rng.random() * 1.25
        edge.append(f"{16+math.cos(a)*r:.2f} {16+math.sin(a)*r:.2f}")
    outline = "M" + "L".join(edge) + "Z"
    symbol = (
        meaning[i]
        if i < len(meaning)
        else arcArt[data["arcs"].index(key.split("-")[0])]
    )
    return (
        path(outline, ["#964d3d", "#855139", "#964f46"][i % 3], "#4b3027", 0.65)
        + circle(16, 16, 12.5, "none", "#d28a65", 0.7)
        + circle(16, 16, 11, "none", "#643a2d", 0.8)
        + group(emblem(symbol), "translate(4 4) scale(.75)")
    )


symbols = ""
atlas = ""
for i, key in enumerate(keys):
    token = wax(i, key)
    symbols += f'<symbol id="{key}" viewBox="0 0 32 32">{token}</symbol>'
    atlas += group(token, f"translate({i%10*32} {i//10*32})")
for i, c in enumerate([c for c in data["cards"] if c.get("variant")]):
    # A shoulder favour fastened with the arc's embroidered badge.
    tone = ["#b09264", "#8a5848", "#72857b", "#aa7858"][i % 4]
    favor = (
        path("M140 166L151 162 178 198 168 209Z", tone, INK, 1)
        + path("M145 167L172 203M149 165L176 200", "none", GOLD, 0.8)
        + group(
            wax(
                24
                + next(
                    (
                        j
                        for j, k in enumerate(keys[24:])
                        if k.split("-")[0] == c["id"].split("-")[0]
                    ),
                    0,
                ),
                c["id"],
            ),
            "translate(145 174) scale(.52)",
        )
    )
    symbols += f'<symbol id="variant-{c["id"]}" viewBox="0 0 240 256">{favor}</symbol>'
(ART / "ledger.svg").write_text(svg(64, 64, symbols))
raster(svg(320, 160, atlas), 2560, 1280, ART / "wax-register.webp")
glyphs = {
    "F": "M6 6H25L24 10H13V15H22L20 18H13V26L9 29 6 26 8 24V10Z",
    "B": "M6 6H19Q29 7 22 16Q31 22 21 27H7L9 24V10ZM14 10V15H19Q23 12 20 10ZM14 18V24H20Q25 21 20 18Z",
    "S": "M25 6L23 12Q16 6 11 12Q11 14 19 16Q28 19 24 25Q18 31 6 26L8 21Q16 27 21 22Q20 20 12 18Q3 15 8 8Q14 3 21 7Z",
    "T": "M5 6H27L25 12 22 10H19V25L15 29 12 26 14 23V10H9L5 13Z",
}
for i, ch in enumerate("FFBSTS"):
    initial = (
        path("M1 1H31V31H1Z", ["#914d3b", "#566857", "#485861"][i % 3], GOLD, 0.65)
        + star(5, 25, 2)
        + star(25, 5, 1.8)
        + path(glyphs[ch], GOLD, INK, 0.65)
    )
    (ART / f"initial-{i}.svg").write_text(svg(32, 32, initial, (64, 64)))
