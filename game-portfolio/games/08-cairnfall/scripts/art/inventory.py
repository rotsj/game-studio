"""Record runtime asset identity, production source, sprite positions and audit dimensions."""
from pathlib import Path
import hashlib
import json
from PIL import Image

ROOT=Path(__file__).resolve().parents[2]
files=[]
for pack in ('field','fonts','audio'):
    for path in sorted((ROOT/'public'/pack).iterdir()):
        record={'path':path.relative_to(ROOT/'public').as_posix(),'bytes':path.stat().st_size,
                'sha256':hashlib.sha256(path.read_bytes()).hexdigest()}
        if path.suffix in ('.avif','.webp','.png'):
            with Image.open(path) as im: record['pixels']=list(im.size)
        files.append(record)
manifest={
    'game':'08-cairnfall','notice':'ASSET-LICENSES.md','families':{
        'sky':'paint.py#sky · (trial − 1) div 4 · AVIF plus WebP alternative',
        'view':'paint.py#stills · sky and three ridges for reduced motion / low compositor throughput',
        'ridge':'paint.py#ridge · layers 0–2 back to front',
        'rock / normal':'paint.py#rock · four variants for each of slab, pillar, wedge, keystone, in this order; indexed by (saved stone ID − 1) modulo 4',
        'cairn':'paint.py#cairn · stacked cover specimen',
        'dust':'paint.py#markings · 48 px cells; columns 0–5 over 270 ms, rows soft / medium / hard contact / settled',
        'marker / ribbon':'paint.py#markings · survey flags, lichen, scree, wildflowers, wind streamers',
        'trial':'insignia.py · journal plaque indexed by trial number, objective silhouette over contour lines',
        'audio':'score.py · cues.json describes seeded mono Foley, impulse bands and 90 s courses',
        'fonts':'Archivo Narrow 600 and IBM Plex Mono 400, Latin WOFF2 subsets. See public/fonts for OFL notices.'},
    'files':files}
(ROOT/'scripts/art/inventory.json').write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n')
