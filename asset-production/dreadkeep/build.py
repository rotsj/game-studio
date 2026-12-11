"""Cut-paper actor atlas, surface-mounted traps and a registered four-floor proof."""

import json
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent / "tools"), str(HERE / "source")]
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
from figures import hero, tool
from masonry import band, captive

OUT = HERE / "exports"
PREV = HERE / "previews"
STATES = {"idle": [460, 460], "walk": [100, 100, 100, 100], "hit": [40, 55, 50]}
TOOLS = {
    "teeth": "Grinning Floor",
    "scythe": "Pendulum Scythe",
    "acid": "Acid Gargoyle",
}


def crop_atlas(frame, meta):
    x, y, w, h = meta["frames"][frame]["rect"]
    return f'<svg width="128" height="128" viewBox="{x} {y} {w} {h}"><use xlink:href="#atlas"/></svg>'


def proof(w, h, run, meta):
    compact = w == 320
    a = [rect(0, 0, w, h, "#201926")]
    paper = "#f0ddba"
    gold = "#ddbf83"
    lilac = "#bca7be"
    stage_w = 288 if compact else w - 28
    stage_h = stage_w * 430 / 360
    top = round((h - stage_h) * (0.42 if compact else 0.45))
    a.append(
        f'<defs><g id="atlas">{embed(OUT / "keep-sprites.webp", 0, 0, 6 * 132, 4 * 132)}</g></defs>'
    )
    a += [
        label(16, 26, "DREADKEEP", 12, gold, weight="bold", spacing=2),
        label(w - 16, 26, "WAVE  1 / 2", 11, lilac, anchor="end", spacing=1),
        path(f"M16 36H{w - 16}", "none", "#5a485b"),
        label(
            16,
            top - 29,
            "Knock at Midnight",
            25 if compact else 33,
            paper,
            "Georgia,serif",
        ),
        label(16, top - 9, f"Fear  {int(run['fear'])}", 13, gold, weight="bold"),
        label(
            w - 16,
            top - 9,
            f"{len(run['heroes'])} in keep   ·   Captive safe",
            12,
            paper,
            anchor="end",
        ),
    ]
    world = [
        rect(0, 0, 360, 430, "#191621", 6),
        path(
            "M4 420V34l14-17 15 18v384Zm322 0V34l16-18 15 18v386Z",
            "#423547",
            "#1b1524",
            2,
        ),
        path("M3 39l15-25 16 25-16-8Zm322 0 17-25 16 25-16-7Z", "#756078"),
        path("M3 415h354v9H3Z", "#594756"),
        path("M13 25V6l13 3-13 6M339 25V5l13 4-13 6", "#bf715c", "#9c735a", 1),
    ]
    world.extend(
        [
            path(
                "M30 43v-9h9v5h9v-6h10v6h12v-6h10v6h12v-6h10v6h12v-6h10v6h12v-6h10v6h12v-6h10v6h12v-6h10v6h12v-6h10v6h12v-6h10v6h12v-6h10v6h12v-6h10v6h12v-6h10v6h12v9H30Z",
                "#4d3e51",
            ),
            path("M268 7q-9 13 9 15-11 7-17-1-6-10 8-14Z", "#d4bd94"),
        ]
    )
    for sx, sy in [(65, 20), (82, 14), (129, 23), (202, 12), (231, 22), (307, 17)]:
        world.append(path(f"M{sx - 1.6} {sy}h3.2m-1.6-1.6v3.2", "none", "#ac9189", 0.8))
    floor_tints = ["#171f26", "#2e1927", "#232723", "#2e1d30"]
    floors = run["stage"]["floors"]
    fh = 348 / floors
    for f in reversed(range(floors)):
        y = 396 - f * fh
        world.append(
            embed(OUT / "crooked-keep-floor.webp", 20, y - 76 * fh / 87, 320, fh)
        )
        # Dye and candle scenes sit below live occupants. Sconce pins to a pier.
        world.append(
            rect(
                21, y - fh + 12, 318, fh - 15, floor_tints[f % 4], extra='opacity=".24"'
            )
        )
        torch = 124 if f % 2 else 228
        world.append(
            f'<defs><radialGradient id="glow{f}"><stop stop-color="#f2bc62" stop-opacity=".23"/><stop offset="1" stop-color="#cba668" stop-opacity="0"/></radialGradient></defs>'
        )
        world.append(circ(torch, y - 38, 29, f"url(#glow{f})"))
        world.append(
            group(
                [
                    path("M-3 10V4L-8-1H5L1 4V10Z", "#86746d", "#241c2a", 1),
                    path(
                        "M-5-1Q-9-6-3-13Q-4-7-1-8Q3-15 1-19Q12-8 3-1Z",
                        "#c6bd72" if f % 2 else "#bdcf75",
                    ),
                    path("M-2-2Q-4-7 0-10Q4-6 1-2Z", "#faf1ad"),
                ],
                f"translate({torch} {y - 34})",
            )
        )
        if f in (1, 3):
            world.append(
                group(
                    [
                        path("M-10 0H10L8 31 0 25-8 32Z", "#633c50", "#2c2233", 1.2),
                        path("M-6 2l1 21 5-6 5 5 1-20", "none", "#a17772", 0.9),
                        path("M0 5l4 4-4 5-4-5Z", "#bda180"),
                    ],
                    f"translate(175 {y - fh + 13})",
                )
            )
        lx = 327 if run["stage"]["ladder"][f] == 5 else 31
        if f < floors - 1:
            world.append(
                path(f"M{lx - 3.8} {y}v-{fh}m7.6 0v{fh}", "none", "#987e77", 1.8)
            )
            for step in range(5, int(fh), 8):
                world.append(path(f"M{lx - 4} {y - step}h8", "none", "#b49a86", 1.1))
        if f == floors - 1:
            world.append(
                group(
                    [captive()], f"translate({36 + 56 * run['stage']['ladder'][f]} {y})"
                )
            )

    def sprite(frame, x, y, size, px, py):
        return group(
            [crop_atlas(frame, meta)],
            f"translate({x - px * size / 128} {y - py * size / 128}) scale({size / 128})",
        )

    for fixture in run["fixtures"]:
        kind = fixture["id"]
        x = 36 + fixture["x"] * 56
        ground = 396 - fixture["floor"] * fh
        if kind == "teeth":
            world.append(sprite("teeth-idle", x, ground, 32, 64, 106))
        else:
            world.append(sprite(kind + "-idle", x, ground - fh + 12, 32, 64, 7))
    for index, actor in enumerate(run["heroes"]):
        x = 36 + actor["x"] * 56
        y = 396 - actor["floor"] * fh
        world.extend(
            [
                f'<ellipse cx="{x}" cy="{y}" rx="8" ry="2" fill="#221b2c"/>',
                sprite(f"{actor['kind']}-walk-{index % 4}", x, y, 38, 62, 116),
            ]
        )
    a.append(
        group(world, f"translate({(w - stage_w) / 2} {top}) scale({stage_w / 360})")
    )
    y = top + stage_h + 17
    a.extend(
        [
            label(16, y, "COURIER  /  SQUIRE", 10, lilac, weight="bold", spacing=1),
            label(
                w - 16, y, "The Crooked Keep", 12, paper, "Georgia,serif", anchor="end"
            ),
        ]
    )
    # A fixture inspector at a stable scale gives the key shapes a second reading.
    shelf = h - 64
    a.extend(
        [
            path(f"M16 {shelf - 3}H{w - 16}", "none", "#756174"),
            group(
                [crop_atlas("teeth-action", meta)],
                f"translate(16 {shelf + 1}) scale(.36)",
            ),
            label(69, shelf + 22, "Grinning Floor", 18, paper, "Georgia,serif"),
            label(69, shelf + 41, "Floor trap   ·   Level 1", 12, lilac),
            label(w - 17, shelf + 34, "Inspect", 13, gold, anchor="end"),
        ]
    )
    return svg(w, h, "".join(a))


def main():
    OUT.mkdir(exist_ok=True)
    PREV.mkdir(exist_ok=True)
    assets = {}
    frames = []
    with tempfile.TemporaryDirectory() as temp:
        temp = Path(temp)
        jobs = []

        def add(key, markup, ms, pivot):
            filename = temp / (key + ".png")
            jobs.append(job(svg(128, 128, markup), 128, 128, filename))
            frames.append(dict(id=key, file=str(filename), ms=ms, pivot=pivot))

        for kind in ("runner", "squire"):
            for state, times in STATES.items():
                for i, ms in enumerate(times):
                    add(f"{kind}-{state}-{i}", hero(kind, state, i), ms, [62, 116])
        for kind in TOOLS:
            for state in ("idle", "action"):
                add(
                    f"{kind}-{state}",
                    tool(kind, state == "action"),
                    120 if state == "action" else 0,
                    [64, 106] if kind == "teeth" else [64, 7],
                )
        jobs.append(
            job(
                svg(1024, 278, band(), "320 87"),
                1024,
                278,
                OUT / "crooked-keep-floor.webp",
            )
        )
        render(jobs)
        subprocess.run(
            ["node", str(HERE.parent / "tools/atlas.cjs")],
            input=json.dumps(
                dict(
                    frames=frames,
                    width=128,
                    height=128,
                    columns=6,
                    out=str(OUT / "keep-sprites.webp"),
                    index=str(OUT / "keep-frames.json"),
                )
            ),
            text=True,
            check=True,
        )
    meta = json.loads((OUT / "keep-frames.json").read_text())
    run = json.loads(
        subprocess.check_output(["node", str(HERE / "source/snapshot.cjs")], text=True)
    )
    jobs = [job(proof(w, h, run, meta), w, h, PREV / f"{w}x{h}.png") for w, h in SIZES]
    cols = 6
    strip = [
        rect(0, 0, 560, 305, "#282231"),
        f'<defs><g id="atlas">{embed(OUT / "keep-sprites.webp", 0, 0, cols * 132, 4 * 132)}</g></defs>',
    ]
    for j, kind in enumerate(("runner", "squire")):
        for i, key in enumerate(k for k in meta["frames"] if k.startswith(kind + "-")):
            strip.append(
                group(
                    [crop_atlas(key, meta)],
                    f"translate({6 + i * 61} {21 + j * 99}) scale(.48)",
                )
            )
            strip.append(
                label(
                    36 + i * 61,
                    96 + j * 99,
                    key.split("-")[1],
                    10,
                    "#eddbbd",
                    anchor="middle",
                )
            )
    for n, (kind, name) in enumerate(TOOLS.items()):
        for i, state in enumerate(("idle", "action")):
            strip.append(
                group(
                    [crop_atlas(kind + "-" + state, meta)],
                    f"translate({18 + n * 183 + i * 74} 207) scale(.5)",
                )
            )
        strip.append(label(88 + n * 183, 291, name, 13, "#eddbbd", anchor="middle"))
    jobs.append(job(svg(560, 305, "".join(strip)), 560, 305, PREV / "actor-states.png"))
    render(jobs)
    assets["crooked-keep-floor.webp"] = dict(
        referent="BIOMES[0] The Crooked Keep",
        role="Modular 320-unit floor masonry with baseline 76/87; ladders and fixtures render separately.",
    )
    for file in ("keep-sprites.webp", "keep-frames.json"):
        assets[file] = dict(
            referent="HERO.runner, HERO.squire, TOOL.teeth, TOOL.scythe, TOOL.acid",
            role="Straight-alpha cut-paper sprite atlas"
            if file.endswith("webp")
            else "Top-left source rectangles, pivot in source pixels and per-frame milliseconds",
        )
    save_json(
        HERE / "sample.json",
        dict(
            assets=assets,
            geometry=dict(
                source="game-portfolio/games/20-dreadkeep/src/keep-view.ts cellPosition",
                snapshot="source/snapshot.cjs builds the opening stage, places three legal fixtures and steps 89 × 0.1s.",
                stage=[360, 430],
                floor="396 − floor × 348 / floorCount",
                slot="36 + 56 × x",
                inspector="Shows selected tool at inspection scale; cutaway uses real hero and surface positions.",
            ),
            animation=dict(
                idle="two frames loop",
                walk="four frames loop",
                hit="one-shot recoil on damage, return to idle or walk",
                action="fixture action holds 120ms on activation, then idle",
                reducedMotion="first idle frame, resolved health or activation badge",
            ),
            inspection="At compact size the Courier’s pennant and Squire’s round cap separate against the recessed arches. Fine stitching is an inspector-scale detail. Multiple heroes can legitimately share a cell.",
        ),
    )


if __name__ == "__main__":
    main()
