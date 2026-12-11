"""Inventory the Tideglass runtime artwork and sound masters, with stable source hashes."""
import hashlib
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
GAME = HERE.parents[1] / 'game-portfolio/games/01-tideglass'
ROOT = GAME.parents[2]
entries = []
audio = json.loads((HERE / 'audio/runtime-cues.json').read_text())['assets']

def record(file, source, role, **meta):
    data = file.read_bytes()
    entries.append(dict(path=file.relative_to(ROOT).as_posix(), source=source, role=role,
                        bytes=len(data), sha256=hashlib.sha256(data).hexdigest(), **meta))

for file in sorted((GAME/'src/chart-assets').glob('*.svg')):
    name = file.stem
    ref = {
        'pump': 'Chart.source', 'harbour': 'Chart.ends', 'delivery': 'Chart.required',
        'valve': 'Chart.valves', 'linked': 'Chart.pairs', 'fixed': 'Chart.locked',
        'blocked': 'Wet port without an accepting neighbour', 'hint': 'suggestedTurn(chart)',
        'board': 'Square chart surround', 'ceramic-socket': 'Every occupied cell',
        'ripple': 'New water arrival', 'spark': 'Impact variant and Surge foam',
    }.get(name)
    if name.startswith('frame-'):
        ref = 'District '+name[-1]
    elif name.startswith(('island-', 'target-')):
        ref = 'Island delivery' if name.startswith('island-') else 'Harbour light'
        ref += ', '+name.split('-')[1]
    if not ref:
        family, state = name.split('-')
        ref = f'{family} mask, {state} from trace(chart).wet'
    record(file,'asset-production/tideglass/chart-kit.py', ref, pivot=[0.5,0.5], runtime='inline SVG symbol')
for file in sorted((GAME/'public/harbours').glob('*')):
    if file.suffix == '.avif':
        record(file,'asset-production/tideglass/harbours.py','District '+file.stem[-1]+' engraved harbour',dimensions=[2048,1024])
    else:
        record(file,'asset-production/tideglass/harbours.py','Transparent '+file.stem+' overlay',dimensions=[540,270])
for name, cue in audio.items():
    record(GAME/cue['path'],'asset-production/tideglass/audio_recipe.py',cue['role'],samples=cue['samples'],channels=1,hz=48000)
for file in sorted((GAME/'public/type').glob('*.woff2')):
    family=file.stem.split('-latin-')[0]
    record(file,f'@fontsource/{family}@5.3.1','Local Latin webfont',license=family+'-OFL.txt')
for file in sorted((GAME/'public').glob('*icon*')):
    record(file,'asset-production/tideglass/insignia.mjs','Install and launcher icon')
for file in sorted((HERE/'interface').glob('*.svg')):
    record(file,'game-portfolio/games/01-tideglass/src/art.ts','Interface symbol sheet',runtime='inline SVG paths')
(HERE/'delivery.json').write_text(json.dumps({'game':'01-tideglass','notice':'game-portfolio/games/01-tideglass/ASSET-LICENSES.md','assets':entries},indent=2)+'\n')
