"""Rebuild the theatre from the original Phase 2 linocuts and the game's content IDs."""

from pathlib import Path
import sys, json, re, subprocess, math

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
GAME = ROOT / "game-portfolio/games/20-dreadkeep"
OUT = GAME / "public/theatre"
OUT.mkdir(parents=True, exist_ok=True)
sys.path[:0] = [str(HERE.parent / "source"), str(ROOT / "asset-production/tools")]
from art import svg, path, circ, rect, group
from figures import hero, tool, cut
from creatures import puppet
from dressing import housing, guest
from masonry import band
from scenery import skyline, floor, INK, GOLD

source = (GAME / "src/content.ts").read_text()
defs = re.findall(
    r"tool\(\s*'([^']+)',\s*'[^']+',\s*'([^']+)',.*?'(#[\da-fA-F]+)',", source, re.S
)
roles = re.findall(
    r"id: '([^']+)',\s*name: '[^']+',\s*hp:.*?color: '(#[a-fA-F0-9]+)'", source, re.S
) + [
    (f"boss{i}", c)
    for i, c in enumerate(
        ["#f3d78f", "#ff9b67", "#acdc71", "#9eeafa", "#eab4f5", "#f8e3b1"]
    )
]
emblems = json.loads((HERE / "emblems.json").read_text())
sheets = {}
jobs = []
entries = {}


def document(name, body):
    jobs.append(dict(path=str(OUT / (name + ".webp")), svg=body))


def add(id, art):
    entries[id] = len(entries)
    sheets[id] = art


def insignia(i, color, scale=1):
    glyph = [
        "M0 -9l8 3-1 9-7 6-7-6-1-9Z",
        "M-10 4l4-13 6 6 6-6 4 13-10 5Z",
        "M0 -10l4 6 7 3-7 4-4 7-3-7-7-4 7-3Z",
        "M-9 -5h6v-5h6v5h6v7H3v7h-6V2h-6Z",
        "M-10 6q4-1 2-9l7-7-2 10 5-2 3-6q9 18-15 14Z",
        "M-10 -2q8-11 20 0-8 12-20 0Zm7 0 3 4 3-4-3-4Z",
    ][i % 6]
    return group([cut(glyph, color, 1.3)], f"scale({scale})")


def implement(id, surf, color, action):
    if id in ["teeth", "acid", "scythe"]:
        return tool(id, action)
    art = []
    cx = "url(#metal)"
    cl = "url(#enamel)"
    if surf == "minion":
        return puppet(id, action)
    if surf == "ceiling":
        art += [
            cut("M14 9L111 7 103 20 77 23 72 33 53 33 45 23 23 21Z", cx),
            path("M28 13h68", "none", GOLD, 3),
        ]
    elif surf == "manual":
        art += [
            cut("M62 7L104 29 116 68 92 103 53 118 16 93 9 49 34 18Z", "#47384f"),
            cut("M59 12l24 7-41 87-19-15Z", "#57475e"),
            path("M17 51l20-27 21-6M66 110l22-10 16-21", "none", GOLD, 2),
        ]
    else:
        art += [
            cut("M9 99L24 79 87 76 114 87 113 102 96 111 21 112Z", cx),
            cut("M24 89L84 86 103 91 92 99 18 103Z", "#655665"),
            path("M24 105l68-6", "none", GOLD, 2),
        ]
    art.append(housing(id))
    shape = group(
        [emblems[id]],
        "translate(22 17) scale(1.75)"
        if surf == "manual"
        else "translate(29 24) scale(1.48)",
    )
    # The outer ink, lower bevel and top lacquer follow each tool's own die-cut contours.
    style = '<g stroke-linecap="round" stroke-linejoin="round"'
    turn = group(
        [
            style
            + ' fill="#2e293b" stroke="#271e30" stroke-width="4.7">'
            + shape
            + "</g>",
            style
            + f' fill="{color}" stroke="#604650" stroke-width="2.8" transform="translate(0 3)">'
            + shape
            + "</g>",
            style
            + f' fill="url(#enamel)" stroke="{color}" stroke-width="1.7">'
            + shape
            + "</g>",
        ],
        "rotate(-10 64 66)" if action else "",
    )
    return (
        "".join(art)
        + turn
        + "".join(
            circ(x, y, 2.4, GOLD, INK, 1)
            for x, y in (
                [(24, 14), (101, 14)]
                if surf == "ceiling"
                else [(26, 101), (98, 96)]
                if surf not in ["minion", "manual"]
                else []
            )
        )
    )


def actor(kind, color, state, n):
    runner = kind in [
        "runner",
        "shade",
        "archer",
        "climber",
        "leader",
        "healer",
        "alchemist",
    ]
    a = hero(
        "runner" if runner else "squire",
        "hit" if state == "hit" else "walk",
        n if state == "walk" else 0,
    )
    if kind in ["runner", "squire"] and state not in ["escape", "attack"]:
        return a
    a = a.replace("#a94558", color).replace("#dfaa45", color).replace("#e7ad52", color)
    front = []
    back = []
    if kind in ["batknight", "boss4"]:
        back += [
            cut("M62 66Q32 26 6 27l11 12-1 21 13-4 11 15 15-3Z", "#9a84b1"),
            path("M15 33q25 12 38 31", "none", "#dac9df", 2),
        ]
    if kind in ["healer", "engineer", "alchemist", "boss2", "boss5"]:
        front += [
            path("M97 105l-2-65", "none", "#392a34", 6),
            path("M96 105l-2-65", "none", GOLD, 2),
            cut("M85 40l8-12 9 9 2 15-8 7-11-9Z", color),
            group(
                [insignia(3 if kind in ["healer", "boss2"] else 2, "#fff2bf", 0.7)],
                "translate(94 43)",
            ),
        ]
    elif kind in ["knight", "shield", "fireguard", "frostguard", "boss0"]:
        front += [
            cut("M70 66L84 56l17 4-2 21-13 12-15-9Z", color),
            group([insignia(2, "#ffecb6", 0.81)], "translate(85 74)"),
        ]
    elif kind in ["archer", "berserker", "boss1", "climber"]:
        front += [
            cut("M84 82l14-51 8-9 3 12-19 50Z", color),
            path("M82 75l16 5", "none", GOLD, 3),
        ]
    elif kind in ["leader", "boss3", "twins"]:
        back += [
            path("M41 102l-8-92", "none", "#e3c18b", 3),
            cut("M34 10l26 2-6 9 8 6-26 3Z", color),
        ]
    if kind == "shade":
        front += [
            cut("M45 42q0-24 19-33l22 17 4 14-15-8-12 9-4 18Z", "#76697e"),
            path("M65 39l18-3-3 8-11 3Z", "#252135"),
        ]
    if kind.startswith("boss"):
        front += [
            cut("M44 28l-5-21 17 10 9-16 8 15 15-10-4 21Z", GOLD),
            circ(66, 19, 3, color),
        ]
    if state == "escape":
        front += [
            path("M90 95l-7-84", "none", GOLD, 3),
            cut("M83 11l29 4-8 10 9 5-26 3Z", "#c84c64"),
            group([insignia(1, GOLD, 0.54)], "translate(94 21)"),
        ]
    if state == "attack":
        return group(back + [a] + front, "rotate(8 62 114)")
    return "".join(back) + a + "".join(front)


for id, surf, color in defs:
    for i, state in enumerate(["idle", "action"]):
        add(id + "-" + state, implement(id, surf, color, i))
for kind, color in roles:
    for i in range(4):
        add(kind + "-walk-" + str(i), actor(kind, color, "walk", i))
    for s in ["hit", "attack", "escape"]:
        add(kind + "-" + s, actor(kind, color, s, 0))
for i, (id, col) in enumerate(
    zip(
        ["regal", "astral", "crimson", "verdant", "solar", "spectral"],
        ["#b7495c", "#996eae", "#bf5561", "#84a568", "#e29a5a", "#a7b3d1"],
    )
):
    add("guest-" + id, guest(id, col))
for i, kind in enumerate(
    [
        "hit",
        "cast",
        "coin",
        "jam",
        "heal",
        "burn",
        "poison",
        "slow",
        "root",
        "gate",
        "defeat",
    ]
):
    for n in range(3):
        c = [
            "#ffda9c",
            "#c89af1",
            "#ffdd75",
            "#f48c76",
            "#c9ed97",
            "#fd9c60",
            "#b0d978",
            "#b6dded",
            "#d5b08c",
            "#ddc18d",
            "#e69caa",
        ][i]
        a = []
        for k in range(7):
            a.append(
                group(
                    [path(f"M62 {49 - n * 6}l2 -{9 + n * 2} 3 {7 + n} -5 5Z", c)],
                    f"rotate({k * 51 + i * 11} 64 64)",
                )
            )
        a.append(group([insignia(i, c, 1.2 - n * 0.2)], "translate(64 64)"))
        add("fx-" + kind + "-" + str(n), "".join(a))
cols = 15
stride = 132
rows = math.ceil(len(entries) / cols)
contents = [
    '<defs><linearGradient id="metal" x2=".8" y2="1"><stop stop-color="#a38b8a"/><stop offset=".42" stop-color="#695665"/><stop offset="1" stop-color="#372f41"/></linearGradient><linearGradient id="enamel" x2=".7" y2="1"><stop stop-color="#f9dfad"/><stop offset=".3" stop-color="#a5908e"/><stop offset=".64" stop-color="#645265"/><stop offset="1" stop-color="#40364a"/></linearGradient></defs>'
]
page_size = cols * cols
for page in range(math.ceil(len(entries) / page_size)):
    page_items = []
    for key, n in entries.items():
        if n // page_size != page:
            continue
        cell = n % page_size
        page_items.append(
            group(
                [sheets[key]],
                f"translate({cell % cols * stride + 2} {cell // cols * stride + 2})",
            )
        )
    name = "players" if page == 0 else f"players-{page}"
    document(
        name,
        svg(
            cols * stride,
            math.ceil(len(page_items) / cols) * stride,
            contents[0] + "".join(page_items),
        ),
    )
document("poster", svg(1200, 688, skyline(), "480 275"))
for i in range(4):
    hires = floor(i)
    store = HERE / "sets"
    store.mkdir(exist_ok=True)
    jobs.append(dict(path=str(store / f"hall-{i}.webp"), svg=hires))
    document(
        "hall-" + str(i),
        hires.replace('width="2048" height="1024"', 'width="1024" height="280"'),
    )
# Frieze and footing lie outside the registered cells.
a = [
    rect(0, 0, 360, 48, "#292438"),
    path(
        "M0 43l18-11 26 6 24-8 34 11 36-19 42 13 32-16 33 16 38-9 33 6 44-14v34H0Z",
        "#48394e",
    ),
    circ(280, 20, 19, "#e3c493"),
]
from scenery import tower

for x, y, w, r in [
    (8, 6, 18, 19),
    (31, 20, 14, 12),
    (69, 29, 15, 12),
    (110, 23, 16, 15),
    (148, 21, 24, 17),
    (185, 25, 17, 14),
    (224, 28, 21, 12),
    (267, 27, 17, 13),
    (304, 17, 15, 15),
    (333, 3, 18, 23),
]:
    a.append(tower(x, y, w, 70, r))
a.append(path("M0 46H360", "none", GOLD, 1.3))
document("frieze", svg(1080, 144, "".join(a), "360 48"))
(OUT / "frames.json").write_text(
    json.dumps(
        {
            "size": 128,
            "stride": stride,
            "columns": cols,
            "pages": ["players", "players-1"],
            "capacity": page_size,
            "pivot": {"hero": [62, 116], "floor": [64, 110], "ceiling": [64, 7]},
            "rows": rows,
            "frames": entries,
        },
        separators=(",", ":"),
    )
    + "\n"
)
subprocess.run(
    ["node", str(HERE / "render.cjs")], input=json.dumps(jobs), text=True, check=True
)
# Small UI-only index avoids decoding a 2112 px animation atlas for each DOM icon on WebKit.
keys = (
    [id + "-idle" for id, _, _ in defs]
    + [id + "-walk-0" for id, _ in roles]
    + [
        "guest-" + id
        for id in ["regal", "astral", "crimson", "verdant", "solar", "spectral"]
    ]
)
index = {k: i for i, k in enumerate(keys)}
(OUT / "portraits.json").write_text(json.dumps(index, separators=(",", ":")) + "\n")
ui = contents[0] + "".join(
    group([sheets[k]], f"translate({i % 8 * 128} {i // 8 * 128})")
    for i, k in enumerate(keys)
)
jobs = []
document("portraits", svg(768, 768, ui, "1024 1024"))
subprocess.run(
    ["node", str(HERE / "render.cjs")], input=json.dumps(jobs), text=True, check=True
)
# Wardrobe plates show the masonry and trim used by the live stage.
from scenery import tower

facades = [
    ("original", "#5c3979", "#b98bd4"),
    ("moss", "#466d48", "#b6ce69"),
    ("frost", "#46788b", "#9be5ed"),
    ("ember", "#8e433f", "#ffad62"),
    ("gilt", "#75605d", "#f5d278"),
    ("midnight", "#453a6d", "#ac9ce5"),
]
jobs = []
for id, wall, trim in facades:
    a = [
        rect(0, 0, 180, 110, "#292333"),
        circ(134, 23, 19, "#e1c49b"),
        tower(10, 9, 24, 110, 29, True),
        tower(143, 4, 27, 118, 36, True),
        group([band()], "translate(17 57) scale(.47 .59)"),
        group([band()], "translate(17 31) scale(.47 .32)"),
        rect(17, 30, 150, 79, wall, extra='opacity=".31"'),
        path("M18 56H167M18 105H167", "none", trim, 2),
    ]
    document("facade-" + id, svg(360, 220, "".join(a), "180 110"))
subprocess.run(
    ["node", str(HERE / "render.cjs")], input=json.dumps(jobs), text=True, check=True
)
