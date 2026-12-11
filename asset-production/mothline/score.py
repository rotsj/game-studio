"""Original 48 kHz mono score. Each 90 s counterline shares the idle stem's clock."""
from pathlib import Path
import math
import json
import subprocess
import numpy as np
ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'game-portfolio/games/07-mothline/public/nocturne'
RATE=48000
TAU=np.pi*2
ROUTES=['meadow','switchback','crosswind','split']
# pitch, decay, interval motif, material (0 glass, 1 seedpod, 2 breath, 3 wire)
CUES={
 'socket':(490,.08,[0],1),'pickup':(329,.11,[0,7],2),'cancel':(329,.09,[7,0],2),
 'plant':(220,.15,[0,12,7],1),'amber':(156,.14,[0,5],1),'moon':(369,.20,[0,-5],2),
 'prism':(659,.14,[0,7,12],3),'resist':(246,.12,[1,0],3),'kill':(494,.14,[0,4],0),
 'resonance':(523,.24,[0,4,7,12],0),'leak':(196,.26,[0,-5],2),'first-leak':(220,.28,[0,-2,-7],2),
 'replant':(293,.14,[7,3,0],1),'release':(293,.23,[0,7,12],2),'reward':(440,.23,[0,7,9],0),
 'upgrade':(330,.22,[0,4,9],3),'lure':(247,.22,[0,7,1],2),'victory':(330,.38,[0,4,7,11,12],0),
 'loss':(220,.41,[7,2,0,-5],2),'petal':(659,.24,[0,7,12],0),'unlock':(392,.27,[0,5,9,12],3)}
def encode(name,y,bitrate):
    data=np.clip(y,-.90,.90).astype('<f4').tobytes()
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','f32le','-ar',str(RATE),'-ac','1','-i','pipe:','-c:a','libopus','-b:a',bitrate,'-application','audio','-compression_level','5',str(OUT/(name+'.ogg'))],input=data,check=True)
def chime(t,hz,decay,material):
    env=-np.expm1(-t/.008)*np.exp(-t/decay)
    overtone=[2.01,2.77,1.005,3.98][material]
    return env*(np.sin(TAU*hz*t)+.26*np.sin(TAU*hz*overtone*t)+.085*np.sin(TAU*hz*4.92*t))
for j,(name,(hz,decay,melody,material)) in enumerate(CUES.items()):
    for variant in range(2):
        t=np.arange(round(RATE*(decay*5+.085*len(melody))))/RATE
        a=np.zeros_like(t)
        for i,n in enumerate(melody):
            start=int(i*(.078+variant*.008)*RATE);x=t[:len(t)-start]
            a[start:]+=.24*chime(x,hz*2**((n+variant*.2)/12),decay,material)
        encode(f'{name}-{variant}',a,'36k')
for idx,route in enumerate(ROUTES):
    rng=np.random.default_rng(9001+idx)
    n=90*RATE
    root=[146.832,130.813,164.814,138.591][idx]
    mode=[[0,4,7,9,12],[0,2,5,7,10],[0,3,5,9,12],[0,3,7,10,12]][idx]
    for wave in [False,True]:
        y=np.zeros(n,dtype='float32')
        def note(at,hz,decay,duration,gain,material):
            t=np.arange(int(duration*RATE))/RATE
            v=chime(t,hz,decay,material)*gain
            start=round(at*RATE)%n
            tail=min(len(t),n-start)
            y[start:start+tail]+=v[:tail]
            if tail<len(t): y[:len(t)-tail]+=v[tail:]
        if not wave:
            t=np.arange(n)/RATE
            # Quiet wind through greenhouse panes and whistling crickets.
            y+=.036*np.sin(TAU*round(root*90)/90*t)*(.6+.4*np.cos(TAU*4*t/90))
            y+=.017*np.sin(TAU*round(root*1.5*90)/90*t)*(.5+.5*np.cos(TAU*3*t/90))
            for i in range(180):
                at=rng.uniform(0,90);hz=rng.uniform(1800,3900)
                for k in range(3):note(at+k*.049,hz,.013,.064,.009,2)
            for i in range(55):note(rng.uniform(0,90),rng.uniform(485,970),.06,.38,.025,1)
        for i in range(80 if wave else 32):
            beat=90/(80 if wave else 32)
            degree=mode[(i*3+i//5+idx)%5]
            note(i*beat,root*2**(degree/12)*(1 if wave else 2),.36 if wave else 1.12,2.7,.045 if wave else .075,1 if wave else 0)
            if i%4==0:note(i*beat,root*2**(mode[(i//4+idx)%5]/12)/2,.85,3.4,.052,2)
        encode(f'{route}-'+('wave' if wave else 'idle'),y,'26k')
(OUT/'score.json').write_text(json.dumps({'sampleRate':RATE,'channels':1,'routes':ROUTES,'stems':['idle','wave'],'loopSamples':[0,RATE*90],'variants':2,'events':list(CUES)},indent=2))
