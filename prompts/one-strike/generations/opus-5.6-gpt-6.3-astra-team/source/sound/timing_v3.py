"""Resolve editorial source frames once per run. One-based frame 1 is sample zero."""
import sys,json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'core'))
import cam
R,FPS=48000,24
F=R//FPS
shots=cam.shots()
trims=json.loads((ROOT/'post/edit.json').read_text(encoding='utf-8-sig'))['trim']
cursor=0
start=[0.]
for sid,s in sorted(shots.items()):
    lo,hi=s['used']
    assert [lo,hi]==trims.get(sid,[1,s['frames']]),(sid,'CAM and post disagree')
    assert 1<=lo<=hi<=s['frames']
    # start is the hypothetical untrimmed frame 1, not the first used frame.
    assert s['start']+lo-2==cursor,(sid,'discontinuous edit')
    start.append(cursor/FPS)
    cursor+=hi-lo+1
    c=cam.data(sid)
    assert c['fps']==FPS and c['frames']==s['frames'],(sid,'camera timing')
end=cursor/FPS
start.append(end)
N=(cursor+FPS)*F
# The camera sheet rounds the fall to a whole frame. LEGS' quarter-frame
# fall bake and mask visibility keys take precedence over rounded values.
e=shots['S10']['events']
for k,f in [('mask_crack',45),('mask_slip',48),('mask_bounce',65.4),('mask_settle',68.5)]:
    e.setdefault(k,f)
if e['mask_splash']==58:e['mask_splash']=57.6
# Confirmed in graded frames, SPARKS' frozen clock and the LEGS fall bake.
shots['S03']['events'].update(reflash=13,reflash2=17,front_echo=38,fang_bead=58)
shots['S07']['events']['ember']=79
shots['S08']['events'].update(white_point=10,contact=12)
shots['S10']['events'].update(temple_flash=9,mask_slip=49,mask_falls=54,rest=72)
def frame(sid,name):
    s=shots[sid]
    local=s['events'][name]
    return s['start']+local-1
def ev(i,name):
    return (frame(f'S{i:02}',name)-1)/FPS
def n(t):return int(round(t*R))


# Map SPARKS' real seconds after contact onto CAM's nonlinear playback.
from bisect import bisect_left
frames=shots['S08']['frames']
t0=cam.time('S08',shots['S08']['events']['white_point'])[0]
clock=[cam.time('S08',f)[0]-t0 for f in range(1,frames+1)]
spark_cues={}
for j,offset in enumerate([0,.0026,.0061,.0105,.0165,.0245,.034,.044]):
    t=.0032+offset
    k=bisect_left(clock,t)
    if k==0 or k>=frames:continue
    f=k+(t-clock[k-1])/(clock[k]-clock[k-1])
    if shots['S08']['used'][0]<=f<=shots['S08']['used'][1]:
        name=f'spark_{j+1}'
        shots['S08']['events'][name]=round(f,4)
        spark_cues[name]=ev(8,name)
