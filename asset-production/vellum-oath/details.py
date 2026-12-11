"""Typesetting subset and original line-cut typography companions."""

from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.misc.timeTools import timestampFromString
import shutil

OUT = (
    Path(__file__).resolve().parents[2]
    / "game-portfolio/games/23-vellum-oath/public/folio"
)
font = TTFont("/usr/share/fonts/truetype/noto/NotoSerif-Regular.ttf")
sub = subset.Subsetter()
sub.populate(
    unicodes=list(range(0x20, 0x100)) + list(range(0x2000, 0x2070)) + [0x2190, 0x2192]
)
sub.subset(font)
for record in font["name"].names:
    names = {
        1: "Court Book",
        2: "Regular",
        3: "Vellum Oath Court Book 1.0",
        4: "Court Book Regular",
        6: "CourtBook-Regular",
        16: "Court Book",
        17: "Regular",
    }
    if record.nameID in names:
        record.string = names[record.nameID].encode(record.getEncoding())
# Preserve the first edition's modification stamp in deterministic exports.
font.recalcTimestamp = False
font["head"].modified = timestampFromString("Fri Dec 11 19:26:59 2026")
font.flavor = "woff"
font.save(OUT / "book-serif.woff")
shutil.copyfile("/usr/share/doc/fonts-noto-core/copyright", OUT / "FONT-LICENSE.txt")
symbols = {
    "opening": "M13 2L21 4L13 16L11 14L5 21L3 19L9 12L7 10Z",
    "counter": "M12 2L22 6L20 15L12 22L4 15L2 6ZM12 6V17L16 13L18 8Z",
    "verdict": "M5 3L16 4L18 10L13 15L10 11L4 21L1 19L8 9L4 7Z",
    "heart": "M12 21L4 14Q-2 7 4 3Q8 0 12 6Q17 0 21 4Q27 10 12 21Z",
    "ink": "M12 1Q11 6 5 13Q0 22 12 23Q24 22 19 13Q14 6 12 1ZM7 14Q6 18 11 20Q6 20 7 14Z",
    "debt": "M2 4L12 1L22 4V16L12 23L2 16ZM12 4L9 10L13 13L9 19L17 12L12 9L15 4Z",
    "law": "M12 1L16 4L21 5L22 10L23 15L19 19L16 22L11 21L7 22L3 17L1 11L4 7L6 3ZM8 11L11 15L17 8L15 6L11 11L9 9Z",
    "condition": "M12 1L22 8L20 18L12 23L3 18L1 8ZM9 6L11 15H13L15 6ZM11 17V20H13V17Z",
}
SYMBOLS = OUT.parents[1] / "src/engravings"
SYMBOLS.mkdir(exist_ok=True)
for n, d in symbols.items():
    (SYMBOLS / (n + ".svg")).write_text(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill-rule="evenodd" d="'
        + d
        + '"/></svg>'
    )
