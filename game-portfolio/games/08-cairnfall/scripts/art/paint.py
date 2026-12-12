"""Original alpine plates, local relief maps and engravings. Python, Pillow and NumPy."""
from pathlib import Path
import math
import random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parents[2] / "public/field"
OUT.mkdir(exist_ok=True)
W, H = 1600, 900
SWATCHES = [
    ('#76999c','#ffdda4','#394951','#b7a089','#f4e3bf'),
    ('#75949e','#efdab9','#424d61','#c3a78a','#fff2d6'),
    ('#929ab1','#f5c99b','#4a4b60','#bb917d','#f7dec5'),
    ('#678c99','#cfdfcd','#3d5158','#a7a78e','#e7e9d8'),
    ('#727e99','#f1be9d','#454757','#b0988a','#f7d8b8'),
    ('#7093a7','#f7e3c6','#414e62','#c5b39a','#faf0de'),
]
def rgb(value):
    return np.array(tuple(bytes.fromhex(value.lstrip('#'))), dtype=float)

def noise(rng, w, h, gx, gy):
    small = Image.fromarray(rng.integers(0,256,(gy,gx),dtype=np.uint8))
    return np.asarray(small.resize((w,h),Image.Resampling.BICUBIC)).astype(float)/128-1

def sky(index):
    rng = np.random.default_rng(180 + index)
    up, horizon, shadow, lit, snow = map(rgb, SWATCHES[index])
    y,x = np.mgrid[:H,:W]
    vertical = np.minimum(1,y/H*1.6)**.85
    pic = up + (horizon-up)*vertical[:,:,None]
    sx, sy = W*(.57 + .025*index), H*.34
    radius = np.hypot(x-sx,y-sy)
    pic += np.exp(-radius[:,:,None]/190)*18
    pic[radius < 36] = [255,238,194]
    cloudy = noise(rng,W,H,8,22)*.6 + noise(rng,W,H,36,90)*.22 + noise(rng,W,H,90,220)*.10
    cloud = np.clip((cloudy-.04)*1.48,0,.7) * np.clip(1-abs(y/H-.32)*2.1,0,1)
    pic += cloud[:,:,None]*(np.array([247,221,183])-pic)
    # Three massifs, seen sideways. Each mountain's height field is projected front to back.
    peaks=[(-.11,.58,.24,.31),(.10,.43,.20,.27),(.29,.64,.27,.25),(.42,.49,.20,.31),
           (.61,.48,.19,.30),(.73,.78,.28,.31),(.88,.55,.19,.29),(1.07,.69,.27,.32)]
    xx = x[0]/W
    for layer in range(2):
        dz=230
        height = np.zeros((dz,W))
        z = np.arange(dz)[:,None]/dz
        n = noise(rng,W,dz,18,8)*.023 + noise(rng,W,dz,57,20)*.012 + noise(rng,W,dz,170,54)*.005
        for pi,(px,ph,pw,pz) in enumerate(peaks):
            cx = px + (index-2)*.017 + layer*.06
            center = .50 + .15*np.sin(pi*4+index)
            dx = xx[None,:]-cx + (z-center)*(.17 if pi%2 else -.13)
            # Sharp arêtes and tapered glacial valleys, with secondary spurs.
            distance = np.maximum(abs(dx)/pw+.65*abs(z-center)/pz,
                                  .60*abs(dx)/pw+abs(z-center)/pz)
            height = np.maximum(height, ph*np.maximum(0,1-distance) + n)
        height += n + .009*np.cos(48*(xx[None,:]+.38*z)) * np.minimum(1,height*4)
        gx = np.gradient(height,axis=1)*W
        gz = np.gradient(height,axis=0)*dz
        illumination = np.clip(.45 + gx*.12 + gz*.23,0,1)
        tone = shadow + (lit-shadow)*illumination[:,:,None]
        cover = np.clip((height - (.29 if layer else .19) - .08*np.maximum(0,-gx) + n*2.7 + .05*np.maximum(0,gz))*8,0,1)
        snowshade = snow - np.clip((1-illumination)[:,:,None]*np.array([94,68,46]),0,100)
        tone += (snowshade-tone)*cover[:,:,None]
        tone += (n*145)[:,:,None]
        haze = .43 if layer==0 else .17
        tone += (horizon-tone)*haze
        # Paint visible vertical spans, back to front with shared mountain grain.
        ys = ((.71+.20*z) - height*(.61 if layer else .55) - (.13 if not layer else 0))*H
        horizon_y=np.full(W,H)
        for row in reversed(range(dz)):
            upper=ys[row].astype(int).clip(0,H)
            extent=horizon_y-upper
            visible=np.flatnonzero(extent>0)
            for k in range(min(65, int(extent.max()))):
                cols=visible[extent[visible]>k]
                pic[upper[cols]+k,cols]=tone[row,cols]
            if row==dz-1:
                for col in visible:
                    pic[upper[col]:H,col]=tone[row,col]
            horizon_y=np.minimum(horizon_y,upper)
    pic += (noise(rng,W,H,380,150)*2.3 + rng.normal(0,1,(H,W)))[:,:,None]
    im = Image.fromarray(pic.clip(0,255).astype('uint8'))
    im.resize((1280,720),Image.Resampling.LANCZOS).save(OUT/f'sky-{index}.webp',quality=82)
    im.resize((2560,1440),Image.Resampling.LANCZOS).save(OUT/f'sky-{index}.avif',quality=64,speed=9,max_threads=2)

def ridge(i):
    rng=random.Random(423+i)
    im=Image.new('RGBA',(W,H))
    d=ImageDraw.Draw(im)
    keys=[(.67,.58,.70,.72,.81,.70,.55),(.78,.78,.84,.83,.80,.69,.73),(.91,.83,.91,.94,.88,.84,.89)][i]
    ys=np.interp(np.arange(W),np.linspace(0,W,len(keys)),keys)*H
    ys+=np.sin(np.arange(W)*.011+8*i)*11 + np.sin(np.arange(W)*.047)*2
    dark=['#637b74','#4b6258','#354d44'][i]; light=['#788b80','#687c6a','#607660'][i]
    d.polygon([(0,H),*enumerate(ys),(W,H)],fill=dark)
    for k in range([2600,3200,4500][i]):
        x=rng.randrange(W); y=ys[x]+rng.random()*(H-ys[x])
        length=rng.uniform(3,16)
        d.line((x,y,x+length,y+length*(.14 if x<W*.45 else -.23)),fill=rng.choice([light,dark]),width=rng.choice([1,1,2]))
    for x in range(-10,W,2 if i==0 else 4):
        t=rng.random()
        if t<.24: continue
        tx=min(W-1,max(0,x)); y=ys[tx]+rng.randint(2,34)
        h=rng.uniform(3,13+i*11)*(1+.3*math.sin(x*.024))
        tree(d,x,y,h,dark,light,rng)
    im.save(OUT/f'ridge-{i}.webp',quality=85,method=4)

def tree(d,x,y,h,dark,light,rng):
    lean=rng.uniform(-.05,.05)*h
    d.line((x,y,x+lean,y-h),fill=dark,width=max(1,int(h*.035)))
    for f in [.35,.51,.69,.86,.98]:
        w=f*h*.16
        d.polygon([(x+lean*(1-f),y-h+h*(f-.32)),(x-w,y-h+h*f),(x+1,y-h+h*(f-.10)),(x+w,y-h+h*(f+.025))],fill=dark)
        if h>16: d.line((x-w,y-h+h*f,x,y-h+h*(f-.28)),fill=light)

ROCKS=[('#736b5e','#d1bea0'),('#35434b','#8c9a98'),('#7b5849','#c9a383'),('#4b5155','#a5aba3')]
def rock(index):
    rng=np.random.default_rng(991+index)
    n=512
    y,x=np.mgrid[:n,:n]/n
    lo,hi=map(rgb,ROCKS[index//4])
    broad=noise(rng,n,n,8,6); fine=noise(rng,n,n,84,54)
    seam=y+.18*x+.07*broad+.06*np.sin(8*x+index)
    bed=np.sin(seam*(28+index%4*7))*.033 + np.sin(seam*148)*.015
    # Voronoi cleavage facets, lichen and short calcite seams.
    nearest=np.full(x.shape,20.); faces=x*0
    for _ in range(47):
        a,b,v=rng.random(3)
        dist=(x-a)**2 + ((y-b)*.62)**2
        mask=dist<nearest
        nearest[mask]=dist[mask]; faces[mask]=v
    relief = .46+.36*broad+.35*faces+.09*fine+bed
    relief+=np.clip(1.7-y*8-.45*broad,0,1)*.25 - np.clip((y-.67)*2.9+.3*broad,0,1)*.38
    col=lo+(hi-lo)*relief[:,:,None]
    vein=np.clip((.023-abs(np.sin(seam*14+index)))*38,0,1)
    col+=vein[:,:,None]*28 + rng.normal(0,2,(n,n,1))
    moss=np.clip((broad*.6+fine*.45-.53)*3.1,0,.9)
    col+=(np.array([165,165,109])-col)*moss[:,:,None]
    im=Image.fromarray(col.clip(0,255).astype('uint8'))
    # Angular sheared facets sit under calcite fracture networks. Their scale is chosen
    # for a 30-pixel body, not a close-up of the source plate.
    paint=ImageDraw.Draw(im,'RGBA')
    for j in range(18):
        xx=int(rng.uniform(-50,520)); yy=int(rng.uniform(-40,495))
        width=int(rng.uniform(35,180)); depth=int(rng.uniform(25,94))
        shear=int(rng.uniform(-50,25))
        points=[(xx,yy),(xx+width//2,yy-depth//5),(xx+width,yy+shear),(xx+width//3,yy+depth)]
        paint.polygon(points,fill=(245,228,193,int(rng.integers(10,45))) if j%3 else (36,42,38,44))
        paint.line(points[:3],fill=(248,233,200,76),width=2)
    for j in range(8):
        xx=int(rng.integers(-40,520)); yy=int(rng.integers(0,512))
        points=[(xx,yy),(xx+13,yy+38),(xx+3,yy+62),(xx+42,yy+88)]
        paint.line(points,fill=(42,42,36,95),width=3)
    im.save(OUT/f'rock-{index}.webp', quality=84)
    dy,dx=np.gradient(relief+fine*.09)
    norm=np.stack((-dx*2,-dy*2,np.ones_like(x)),axis=2)
    norm/=np.linalg.norm(norm,axis=2)[:,:,None]
    Image.fromarray(((norm+1)*127.5).astype('uint8')).save(OUT/f'normal-{index}.webp',quality=66)
    return im

def cairn(rocks):
    rng=random.Random(622)
    im=Image.new('RGBA',(620,620)); d=ImageDraw.Draw(im)
    for j,(cx,y,w,h,ang) in enumerate([(313,527,520,122,-.03),(320,432,346,104,.07),(305,360,277,78,-.07),(316,301,169,66,.05),(308,253,96,55,-.07)]):
        pts=[(-.49,.21),(-.47,-.11),(-.39,-.31),(-.15,-.48),(.18,-.43),(.43,-.24),(.49,.08),(.44,.30),(.16,.47),(-.20,.46),(-.43,.34)]
        pts=[(int(cx+a*w-b*h*ang),int(y+b*h+a*w*ang+rng.uniform(-4,4))) for a,b in pts]
        mask=Image.new('L',im.size); ImageDraw.Draw(mask).polygon(pts,fill=255)
        surf=Image.new('RGBA',im.size)
        surf.paste(rocks[[1,6,9,13,3][j]].resize((int(w)+28,int(h)+30)),(int(cx-w/2-14),int(y-h/2-15)))
        im.paste(surf,(0,0),mask)
        d.line(pts[1:6],fill='#dfcdac',width=3)
        d.line(pts[7:11],fill='#474f4b',width=4)
    im.save(OUT/'cairn.webp',quality=90)

def stills():
    # Precomposite the same ridges for reduced motion and slow compositors.
    layers=[Image.open(OUT/f'ridge-{i}.webp').resize((1280,720),Image.Resampling.LANCZOS) for i in range(3)]
    for i in range(6):
        base=Image.open(OUT/f'sky-{i}.webp').convert('RGBA')
        for layer in layers: base.alpha_composite(layer)
        base.convert('RGB').save(OUT/f'view-{i}.webp',quality=84)

def markings():
    icons=['<path d="M22 44V12l21 6-21 7" fill="#bb673d" stroke="#424c42" stroke-width="2"/>',
           '<path d="M10 40q8-10 12 0q8-18 17 0z" fill="#adb383" stroke="#4d6251"/>',
           '<path d="M9 39l14-10 11 1 11 9-9 4z" fill="#8a8c78"/><path d="M17 37l6-6 10 1-5 5" fill="#bec1a5"/>']
    for i in range(12):
        if i%4==0: form=icons[0]
        elif i%4==1: form=icons[1]
        elif i%4==2: form=icons[2]
        else:
            form='<g stroke="#596b4f" stroke-width="1.5">'+''.join(f'<path d="M26 48Q{21+j} 36 {11+4*j} {16+(j*13+i)%18}" fill="none"/><circle cx="{11+4*j}" cy="{16+(j*13+i)%18}" r="2" fill="#e1b979"/>' for j in range(7))+'</g>'
        (OUT/f'marker-{i}.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 52 52"><g transform="translate({i//4*2} 0) skewX({i//4*3-3})">{form}</g></svg>')
    (OUT/'ribbon.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 18"><g fill="none" stroke="#e8e4c9" stroke-linecap="round"><path d="M1 7c17-8 26 6 46 1s25-5 42-1"/><path d="M18 12c12-4 18 2 34-1"/></g></svg>')
    atlas=Image.new('RGBA',(48*6,48*4))
    for state in range(4):
        seeds=random.Random(82+state)
        specks=[(seeds.uniform(-.8,.8),seeds.uniform(-.9,-.22),seeds.uniform(1,3)) for _ in range(8+state*2)]
        for frame in range(6):
            tile=Image.new('RGBA',(48,48)); d=ImageDraw.Draw(tile); p=(frame+1)/6
            for vx,vy,r in specks:
                x=24+vx*p*26; y=33+vy*p*22+p*p*8
                d.polygon([(x-r,y),(x,y-r*.8),(x+r*.7,y+r*.5)], fill=(229,208-5*state,163,int(255*(1-p*.9))))
            atlas.paste(tile,(frame*48,state*48))
    atlas.save(OUT/'dust.png')

if __name__=='__main__':
    for i in range(6): sky(i)
    for i in range(3): ridge(i)
    cairn([rock(i) for i in range(16)])
    markings()
    stills()
