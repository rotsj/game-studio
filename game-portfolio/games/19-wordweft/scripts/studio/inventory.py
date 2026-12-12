"""Inventory shipped studio files and the content that determines their mapping."""
from pathlib import Path
import json,hashlib
from PIL import Image
game=Path(__file__).resolve().parents[2]
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
labels=['First Threads','Cross Stitch','Silver Rivets','Mirrorwork','Vowel Garden','Masterweaves']
rows=[]
for p in sorted((game/'public/studio').rglob('*')):
    if not p.is_file():continue
    entry={'path':str(p.relative_to(game/'public')),'bytes':p.stat().st_size,'sha256':digest(p)}
    if p.suffix=='.webp':
        with Image.open(p) as im:entry['size']=list(im.size)
        entry['source']='textiles.py'
    elif p.suffix=='.ogg':
        entry['source']='sound.py'
        entry['family']=p.stem.split('-')[0]
    elif 'fonts' in p.parts:entry['source']='fonts.py'
    else:entry['source']='editable SVG'
    if p.stem.startswith(('book-','room-','table-')):entry['book']=labels[int(p.stem.split('-')[1])-1]
    rows.append(entry)
data={'edition':'Wordweft textile studio','artSeed':177,'rights':'ASSET-LICENSES.md','files':rows,
      'inline':{'src/textile.ts':['six regional selvedges and bobbins','64 px thread token','96 px crossing flourish','tool, constraint, rivet and focus marks'],'src/art.ts':['first-touch hand']},
      'ruleSources':{name:digest(game/'src'/name) for name in ['lexicon.json','grid-library.json','campaign-layouts.json','common-words.json']}}
(game/'scripts/studio/inventory.json').write_text(json.dumps(data,indent=2)+'\n')
