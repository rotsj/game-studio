"""Granular alpine Foley and three seamless 90 s studies. Seed 8031, mono 24 kHz."""
from pathlib import Path
import numpy as np
from scipy import signal
import subprocess
import json

OUT=Path(__file__).resolve().parents[2]/'public/audio'
FS=24000
rng=np.random.default_rng(8031)
tau=np.pi*2
inventory={}
def band(n,low,high):
    sos=signal.butter(2,[low,high],btype='bandpass',fs=FS,output='sos')
    return signal.sosfilt(sos,rng.normal(size=n))
def envelope(t,at,decay):
    x=np.maximum(0,t-at)
    return (1-np.exp(-x/.003))*np.exp(-x/decay)
def encode(name,samples,peak,description):
    pcm=np.clip(samples*peak/max(np.max(abs(samples)),.001),-1,1)
    subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(FS),'-ac','1','-i','pipe:0','-c:a','libvorbis','-q:a','2','-map_metadata','-1','-fflags','+bitexact','-flags:a','+bitexact',str(OUT/(name+'.ogg'))],input=pcm.astype('<f4').tobytes(),check=True)
    inventory[name]={'seconds':len(pcm)/FS,'peak':peak,'event':description}
def cue(kind,i):
    dur={'lift':.16,'release':.22,'impact':.48,'scrape':.34,'slide':.51,'collapse':1.2,'tick':.09,'settle':.46,'qualify':.67,'clear':1.45,'exhaust':1.23}[kind]
    t=np.arange(round(FS*dur))/FS; n=len(t)
    f={'lift':460,'release':240,'impact':142,'scrape':620,'slide':370,'collapse':86,'tick':1300,'settle':560,'qualify':294,'clear':220,'exhaust':156}[kind] * (1+i*.105)
    grains=band(n,520+i*84,5400)
    modes=sum(a*np.sin(tau*t*f*p)*np.exp(-t*8*p) for p,a in [(1,.7),(1.72,.26),(2.81,.12)])
    if kind in ['lift','release','impact','scrape','slide','collapse','tick']:
        sig=modes*envelope(t,0,.09)*(.8 if kind in ['impact','collapse','tick'] else .18)
        count={'lift':6,'release':3,'impact':5,'scrape':24,'slide':30,'collapse':19,'tick':1}[kind]
        for j in range(count):
            at=(j/count)**1.4*dur*.66
            sig+=grains*envelope(t,at,.007+rng.random()*.032)*(.22+.68*rng.random())*(1-j/count)
        if kind in ['impact','collapse']: sig+=band(n,58,430)*envelope(t,0,.085)*2
    else:
        tones={'settle':[1,1.5],'qualify':[1,1.25,1.5],'clear':[1,1.5,2,2.5],'exhaust':[1.2,1,.75]}[kind]
        sig=np.zeros(n)
        for j,p in enumerate(tones):
            at=dur*.48*j/len(tones)
            sig+=envelope(t,at,dur*.2)*(np.sin(tau*f*p*(t-at))+.22*np.sin(tau*f*p*2.013*(t-at)))
    sig*=np.minimum(1,(dur-t)*35)
    encode(f'{kind}-{i}',sig,.55 if kind!='tick' else .22,kind)

def loop(i):
    t=np.arange(FS*90)/FS
    # Periodic noise tiles overlap at the join. Frequencies use whole cycles per 90 s.
    breezes=band(len(t),110+i*34,650+i*76)
    water=band(len(t),985,4800)*(.09+np.sin(tau*9*t/90)*.025)
    wind=breezes*(.31+.09*np.sin(tau*t/90)+.12*np.sin(tau*3*t/90)) + water
    cross=FS*2
    blend=np.linspace(0,1,cross)
    wind[:cross]=wind[-cross:]*(1-blend)+wind[:cross]*blend
    # Keep a sample-contiguous bed across the loop origin.
    wind[:cross]=wind[-1]*(1-blend)**8 + wind[:cross]*(1-(1-blend)**8)
    motif=np.zeros(len(t))
    for j,f in enumerate([110,146.83,164.81,123.47]):
        at=6+j*19+i
        env=np.sin(np.pi*np.clip((t-at)/8,0,1))**2
        motif+=env*(.042*np.sin(tau*f*t+.22*np.sin(.8*t))+.012*np.sin(tau*f*2.003*t))
    encode(f'ridge-{i}',wind+motif,.32,'wind, distant water, bowed metal')
for family,total in [('lift',3),('release',4),('impact',6),('scrape',4),('slide',3),('collapse',1),('tick',1),('settle',1),('qualify',1),('clear',1),('exhaust',1)]:
    for variant in range(total): cue(family,variant)
for variant in range(3): loop(variant)
(OUT/'cues.json').write_text(json.dumps({'sampleRate':FS,'channels':1,'seed':8031,'normalMomentumBands':[0.25,3,8],'slideSpeed':1.1,'files':inventory},indent=2)+'\n')
