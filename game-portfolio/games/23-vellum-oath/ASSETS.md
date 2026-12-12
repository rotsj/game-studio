# Original rival atlas

Shipped file: `public/oath-houses.webp` (four columns × two rows). Generated original PNG was converted to WebP quality 82 for the installed asset cache. Source icon: `public/icon.svg`; PNG app icons are intentional source assets.

Image-generation prompt:

> Use case: stylized-concept. Asset type: a single 4-column by 2-row illustrated enemy portrait atlas for the original portrait card-combat game Vellum Oath. Exactly eight equally sized rectangular cells, no spacing, each portrait fully inside its cell. Original folklore rivals in reading order: a bronze stag magistrate with scroll antlers; a red fox duelist wearing vermilion lacquer; an owl archivist with ivory paper wings; a jade serpent alchemist; an armored tortoise sentinel with brass seal; a white moth oracle with ink eyes; a scarlet crane executioner carrying a long folded-paper blade; a regal black lion whose mane is made of golden calligraphy ribbons. Painted premium indie card-game illustration, bold angular silhouettes, ink outlines, expressive faces, layered screenprint texture, strong lighting, richly detailed but readable at small sizes. Palette dominated by saturated vermilion, deep jade, ivory and wax gold, black-blue shadows; each cell has a distinct richly colored atmospheric backdrop. Tight head-and-shoulders framing. Consistent art direction, visually sophisticated. No text, numbers, logos, UI borders or watermarks. This is original game artwork, not a mockup.

## Remastered court

The eight colored plates retain the project-original rivals and add separate engraved frame overlays. Each house's framing favors its face. The original atlas remains available to previous offline clients and the existing integrity tests.

The 72 legal leaves pair eighteen individually drawn engravings with one of four printing inks, hatch directions and school tools. Three columns of six rows form each transparent 1260 × 1680 WebP. The frame map, checksums, picture dimensions, music sample windows, font version and provenance are in [the engraved inventory](../../../asset-production/vellum-oath/inventory.json). All new sounds and the recorded score are original synthesis.

From the repository root, run the four scripts below in order. They use Python 3, Pillow, NumPy, fontTools, Inkscape, FFmpeg, Debian's Noto Serif Regular file and the existing portfolio art and audio helpers.

```sh
python asset-production/vellum-oath/plates.py
python asset-production/vellum-oath/chamber.py
python asset-production/vellum-oath/details.py
python asset-production/vellum-oath/inventory.py
```

All runtime exports live under this game's scope. SVG status symbols live in `src/engravings` and Vite embeds them in the stylesheet. The credits and complete font notice ship in `public/folio`. CSS supplies the paper lift, ink underline, ripple and the reduced-motion replacements.
