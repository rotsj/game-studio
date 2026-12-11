"""Render original Mosswood plates, alpha effects and an actual Root Tyrant encounter."""

import json
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path[:0] = [str(ROOT.parent / "tools"), str(ROOT / "source")]
from art import (
    SIZES,
    circ,
    embed,
    group,
    job,
    label,
    path,
    rect,
    render,
    save_json,
    svg,
)
from illustration import card_art, leaf, tyrant, woodland

SOURCE, OUT, PREV = (ROOT / name for name in ("source", "exports", "previews"))
C = {"trail": "#356959", "thorn": "#914e47", "seed": "#647437"}
GLYPHS = {
    "trail": "M-6 7Q5 3-2-2t6-7m-6 3L-6-4",
    "thorn": "M-5 8L4-8 3-1 7-1 0 2Z",
    "seed": "M-6 7Q-8-7 6-8Q8 5-6 7Zm0 0L3-5",
}


def effect(name, frame):
    u = frame / 3
    if name == "card-play":
        a = [path(f"M{12 + 26 * u} 100Q55 42 {85 + 20 * u} 31", "none", "#467158", 2.4)]
        for i in range(5):
            a.append(
                leaf(
                    21 + i * 12 + 16 * u,
                    88 - i * 10,
                    -60 + i * 20 + u * 30,
                    14 - 6 * u,
                    5,
                    "#abc17a",
                    "#f7e5a5",
                )
            )
    elif name == "impact":
        a = []
        for i in range(12):
            r = 10 + u * 18
            a.append(
                group(
                    [
                        path(
                            f"M-3 {-r}l1 {-18 + 5 * (i % 3)} 6-7-2 18Z",
                            "#ac5246" if i % 2 else "#f7cb81",
                            "#4d3e32",
                            0.9,
                        )
                    ],
                    f"translate(64 64) rotate({i * 30 + 6})",
                )
            )
    else:
        a = []
        for i in range(8):
            a.append(
                group(
                    [
                        path(
                            f"M0-5Q{-14 - 6 * u} {-27 - 23 * u} 0 {-31 - 23 * u}Q{13 + 6 * u} {-27 - 23 * u} 0-5Z",
                            "#f0c672",
                            "#557656",
                            1.8,
                        ),
                        path(f"M0-9l1 {-13 - 23 * u}", "none", "#a27b4f", 1.2),
                    ],
                    f"translate(64 64) rotate({i * 45 - 14 + 12 * u})",
                )
            )
        a.append(circ(64, 64, 5 + 3 * u, "#fbebae", "#785c3f", 1.4))
    return group(
        a, extra=f'opacity="{(1 - 0.42 * u) if name != "bloom" else 0.85:.2f}"'
    )


def preview(w, h, s, thumb):
    compact = w == 320
    margin = 12 if compact else 16
    inner = w - 2 * margin
    stage = 120 if compact else 190
    top = 57 if compact else 79
    a = [
        rect(0, 0, w, h, "#e6dfc3"),
        rect(0, 0, 6, h, "#355144"),
        label(
            margin + 3, 22, "CHAPTER 1  /  4", 10, "#48624c", weight="bold", spacing=1.6
        ),
        label(
            margin + 2,
            top - 5,
            "Mosswood",
            27 if compact else 37,
            "#263d33",
            "Georgia,serif",
        ),
        label(
            w - margin,
            top - 8,
            "TRAIL  03 / 12",
            10,
            "#55604c",
            anchor="end",
            spacing=1,
        ),
    ]
    a.append(
        f'<defs><clipPath id="window"><rect x="{margin}" y="{top}" width="{inner}" height="{stage}" rx="7"/></clipPath></defs>'
    )
    scene = []
    for layer in ("backdrop", "midground"):
        scene.append(embed(thumb / f"woodland-{layer}.png", margin, top, inner, stage))
    gh = stage * 1.03
    scene.append(
        embed(
            thumb / "guardian-root-tyrant.png",
            (w - gh * 4 / 3) / 2,
            top + stage * 0.015,
            gh * 4 / 3,
            gh,
        )
    )
    scene.append(embed(thumb / "woodland-foreground.png", margin, top, inner, stage))
    a.append(group(scene, extra='clip-path="url(#window)"'))
    y = top + stage
    a.extend(
        [
            rect(margin, y - 2, inner, 42, "#294338", 3),
            label(margin + 9, y + 15, "Root Tyrant", 16, "#fff0c8", "Georgia,serif"),
            label(
                margin + 9,
                y + 31,
                "Root armor · Hold 4 guard before striking",
                10,
                "#d7dfba",
            ),
            label(
                w - margin - 8,
                y + 15,
                f"{s['foe']} HP",
                12,
                "#fff0c8",
                weight="bold",
                anchor="end",
            ),
            label(
                w - margin - 8,
                y + 31,
                f"{s['intent']} incoming",
                10,
                "#f2ce89",
                anchor="end",
            ),
        ]
    )
    y += 63
    a.extend(
        [
            label(
                margin + 2,
                y,
                f"Spirit {s['spirit']}  ·  Guard {s['guard']}  ·  Light {s['energy']}",
                13,
                "#344e3e",
                weight="bold",
            ),
            label(w - margin, y, f"{s['dusk']} to dusk", 12, "#715541", anchor="end"),
        ]
    )
    hand_y = h - 218 if compact else h - 263
    # The held page is enlarged above the hand, as in section 5 of the production brief.
    page_top = y + 12
    ph = hand_y - page_top - 9
    ph = min(ph, (inner - 118) * 1.5)
    pw = ph * 2 / 3
    a.extend(
        [
            rect(margin, page_top, inner, ph, "#d5cba9", 4),
            embed(thumb / "card-fern.png", margin + 7, page_top + 2, pw, ph - 4),
        ]
    )
    tx = margin + pw + 15
    cy = page_top + ph / 2
    a.extend(
        [
            label(
                tx,
                cy - 17,
                "SELECTED  ·  TRAIL",
                10,
                "#496749",
                weight="bold",
                spacing=1,
            ),
            label(tx, cy + 4, "Fern path", 21, "#293f32", "Georgia,serif"),
            label(tx, cy + 22, s["cards"][0]["text"], 13, "#334d3c"),
            label(tx, cy + 37, "1 light", 11, "#4e6148"),
        ]
    )
    cw = (inner - 12) / 3
    ch = 146 if compact else 168
    for i, c in enumerate(s["cards"]):
        x = margin + i * (cw + 6)
        hue = C[c["kind"]]
        a.extend(
            [
                rect(
                    x,
                    hand_y,
                    cw,
                    ch,
                    "#ede6ca",
                    5,
                    f'stroke="{hue}" stroke-width="{2.7 if i == 0 else 1.4}"',
                ),
                embed(thumb / f"card-{c['id']}.png", x + 2, hand_y + 2, cw - 4, ch - 4),
                circ(x + 13, hand_y + 13, 9, hue),
                label(
                    x + 13,
                    hand_y + 17,
                    c["cost"],
                    12,
                    "#faf0ce",
                    weight="bold",
                    anchor="middle",
                ),
                group(
                    [path(GLYPHS[c["kind"]], "none", hue, 2.4)],
                    f"translate({x + cw - 12} {hand_y + 14})",
                ),
                rect(x + 2, hand_y + ch - 40, cw - 4, 38, "#f3ead0"),
                label(
                    x + 6,
                    hand_y + ch - 25,
                    c["name"],
                    13 if compact else 16,
                    "#223b30",
                    "Georgia,serif",
                ),
                label(
                    x + 6,
                    hand_y + ch - 9,
                    c["kind"].upper(),
                    9,
                    hue,
                    weight="bold",
                    spacing=1.2,
                ),
            ]
        )
    a.extend(
        [
            path(f"M{margin} {h - 59}H{w - margin}", "none", "#a49a76"),
            label(margin + 1, h - 29, "Hand    1–3 / 5", 12, "#49614b"),
            rect(w - margin - 104, h - 54, 104, 47, "#314b3b", 5),
            label(
                w - margin - 52,
                h - 26,
                "End turn",
                16,
                "#faf0d3",
                "Georgia,serif",
                anchor="middle",
            ),
        ]
    )
    return svg(w, h, "".join(a))


def main():
    for d in SOURCE, OUT, PREV:
        d.mkdir(exist_ok=True)
    s = json.loads(
        subprocess.check_output(["node", str(SOURCE / "encounter.mjs")], text=True)
    )
    materials = {}
    assets = {}

    def master(name, w, h, body, view, ref, role, **md):
        markup = svg(w, h, body, view)
        (SOURCE / f"{name}.svg").write_text(markup + "\n")
        file = name + (".avif" if name == "woodland-backdrop" else ".webp")
        materials[file] = (markup, w, h)
        assets[file] = dict(referent=ref, role=role, source=f"source/{name}.svg", **md)

    for c in s["cards"]:
        master(
            "card-" + c["id"],
            768,
            1152,
            card_art(c["id"]),
            "160 240",
            "cards." + c["id"],
            c["kind"] + " specimen plate",
            safeCrop="full 2:3 portrait; overlay cost/title/family as live type",
        )
    master(
        "guardian-root-tyrant",
        1600,
        1200,
        tyrant(),
        "320 240",
        "bossPattern index 0 ROOT TYRANT",
        "Transparent bark-mask portrait",
        pivot=[0.5, 0.87],
    )
    for n, layer in enumerate(("backdrop", "midground", "foreground")):
        master(
            "woodland-" + layer,
            2048,
            1024,
            woodland(layer),
            "400 200",
            "biomes[0] Mosswood",
            layer + " plane",
            order=[0, 1, 3][n],
        )
    for name, ms, event in [
        ("card-play", 180, "play succeeds"),
        ("impact", 120, "resolved damage"),
        ("bloom", 220, "Run.lastBloom"),
    ]:
        master(
            "vfx-" + name,
            512,
            128,
            "".join(
                group([effect(name, i)], f"translate({i * 128} 0)") for i in range(4)
            ),
            "512 128",
            event,
            "Four-frame " + name + " brush marks",
            frames=4,
            cell=[128, 128],
            durationMs=ms,
            pivot=[0.5, 0.5],
            playback="one-shot, hide at end or interrupt",
        )
    render([job(m, w, h, OUT / file) for file, (m, w, h) in materials.items()])
    with tempfile.TemporaryDirectory() as tmp:
        thumb = Path(tmp)
        # Re-read compressed exports, then downsample for the largest CSS proof.
        for file in materials:
            name = Path(file).stem
            subprocess.run(
                [
                    "magick",
                    str(OUT / file),
                    "-thumbnail",
                    "512x512>",
                    "-strip",
                    str(thumb / f"{name}.png"),
                ],
                check=True,
            )
        render(
            [
                job(preview(w, h, s, thumb), w, h, PREV / f"bramble-atlas-{w}x{h}.png")
                for w, h in SIZES
            ]
        )
        strips = []
        for i, n in enumerate(("card-play", "impact", "bloom")):
            strips.extend(
                [
                    label(10, 32 + i * 70, n.replace("-", " ").title(), 13, "#f6e8c1"),
                    embed(thumb / f"vfx-{n}.png", 95, 2 + i * 70, 264, 66),
                ]
            )
        render(
            [
                job(
                    svg(370, 210, rect(0, 0, 370, 210, "#344a41") + "".join(strips)),
                    370,
                    210,
                    PREV / "effect-states.png",
                )
            ]
        )
    save_json(
        ROOT / "sample.json",
        dict(
            assets=assets,
            geometry=dict(
                snapshot="source/encounter.mjs replays seed 392 through two sheltered encounters. First three cards reflect the actual order of its five-card hand.",
                source="game-portfolio/games/04-bramble-atlas/src/rules.ts; docs/remaster/production/04-bramble-atlas.md sections 3 and 5",
                stageHeight=[120, 190, 190],
                guardianLayer=2,
            ),
            inspection="All three sizes use decoded export images. Moss capsules, the red briar flowers and the forked fern rachis distinguish the cards at 320px. The face sits above the intent text; bark scoring and moss tips become clearer at larger widths.",
        ),
    )


if __name__ == "__main__":
    main()
