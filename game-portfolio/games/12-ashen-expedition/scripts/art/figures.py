"""Original 128-unit modular figure masters. Each registered figure exports 32 poses."""

from common import *

# A species, a garment or carapace colour, and a field mark for every rules recipe.
CAST = [
    ("vanguard", "knight", "#ae6b4d", "shield"),
    ("cinder", "hood", "#b45e44", "torch"),
    ("warden", "hood", "#7c945f", "antler"),
    ("seeker", "hood", "#839c9a", "bow"),
    ("scuttle", "rat", "#8d9474", "tail"),
    ("burrow", "beetle", "#ae8163", "jaw"),
    ("sporeburst", "fungus", "#b28c65", "spots"),
    ("bulwark", "knight", "#8a9479", "shield"),
    ("firebolt", "imp", "#b56146", "eye"),
    ("pounce", "hound", "#956c59", "fire"),
    ("mend", "hood", "#b19a82", "staff"),
    ("sunder", "golem", "#a28264", "hammer"),
    ("pilfer", "beetle", "#a9b5b0", "gem"),
    ("reflect", "knight", "#a2b3b0", "mirror"),
    ("ray", "hood", "#a9a69a", "eye"),
    ("split", "beetle", "#a79c93", "spines"),
    ("drain", "worm", "#879986", "tail"),
    ("mark", "knight", "#8a9b96", "eye"),
    ("hex", "squid", "#918aa0", "eye"),
    ("dash", "hound", "#bcb7a1", "horn"),
    ("command", "knight", "#b69a64", "crown"),
    ("flare", "hood", "#d0a778", "eye"),
    ("revive", "skull", "#c0b292", "halo"),
    ("harry", "wing", "#b78968", "beak"),
    ("boss-root", "skull", "#9aa775", "antler"),
    ("boss-ash", "fungus", "#bd7352", "crown"),
    ("boss-mirror", "knight", "#c0c6b8", "crown"),
    ("boss-flood", "squid", "#86a7a4", "crown"),
    ("boss-summon", "golem", "#c5a469", "halo"),
]


def figure(i, phase=0):
    name, species, col, mark = CAST[i]
    p = path
    s = math.sin(phase)
    core = []

    def add(d, fill=col, stroke=INK, width=1.8):
        core.append(p(d, fill, stroke, width))

    if species in ["knight", "hood", "skull", "golem", "imp", "fungus"]:
        for j in [0, 1]:
            x = 22 + j * 14
            off = s * (2 if j == 0 else -2)
            core.append(
                group(
                    p("M0 0l7 -1 1 11 4 3 -2 3H0l-2 -4Z", "#494b40"),
                    f"translate({x} {43+off:.2f})",
                )
            )
        if species == "golem":
            add("M11 26l12 -8 19 2 10 10 -3 15 -10 3 -17 -2 -12 -9Z")
            add("M12 27l-7 7 3 12 8 2 3 -11Zm35 -2 10 6 3 12 -9 5 -8 -9Z")
            add("M23 18l3 -11 11 -2 8 9 -3 11 -14 2Z")
            add("M13 30l7 -5m4 8 8 5 10 -7m4 8 4 -4", "none", BONE, 1.8)
        else:
            add("M22 23q9 -7 18 2l6 8 5 17 -13 -3 -5 5 -12 -4 -9 3 5 -18Z")
            add("M22 28l-5 18 9 -3m11 -14 6 15m-15 -11 -3 9", "none", BONE, 1.1)
            add("M20 33l23 5 -2 4 -22 -5Z", "#67553d")
            if species == "knight":
                add("M20 24Q16 10 29 7q16 -5 18 13l-4 9 -10 3 -9 -4Z", "#c0bda6")
                add("M19 18l22 -5 6 6 -4 5 -9 4 -1 -7 -12 3Z", "#565f57")
                add("M22 20l10 -3m4 0 7 -2", "none", "#f0e2b9", 1.8)
            elif species == "fungus":
                add("M23 28q-4 -9 4 -17l12 -1 4 15 -7 6Z", "#d7c6a5")
                add("M7 23Q12 8 25 6l9 -3q14 1 23 19l-7 4 -10 -3 -12 4 -9 -3Z")
                for x, y, r in [
                    (19, 17, 2),
                    (27, 11, 2.4),
                    (36, 9, 1.5),
                    (45, 17, 2.4),
                ]:
                    core.append(circle(x, y, r, BONE))
            elif species == "skull" or species == "imp":
                add(
                    "M21 21l-1 -8 7 -6 13 1 6 8 -2 8 -6 2 -3 5 -9 -3 -1 -4Z",
                    BONE if species == "skull" else col,
                )
                add("M24 17l8 3 -5 4 -3 -3Zm11 2 7 -4 -1 7 -6 1Z", INK)
                if species == "imp":
                    add("M23 14L15 4l1 14 7 4Zm18 -2 9 -8 -2 14 -6 3Z", BONE)
            else:
                add("M18 24l5 -15 12 -6 6 9 6 12 -8 6 -14 -2Z")
                add("M24 22q3 -11 11 -11l7 10 -5 5 -7 1Z", "#332e28")
                add("M28 20l6 -4 5 5 -6 3Z", "#cbb797", "#39372f", 1)
        if i < 4:
            add("M47 36l4 -8 4 8 -1 11 -6 1Z", "#facf7f", "#554125", 1.7)
            core.append(circle(51, 40, 2.2, "#fff0bb"))
    elif species in ["hound", "rat"]:
        add(
            "M13 35Q6 28 3 31q4 -13 16 -1l12 -4 9 -9 7 2 5 -7 2 11 6 8 -7 6 -10 -2 -8 8 -15 1 -4 8 -6 -1 6 -14Z"
        )
        add("M27 42l8 -3 8 8 -4 4 -7 -5 -8 2Z")
        if species == "rat":
            core.append(circle(43, 22, 6, "#a58c77", INK, 2))
        add("M15 32q6 -3 13 -2m14 -4 6 -1", "none", BONE, 1.7)
        core.append(circle(51, 27, 2, "#f4cc92"))
    elif species == "beetle":
        for y in [27, 35, 43]:
            add(f"M20 {y}l-9 -5 -7 7m38 -1 11 -7 6 6", "none", INK, 4)
        add("M17 37q-1 -18 13 -22q17 0 19 19l-4 12 -13 7 -12 -6Z")
        add("M24 18l-5 -10 8 5 5 -3 7 1 6 -7 1 12 -6 6 -10 1Z")
        add("M31 22l1 28m-11 -14 1 -7m16 -3 4 6", "none", BONE, 1.8)
    elif species == "worm":
        add(
            "M6 48q13 -2 12 -15q-4 -15 5 -20q11 -9 23 -2q14 9 11 20l-7 5 -10 -6 -2 -9q-8 -4 -8 5q5 16 -4 23 -13 7 -20 -1Z"
        )
        add(
            "M18 38l10 4m-10 -12 11 3m-9 -14 10 3m9 -12 -2 9m11 -5 -6 8",
            "none",
            BONE,
            2,
        )
    elif species == "squid":
        for x in range(13, 49, 7):
            add(f"M{x} 32q-6 10 {int(s*4)} 15t-4 7q13 1 10 -7l1 -15Z")
        add("M13 33q-5 -12 7 -24l12 -7 15 11q9 9 3 20l-12 8 -10 -2Z")
        add("M19 19l8 -8m11 -1 8 10", "none", BONE, 2)
    elif species == "wing":
        add("M31 30Q17 14 4 10l2 15 6 2 2 6 13 7 -8 10 14 -3 9 -11 14 -9 -1 -6 -14 2Z")
        add("M30 30Q36 14 55 7l-4 13 -8 9Z")
        add("M8 16l12 12m21 -7 8 -8", "none", BONE, 2)
    if mark == "shield" or mark == "mirror":
        add(
            "M5 31l11 -7 10 3 -1 15 -9 8 -9 -6Z",
            "#78877b" if mark == "shield" else "#b2c6bd",
            "#393d34",
            2,
        )
        add("M10 32l10 -4 -4 15Z", GOLD)
    if mark in ["eye", "fire"] or name in ["firebolt", "ray", "harry", "flare", "hex"]:
        add("M22 24q10 -13 21 -1q-9 12 -21 1Z", "#fbefd9")
        core.append(circle(33, 23, 3.8, INK))
    if mark in ["bow", "staff", "torch", "hammer"]:
        add("M10 53L16 11", "none", "#d2b88a", 3)
        if mark == "bow":
            add("M15 9Q-2 24 11 53Z", "none", "#a58c61", 1.8)
        if mark == "torch":
            add("M9 13Q5 7 16 1l2 6 3 3 -4 7Z", "#e7a260")
        if mark == "hammer":
            add("M5 10l18 1 1 9 -18 -2Z", "#baa580")
    if mark == "antler":
        add(
            "M25 14l-7 -5 -7 -1 5 -1 -4 -5m25 11 8 -6 5 -1 -3 -4",
            "none",
            "#dbc79f",
            2.4,
        )
    if mark == "crown":
        add("M19 13l-2 -11 9 6 6 -8 5 7 9 -5 -3 12Z", GOLD)
    if mark == "halo":
        core.insert(0, circle(33, 17, 15, "none", GOLD, 3))
    if mark in ["gem", "spines", "horn"]:
        add("M29 19l3 -12 6 12 -5 8Z", "#c6d6c6")
    if i >= 24:
        core.insert(0, circle(32, 27, 23, "none", "#d6ae6e", 1.2))
    return "".join(core)


def actors():
    # Bound to a shared foot pivot. Only presentation changes with phase.
    master = Image.new("RGBA", (32 * 64, len(CAST) * 64))
    for i, (name, *_) in enumerate(CAST):
        frames = []
        for f in range(32):
            phase = 2 * math.pi * (f % 16) / 16
            dx = 0
            dy = 0
            angle = 0
            sy = 1
            opacity = 1
            if f < 16:
                dy = -abs(math.sin(phase)) * 2
                angle = 2 * math.sin(phase)
            elif f < 20:
                sy = 1 + math.sin((f - 16) * math.pi / 2) * 0.018
            elif f < 24:
                dx = [-2, 4, 2, 0][f - 20]
                angle = [-4, 9, 4, 0][f - 20]
            elif f < 28:
                angle = [-8, -4, 2, 0][f - 24]
                dy = -1
            else:
                angle = [-9, -22, -48, -70][f - 28]
                sy = [0.96, 0.89, 0.76, 0.56][f - 28]
                opacity = [1, 0.94, 0.75, 0.48][f - 28]
            body = group(
                figure(i, phase if f < 16 else 0),
                f"translate({32+dx:.2f} {54+dy:.2f}) rotate({angle:.2f}) scale(1 {sy:.3f}) translate(-32 -54)",
                f'opacity="{opacity}"',
            )
            frames.append(
                f'<svg x="{f*128}" width="128" height="128" viewBox="0 0 64 64">{body}</svg>'
            )
        im = render(svg("".join(frames), 4096, 128), None).resize(
            (2048, 64), Image.Resampling.LANCZOS
        )
        master.paste(im, (0, i * 64))
    master.save(OUT / "figures.webp", quality=92, method=4)


if __name__ == "__main__":
    actors()
