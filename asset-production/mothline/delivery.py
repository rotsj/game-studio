"""Index source and runtime exports, receipts, sample registration and rights."""
from pathlib import Path
import hashlib
import json
import tarfile
import sys
ROOT=Path(__file__).resolve().parents[2]
HERE=Path(__file__).parent
GAME=ROOT/'game-portfolio/games/07-mothline'
OUT=GAME/'public/nocturne'
# Optional pinned Fontsource tarball, obtained with npm pack @fontsource/spectral@5.3.1.
if len(sys.argv)>1:
    with tarfile.open(sys.argv[1]) as t:
        for member,out in [('package/files/spectral-latin-400-normal.woff2','spectral.woff2'),('package/LICENSE','Spectral-OFL.txt')]:
            (OUT/out).write_bytes(t.extractfile(member).read())
notices=[]
seen=set()
def notice(pkg):
    if pkg in seen or pkg.startswith('@types/') or pkg=='@webgpu/types':return
    seen.add(pkg)
    directory=GAME/'node_modules'/pkg
    meta=json.loads((directory/'package.json').read_text())
    license_files=sorted(f for f in directory.iterdir() if f.name.lower().startswith(('license','licence','copying')))
    for f in license_files:
        if f.is_file():notices.append(pkg+' '+meta['version']+'\n'+f.read_text(errors='replace').strip()+'\n')
    for child in meta.get('dependencies',{}):notice(child)
notice('pixi.js')
(OUT/'Pixi-notices.txt').write_text('\n'.join(notices))
def record(f):
    b=f.read_bytes()
    source='illustrate.py'
    if f.suffix=='.ogg' or f.name=='score.json':source='score.py'
    if f.suffix in ['.txt','.woff2']:source='delivery.py'
    return {'path':str(f.relative_to(ROOT)),'bytes':len(b),'sha256':hashlib.sha256(b).hexdigest(),'recipe':source}
moths=['scout','tank','fast','shade','armored']
palette=['swept ivory forewing','broad scalloped ochre','long blue dart','notched violet costa','faceted copper shell']
roles=['ordinary','high vitality','fast flight','immune to amber','18% amber damage']
lamps={'amber':['wide','hot'],'moon':['pull','slow'],'prism':['beam','burst']}
inventory={
 'title':'Mothline','route':'/games/mothline/','runtime':[record(f) for f in sorted(OUT.iterdir()) if f.is_file()],
 'pressMasters':[record(f) for f in sorted((HERE/'masters').glob('*.webp'))],
 'rights':'Original Small Worlds project material except the Spectral OFL and third-party Pixi code notices.',
 'routes':['meadow','switchback','crosswind','split'],'gardenMap':{str(i):{'route':i%4,'chapterSeal':f'plaque-{i:02}'} for i in range(20)},
 'specimens':{k:{'silhouette':palette[i],'marker':k+'-mark.svg','resistance':roles[i],'loops':['fly','elite','hit'],'frames':8} for i,k in enumerate(moths)},
 'lamps':{k:{'base':bs[0],'levels2and3':bs,'pivot':[.5,.5],'idleFrames':[0,1,2,3],'litFrames':[4,5,6,7]} for k,bs in lamps.items()},
 'registration':{'units':{'pressCell':384,'primaryCell':128,'fallbackCell':64,'lookup':'specimens.json','fallbackRectScale':.5},'effects':{'pressCell':512,'displayCell':64,'columns':8,'framesEach':32,'strips':['beam','pollen','glow','leak']}},
 'audio':json.loads((OUT/'score.json').read_text()),
}
(HERE/'delivery.json').write_text(json.dumps(inventory,indent=2)+'\n')
