"""Render three layers separately: thumb piano and muted strings, a shuttle at
the table, and short dry tactile cues. All times and pitches are authored here.
"""
from pathlib import Path
import subprocess
import numpy as np
OUT=Path(__file__).resolve().parents[2]/"public/studio/sound"
OUT.mkdir(exist_ok=True,parents=True)
RATE=24000
TAU=2*np.pi
def timeline(s):return np.arange(round(s*RATE))/RATE
def pluck(t,hz,decay):
    attack=1-np.exp(-t/.007)
    return attack*(np.sin(TAU*hz*t)*np.exp(-t/decay)+.33*np.sin(TAU*hz*2.013*t)*np.exp(-t/(decay*.5))+.16*np.sin(TAU*hz*3.94*t)*np.exp(-t/(decay*.25)))
def rustle(t,rng):
    noise=rng.standard_normal(len(t));smooth=np.convolve(noise,np.ones(12)/12,"same")
    return .6*smooth+.24*np.diff(noise,prepend=noise[0])
def mix(track,at,voice):
    start=round(RATE*at); indices=(start+np.arange(len(voice)))%len(track)
    track[indices]+=voice
def encode(name,signal):
    # Bound program levels while preserving the contrast between strikes and bed.
    pcm=np.clip(signal,-.92,.92).astype("<f4")
    subprocess.run(["ffmpeg","-v","error","-y","-f","f32le","-ar",str(RATE),"-ac","1","-i","-","-c:a","libopus","-b:a","23k","-vbr","on","-fflags","+bitexact","-flags:a","+bitexact",str(OUT/(name+".ogg"))],input=pcm.tobytes(),check=True)
motifs=[[0,4,7,9,7,4,2,0],[0,3,7,5,10,7,3,2],[0,7,2,9,4,2,7,0],[0,5,9,7,2,7,9,5],[0,4,9,11,7,4,2,7],[0,3,5,10,7,5,3,0]]
for b,(root,motif) in enumerate(zip([196,174.61,220,164.81,185,207.65],motifs)):
    rng=np.random.default_rng(998+b)
    music=np.zeros(40*RATE);t=timeline(2.2)
    for phrase in range(4):
        for beat,degree in enumerate(motif):
            hz=root*2**((degree+(12 if beat in (3,6) else 0))/12)
            mix(music,phrase*10+beat*1.25+.06*(beat%2),pluck(t,hz,.58)*(.16+.035*(beat%3)))
            if beat%4==0:mix(music,phrase*10+beat*1.25,pluck(t,root*(.5 if phrase%2==0 else .667),.9)*.13)
    encode(f"book-{b+1}",music)
    t=timeline(50);room=rustle(t,rng)*(.003+.002*np.cos(TAU*4*t/50))
    for beat in np.arange(1,49,1.66+b*.075):
        r=timeline(.55)
        foley=rustle(r,rng)*np.sin(np.pi*r/.55)**2*(.04+.012*np.sin(32*r))
        mix(room,beat,foley)
        mix(room,beat+.37,pluck(r,118+7*b,.028)*.06+rustle(r,rng)*np.exp(-r/.014)*.12)
    encode(f"room-{b+1}",room)
# The variants of frequently repeated gestures have their own transients.
EVENTS={"correct":1,"select":2,"place":4,"pencil":2,"cross":3,"knot":2,"erase":1,"undo":1,"check":1,"hint":1,"won":1,"lost":1,"sprint":1,"pen":1,"page":1,"low":1}
for event,variants in EVENTS.items():
    for v in range(variants):
        rng=np.random.default_rng(sum(map(ord,event))+v)
        pitches={"correct":[260,230],"select":[360],"place":[234,351],"pencil":[],"cross":[393,494,590],"knot":[183,161],"erase":[],"undo":[345,258],"check":[295,395],"hint":[330,416,494],"won":[392,494,588,784],"lost":[349,294,196],"sprint":[494],"pen":[300],"page":[262,392],"low":[220,196]}[event]
        tail=1.28 if event in ("won","lost") else .68 if len(pitches)>1 else .27
        t=timeline(tail);fx=np.zeros(len(t));dry=rustle(t,rng)
        if event in ("pencil","erase"):
            fx=dry*np.sin(np.pi*t/tail)**1.4*(.15+.09*np.cos(53*t+v))
        else:
            fx+=dry*np.exp(-t/(.025 if event=="place" else .013))*.24
            if event=="place":fx+=dry*np.exp(-t/.105)*(.09+.07*np.cos(90*t))
            for j,hz in enumerate(pitches):
                at=j*(.17 if event in ("lost","won") else .075)
                idx=round(at*RATE)
                fx[idx:]+=pluck(t[:len(t)-idx],hz*(1+.024*v),.065 if event in ("select","sprint") else .135)*.24
        encode(event+"-"+str(v+1),fx)
