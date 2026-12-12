"""48 kHz mono original instrumental loops and event Foley. Reuses the studio's
band-limited noise and modal envelope tools. FFmpeg encodes local Ogg/Opus."""
import sys, subprocess
from pathlib import Path
import numpy as np
HERE=Path(__file__).resolve()
sys.path.insert(0,str(HERE.parents[5]/'asset-production/tools'))
from audio import RATE, TAU, clock, band, burst
OUT=HERE.parents[2]/'public/audio'
EFFECTS=['brush-a','brush-b','brush-c','mix-a','mix-b','double-a','double-b','glass-a','glass-b','blocked-a','blocked-b','gate','turn','undo','hint','star','dry','select']

def encode(name,signal):
    # Bit-exact muxing gives reproducible page serials.
    subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(RATE),'-ac','1','-i','pipe:0','-c:a','libopus','-b:a','28k','-application','audio','-fflags','+bitexact',str(OUT/(name+'.ogg'))],input=signal.astype('<f4').tobytes(),check=True)

def note(t,f,decay=0.28,glass=False):
    partials=[(1,1),(2.72,.23),(4.13,.14)] if glass else [(1,1),(2,.34),(3,.15),(4,.08)]
    return sum(a*np.sin(TAU*f*k*t)*burst(t,0,decay/(k**.64)) for k,a in partials)

def cue(i,name):
    rng=np.random.default_rng(30+i);t=clock(.86 if name=='star' else .50)
    rub=band(len(t),rng,1700+i*50,800)
    def chime(f,dt,decay=.18):return note(np.maximum(0,t-dt),f,decay,True)
    if name.startswith('brush'): y=rub*burst(t,.005,.052)*.32+note(t,117+i*6,.025)
    elif name.startswith('mix'):y=np.sin(TAU*(335*t-1360*t*t))*burst(t,.005,.045)+chime(392+i*13,.035,.11)*.4
    elif name.startswith('double'):
        shift=1 if name.endswith('a') else 1.05946
        y=chime(523*shift,0)+chime(659*shift,.025)*.6+chime(784*shift,.05)*.35
    elif name.startswith('glass'):y=sum(chime(rng.uniform(1100,2950),rng.uniform(.003,.084),.06)*.35 for _ in range(8))+rub*burst(t,0,.027)
    elif name.startswith('blocked'):y=note(t,88+i,.038)+rub*.15*burst(t,.006,.02)
    elif name in ['gate','turn']:y=rub*burst(t,0,.018)+chime(760 if name=='gate' else 580,.035,.05)
    elif name=='undo':y=chime(420,0)+chime(310,.09)
    elif name=='hint':y=chime(523,0)+chime(698,.10)
    elif name=='star':y=chime(523,0)+chime(659,.11)+chime(784,.22,.33)
    elif name=='dry':y=note(t,220,.12)+.8*note(np.maximum(t-.13,0),165,.18)+rub*.12*burst(t,.014,.14)
    else:y=note(t,465,.075)
    y[-1600:]*=np.linspace(1,0,1600)
    encode(name,.58*y/max(abs(y)))

SCALES=[[0,4,7,9,12],[0,3,7,10,12],[0,5,7,9,14],[0,3,5,7,10],[0,2,7,9,12],[0,4,6,9,11]]
def book(i):
    rng=np.random.default_rng(802+i)
    tune=np.zeros(35*RATE)
    def place(f,at,gain,length,glass=False):
        t=clock(length);take=int(at*RATE)
        tune[take:take+len(t)] += gain*note(t,f,.48 if glass else .32,glass)
    root=[220,196,233.08,246.94,207.65,261.63][i]
    for bar in range(8):
        at=bar*4.375
        bass=root*(1 if bar%4<2 else .75)
        place(bass*.5,at,.28,1.7);place(bass*.75,at+1.62,.16,1.5)
        for j,beat in enumerate([.52,1.08,2.34,2.96]):
            degree=SCALES[i][(bar+2*j+(bar//2))%5]
            place(root*2**(degree/12),at+beat,.17 if j!=2 else .20,.95,(bar+j)%3==0)
    encode('music-'+str(i),tune*.65)
    t=clock(45); drift=(1+np.cos(TAU*t/45+1.5*i))*.5
    ambience=band(len(t),rng,220+25*i,90)*.012*(.5+.45*drift)
    for at in np.arange(.8,43,2.2):
        duration=rng.uniform(.31,1.08);local=clock(duration);offset=round(at*RATE)
        ambience[offset:offset+len(local)] += band(len(local),rng,1250+i*70,430)*np.sin(np.pi*local/duration)**2*.03
    encode('paper-'+str(i),ambience)
if __name__=='__main__':
    OUT.mkdir(exist_ok=True,parents=True)
    for i,name in enumerate(EFFECTS):cue(i,name)
    for i in range(6):book(i)
