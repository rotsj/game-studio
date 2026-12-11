"""Produce Tideglass runtime chart layers from the original registered artwork.

Run from the repository root with `python3 asset-production/tideglass/chart-kit.py`.
The artwork is original project material; all coordinates are centred on the tile.
"""
from pathlib import Path
import shutil
import sys

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent / 'tools'), str(HERE / 'source')]
from fittings import DEFS, fitting

ROOT = HERE.parent.parent
OUT = ROOT / 'game-portfolio/games/01-tideglass/src/chart-assets'
OUT.mkdir(parents=True, exist_ok=True)
for name in ['board', 'ceramic-socket', 'cap-dry', 'cap-wet', 'elbow-dry', 'elbow-wet', 'straight-dry', 'straight-wet', 'manifold-dry', 'manifold-wet', 'pump', 'harbour', 'valve', 'delivery']:
    shutil.copyfile(HERE / 'exports' / (name + '.svg'), OUT / (name + '.svg'))
for state in ['dry', 'wet']:
    body = fitting(15, state == 'wet')
    (OUT / ('cross-' + state + '.svg')).write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="-52 -52 104 104">{DEFS}{body}</svg>\n')

# Six inspectable engraved frame plates. Marks stay inside the outer 12 board units.
colours = ['#d3ad71', '#7ed1be', '#a8cfda', '#de987e', '#d2a475', '#e3ca8d']
for index, colour in enumerate(colours):
    marks = ''.join(f'<path d="M{12 + n * 12} 4v{4 if n % 5 == 0 else 2}M{12 + n * 12} 380v-{4 if n % 5 == 0 else 2}"/>' for n in range(31))
    symbols = ''.join(f'<circle cx="{18 + n * 7}" cy="11" r="1.5" fill="{colour}"/>' for n in range(index + 1))
    content = f'<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 384 384"><rect x="1" y="1" width="382" height="382" rx="8" fill="none" stroke="{colour}" stroke-opacity=".8" stroke-width="2"/><rect x="5" y="5" width="374" height="374" rx="5" fill="none" stroke="{colour}" stroke-opacity=".38"/><g fill="none" stroke="{colour}" stroke-width=".7" opacity=".8">{marks}</g>{symbols}</svg>\n'
    (OUT / f'frame-{index + 1}.svg').write_text(content)

# State marks are separate registered layers, so symbols stay readable even when
# a chart is viewed without colour. Every mark shares the fitting's centre pivot.
marks = {
    'target-waiting': '<circle r="23" fill="none" stroke="#e9b898" stroke-width="2" stroke-dasharray="3 4"/><path d="M-5-27H5" stroke="#e9b898" stroke-width="2"/>',
    'target-lit': '<circle r="23" fill="none" stroke="#fff0b0" stroke-width="2"/><path d="M-20-26l-4-5M20-26l4-5M0-29v-5" fill="none" stroke="#fff0b0" stroke-width="2" stroke-linecap="round"/>',
    'island-waiting': '<path d="M0-16 16 0 0 16-16 0Z" fill="#293b3d" stroke="#f2d89d" stroke-width="2" stroke-dasharray="3 2"/><path d="M-4 0H4" stroke="#f2d89d" stroke-width="2"/>',
    'island-lit': '<path d="M0-16 16 0 0 16-16 0Z" fill="#b7ebd8" stroke="#f8edc4" stroke-width="2"/><circle r="4" fill="#26575a"/>',
    'fixed': '<g fill="#d5b078" stroke="#493b2c" stroke-width="1"><circle cx="-40" cy="-40" r="3"/><circle cx="40" cy="40" r="3"/></g><path d="M-42-40h4M38 40h4" stroke="#493b2c"/>',
    'linked': '<circle cx="36" cy="-35" r="12" fill="#162c31" stroke="#ebc581" stroke-width="2"/><circle cx="36" cy="-35" r="9.5" fill="none" stroke="#a88b63" stroke-width=".7" stroke-dasharray="2 2"/>',
    'blocked': '<path d="M-4-39 0-44 4-39" fill="none" stroke="#ffb39a" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><circle cy="-47" r="2" fill="#ffc6a5"/>',
    'hint': '<rect x="-47" y="-47" width="94" height="94" rx="8" fill="none" stroke="#fff0ac" stroke-width="2" stroke-dasharray="3 3"/><path d="M-17-20a27 27 0 0 1 42 8l-8-2m8 2 2-8" fill="none" stroke="#fff0ac" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>',
    'ripple': '<circle r="23" fill="none" stroke="#d7fff1" stroke-width="2"/><circle r="18" fill="none" stroke="#d7fff1" stroke-width=".8"/>',
    'spark': '<path d="M0-27v-8M0 27v8M-27 0h-8M27 0h8M-20-20l-5-5M20 20l5 5M20-20l5-5M-20 20l-5 5" fill="none" stroke="#d7fff1" stroke-width="2" stroke-linecap="round"/>',
}
for name, body in marks.items():
    (OUT / f'{name}.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="-52 -52 104 104">{body}</svg>\n')
