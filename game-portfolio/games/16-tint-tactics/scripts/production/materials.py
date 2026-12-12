"""Generate six 1600 px monoprint papers. Brush filaments follow a curved pull,
lifting at each end. One translucent dry pass leaves bands of uninked stock."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[2] / "public/studio"
FAMILIES = [
    ("#efdfb9", "#2f675c", "#e59165", "#bb7249"),
    ("#e5d7b0", "#73794c", "#d5a257", "#a7654b"),
    ("#e4dbbd", "#477579", "#92b8af", "#c88554"),
    ("#f0d7b7", "#965a63", "#d28e78", "#727b69"),
    ("#e5d7b4", "#746446", "#d09b4e", "#6f8880"),
    ("#dfd9c4", "#526681", "#a38493", "#c38f5f"),
]

def stroke(draw, rng, start, end, bend, width, colour):
    a, b = np.array(start), np.array(end)
    tangent = (b-a) / np.linalg.norm(b-a)
    normal = np.array([-tangent[1],tangent[0]])
    for offset in np.arange(-width, width, 1.65):
        t = np.linspace(rng.uniform(0,.045),rng.uniform(.90,1),66)
        side = offset * (.58+.41*np.sin(t*np.pi)) + bend*np.sin(t*np.pi) + 2.4*np.sin(t*7+offset*.012)
        points = a + t[:,None]*(b-a) + side[:,None]*normal
        ink = rng.uniform(.87,1.08)
        rgb = tuple(max(0,min(255,round(int(colour[i:i+2],16)*ink))) for i in (1,3,5))
        if rng.random()>.06: draw.line([tuple(p) for p in points], fill=rgb,width=int(rng.integers(1,4)))

def make(f, colors):
    rng = np.random.default_rng(1281+f)
    paper, ink, clay, ochre = colors
    image = Image.new("RGB",(1600,920),paper)
    d = ImageDraw.Draw(image)
    # Off-register transfers around the edge of the printing bed.
    for x,y,rad in [(1500,100,195),(1490,112,171),(-70,670,243)]:
        for i in range(145):
            a = rng.uniform(-5,5)
            d.arc((x-rad+a,y-rad+a,x+rad+a,y+rad+a),int(18+i*.9),int(188+i*.65),fill=ochre,width=1)
    stroke(d,rng,(-160,250+f*7),(562,-55),-58,169,ink)
    stroke(d,rng,(-150,420),(295,-60),-81,28,ink)
    stroke(d,rng,(1020,1020),(1740,646-f*6),75,140,clay)
    stroke(d,rng,(1220,1030),(1700,760),27,37,ink)
    # Offset registration crosses and torn strips of a printed measurement grid.
    for x,y in [(95,118),(1484,798),(1518,140),(78,797)]:
        d.ellipse((x-19,y-19,x+19,y+19),outline=ochre,width=2)
        d.line((x-35,y,x+35,y),fill=ochre,width=2);d.line((x,y-35,x,y+35),fill=ochre,width=2)
    # Silk-screen tests from each book's stencil: mix, pin, glass, wild,
    # shutter and turn. Intentionally confined to the sheet's perimeter.
    for j in range(3):
        x,y=157-24*j,685+46*j
        if f==0:
            d.ellipse((x-21,y-20,x+12,y+13),outline=ink,width=3)
            d.ellipse((x-6,y-9,x+27,y+24),outline=ochre,width=3)
        elif f==1:
            d.ellipse((x-20,y-20,x+20,y+20),outline=ink,width=3)
            d.ellipse((x-15,y-15,x+15,y+15),outline=ochre,width=2)
            d.line((x-10,y+10,x+10,y-10),fill=ink,width=4)
        elif f==2:
            d.line([(x-20,y-17),(x+8,y-17),(x+21,y-4),(x+21,y+18),(x-20,y+18),(x-20,y-17)],fill=ink,width=3)
            d.line((x-13,y+8,x+6,y-11),fill=ochre,width=2)
        elif f==3:
            d.line([(x,y-24),(x+7,y-6),(x+23,y),(x+7,y+6),(x,y+24),(x-7,y+6),(x-23,y),(x-7,y-6),(x,y-24)],fill=ink,width=3)
        elif f==4:
            d.rectangle((x-23,y-13,x+23,y+13),outline=ink,width=3)
            for k in (-13,-3,7): d.line((x+k-4,y+9,x+k+8,y-9),fill=ochre,width=3)
        else:
            d.arc((x-20,y-20,x+20,y+20),30,331,fill=ink,width=3)
            d.line((x+8,y-12,x+20,y-7,x+23,y-20),fill=ink,width=3)
    for i in range(27):
        d.line((98+i*10,858,98+i*10,858-(18 if i%5==0 else 8)),fill=ochre,width=2)
    for _ in range(620):
        x,y=rng.uniform(-30,1630),rng.uniform(-20,940)
        if 250 < x < 1280 and 80 < y < 825: continue
        r=rng.exponential(1.7)
        d.ellipse((x-r,y-r,x+r*1.6,y+r),fill=ochre)
    rgb=np.asarray(image).astype(float)
    broad=np.asarray(Image.fromarray(rng.integers(0,255,(25,49),dtype='uint8')).resize(image.size,Image.Resampling.BICUBIC)).astype(float)
    fibre=rng.normal(0,2,(920,1600)) + .034*(broad-127) + rng.normal(0,.7,(920,1))
    Image.fromarray(np.uint8(np.clip(rgb+fibre[:,:,None],0,255))).save(OUT/f"book-{f}.webp",quality=74,method=6)

if __name__=="__main__":
    OUT.mkdir(exist_ok=True,parents=True)
    for i,c in enumerate(FAMILIES): make(i,c)
