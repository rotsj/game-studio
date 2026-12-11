"""Mounted specimen thumbnails and family-specific engraved borders for the hand."""

from PIL import Image
from plates import SPECIMENS


def mount(out):
    for key in SPECIMENS:
        master = Image.open(out / f"card-{key}.webp").convert("RGB")
        cut = master.crop((0, 120, 768, 930))
        cut.thumbnail((258, 242), Image.Resampling.LANCZOS)
        card = Image.new("RGB", (310, 242), master.getpixel((9, 18)))
        margin = (card.width - cut.width) // 2
        card.paste(cut.crop((0, 0, 2, cut.height)).resize((margin, 242)), (0, 0))
        card.paste(cut, (margin, 0))
        card.paste(
            cut.crop((cut.width - 2, 0, cut.width, cut.height)).resize(
                (card.width - margin - cut.width, 242)
            ),
            (margin + cut.width, 0),
        )
        card.save(out / f"hand-{key}.webp", quality=84, method=4)
    for family, ink in [
        ("trail", "#497357"),
        ("thorn", "#92523d"),
        ("seed", "#72773f"),
    ]:
        corners = "M3 19V3h17m-12 0v5H3m116-5h-17m17 0v16m-5-16v5h5M3 159v18h17m-12 0v-5H3m116 5h-17m17 0v-18m-5 18v-5h5"
        decoration = f'<path d="{corners}" fill="none" stroke="{ink}" stroke-width="1"/><path d="M47 176h8l6-3 6 3h8" stroke="{ink}" fill="none" stroke-width=".8"/>'
        (out / f"frame-{family}.svg").write_text(
            '<svg xmlns="http://www.w3.org/2000/svg" width="122" height="180" viewBox="0 0 122 180" preserveAspectRatio="none">'
            + decoration
            + "</svg>\n"
        )


def scene_thumbnails(out):
    for i in range(4):
        for plane in ["backdrop", "midground", "foreground"]:
            suffix = "avif" if plane == "backdrop" else "webp"
            stem = f"wood-{i}-{plane}"
            pic = Image.open(out / f"{stem}.{suffix}")
            pic.thumbnail((920, 460), Image.Resampling.LANCZOS)
            pic.save(out / f"{stem}-screen.webp", quality=82, method=4)
    for name in ["howler", "tyrant", "heron", "choir", "stag"]:
        pic = Image.open(out / f"{name}.webp")
        pic.thumbnail((620, 465), Image.Resampling.LANCZOS)
        pic.save(out / f"{name}-screen.webp", quality=84, method=4)
