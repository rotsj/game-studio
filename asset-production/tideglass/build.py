"""Export registered tile layers and proof them against campaign chart 51."""

import json
import subprocess
import sys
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
from fittings import DEFS, badge, bolt, fitting, plaque, plate_surface

OUT = HERE / "exports"
PREV = HERE / "previews"
FAMILIES = {"cap": 1, "elbow": 3, "straight": 5, "manifold": 7}
assets = {}


def export(name, body, referent, role, tile=True):
    if tile:
        markup = (
            f'<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" '
            f'viewBox="-52 -52 104 104">{DEFS}{body}</svg>'
        )
    else:
        markup = svg(768, 768, body, "384 384")
    (OUT / f"{name}.svg").write_text(markup + "\n")
    assets[name + ".svg"] = dict(
        referent=referent,
        role=role,
        pivot=[0.5, 0.5],
        viewBox=[-52, -52, 104, 104] if tile else [0, 0, 384, 384],
    )


def registered_chart(c, f):
    defs = []
    for name in assets:
        if name != "board.svg":
            defs.append(
                f'<g id="{name[:-4]}">{embed(OUT / name, -52, -52, 104, 104)}</g>'
            )

    def use(name, angle=0):
        return f'<use xlink:href="#{name}" transform="rotate({angle})"/>'

    layers = [f"<defs>{''.join(defs)}</defs>", embed(OUT / "board.svg", 0, 0, 384, 384)]
    step = 360 / c["size"]
    for i, mask in enumerate(c["tiles"]):
        if not mask:
            continue
        pieces = [use("ceramic-socket")]
        for family, canonical in FAMILIES.items():
            angles = [
                n * 90
                for n in range(4)
                if ((canonical << n | canonical >> (4 - n)) & 15) == mask
            ]
            if angles:
                pieces.append(
                    use(f"{family}-{'wet' if i in f['wet'] else 'dry'}", angles[0])
                )
                break
        else:
            raise ValueError(f"Unsupported tile mask {mask}")
        if i == c["source"]:
            pieces.append(use("pump"))
        if i in c["ends"]:
            pieces.append(use("harbour"))
        if c["valves"][i]:
            pieces.append(use("valve", (c["valves"][i].bit_length() - 1) * 90))
        if i in c["required"]:
            pieces.append(
                group([use("delivery")], "translate(-28 -28)" if c["valves"][i] else "")
            )
        for j, pair in enumerate(c["pairs"]):
            if i in pair:
                pieces.append(circ(30, -29, 11, "#172a32", "#d3ac76", 1.8))
                pieces.append(
                    label(
                        30,
                        -24,
                        chr(65 + j),
                        16,
                        "#ffe7b0",
                        weight="bold",
                        anchor="middle",
                    )
                )
        x = 12 + (i % c["size"] + 0.5) * step
        y = 12 + (i // c["size"] + 0.5) * step
        layers.append(group(pieces, f"translate({x} {y}) scale({step / 100})"))
    return "".join(layers)


def proof(w, h, snapshot, board):
    c, f = snapshot["chart"], snapshot["flow"]
    width = 288 if w == 320 else w - 30
    left = (w - width) / 2
    top = round((h - width) * 0.47)
    ink = "#f2e7ca"
    muted = "#a5beb8"
    brass = "#d5b17a"
    teal = "#86e4d7"
    compact = w == 320
    a = [
        rect(0, 0, w, h, "#11212c"),
        rect(0, 0, w, 5, "#b19360"),
        label(
            left, 34, "COASTAL WATER AUTHORITY", 11, brass, weight="bold", spacing=1.5
        ),
        label(w - left, 34, "Ⅱ", 19, ink, anchor="end"),
        path(f"M{left} 46H{w - left}", "none", "#47595a"),
        label(left, top - 66, "CHART 51  /  60", 11, teal, weight="bold", spacing=1.8),
        label(
            left,
            top - 32,
            snapshot["title"],
            29 if compact else 36,
            ink,
            "Georgia,serif",
        ),
        label(
            left,
            top - 11,
            f"{c['budget'] - c['used']} turns left",
            13,
            ink,
            weight="bold",
        ),
        label(
            w - left,
            top - 11,
            f"Surge ×{c['combo']}   ·   {c['score']} points",
            13,
            muted,
            anchor="end",
        ),
        group([board], f"translate({left} {top}) scale({width / 384})"),
        label(
            left,
            top + width + 22,
            f"LIGHTS    {len(f['supplied'])} / {len(c['ends'])}",
            11,
            brass,
            weight="bold",
            spacing=0.9,
        ),
        label(
            w - left,
            top + width + 22,
            f"DELIVERIES    {len(f['delivered'])} / {len(c['required'])}",
            11,
            muted,
            weight="bold",
            anchor="end",
            spacing=0.9,
        ),
    ]
    # A quiet engraved tide-line below the operating instruments on taller charts.
    if not compact:
        by = top + width + 52
        for n in range(4):
            a.append(
                path(
                    f"M{left} {by + n * 4}q{width * 0.17} -12 {width * 0.32} -2t{width * 0.3} -2t{width * 0.38} 0",
                    "none",
                    "#344c52",
                    0.8,
                )
            )
    shelf = h - 66
    a.extend(
        [
            path(f"M{left} {shelf}H{w - left}", "none", "#6d796e"),
            label(left, shelf + 23, "Connect every harbour", 17, ink, "Georgia,serif"),
            label(
                left,
                shelf + 43,
                "ONE-WAY VALVES",
                10,
                muted,
                weight="bold",
                spacing=1.2,
            ),
            rect(w - left - 66, shelf + 9, 66, 42, "#263a41", 7, 'stroke="#8e8d73"'),
            label(w - left - 33, shelf + 35, "Restart", 13, ink, anchor="middle"),
        ]
    )
    return svg(w, h, "".join(a))


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    PREV.mkdir(exist_ok=True)
    export(
        "board",
        plate_surface(),
        "chartSvg 384×384 chart surround",
        "Etched lacquer board with graduated brass index",
        False,
    )
    export(
        "ceramic-socket",
        plaque() + bolt(-33, -33, 2.4) + bolt(33, 33, 2.4),
        "Chart.tiles nonzero cell",
        "Glazed ceramic mounting plate",
    )
    for family, mask in FAMILIES.items():
        for state in ("dry", "wet"):
            export(
                f"{family}-{state}",
                fitting(mask, state == "wet"),
                f"Chart.tiles mask {mask} and its quarter turns, trace.wet {state}",
                "Split ferrules and glazed inspection channel",
            )
    for kind, ref in [
        ("valve", "Chart.valves"),
        ("pump", "Chart.source"),
        ("harbour", "Chart.ends"),
        ("delivery", "Chart.required"),
    ]:
        export(
            kind,
            badge(kind),
            ref,
            "Directional handwheel" if kind == "valve" else "Chart marker",
        )
    snapshot = json.loads(
        subprocess.check_output(["node", str(HERE / "source/chart.mjs")], text=True)
    )
    board = registered_chart(snapshot["chart"], snapshot["flow"])
    render(
        [
            job(proof(w, h, snapshot, board), w, h, PREV / f"{w}x{h}.png")
            for w, h in SIZES
        ]
    )
    save_json(
        HERE / "sample.json",
        dict(
            assets=assets,
            geometry={
                "source": "game-portfolio/games/01-tideglass/src/main.ts#chartSvg",
                "snapshotSource": "source/chart.mjs imports game.ts makeChart, turn, suggestedTurn and trace",
                "level": 50,
                "seed": snapshot["chart"]["seed"],
                "turns": snapshot["moves"],
                "wet": snapshot["flow"]["wet"],
                "registration": "384-unit board. Cell step 360 / size. Center 12 + (index + 0.5) * step per axis. Use 104% layer scale for 2 units of bleed on each side of the nominal 100-unit cell. N,E,S,W are 1,2,4,8. Rotate canonical port and valve layers independently in 90-degree increments.",
            },
            inspection="At 320px the continuous bright water and dashed dry bores survive reduction. Paired letters, one-way arrows and lighthouse silhouettes carry state. Hairline glaze cracks mainly read as texture at this size. Preview labels are system fonts.",
        ),
    )
