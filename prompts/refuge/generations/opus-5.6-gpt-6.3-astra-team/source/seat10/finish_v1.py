"""Single queued V1 delivery turn. Serial render, temporal analysis frames, encode.
Run only under turn.mjs. Stop optional preview passes early to reserve the full encode.
"""
import sys,time,json,subprocess
from datetime import datetime
sys.dont_write_bytecode=True
from launch import HERE,ROOT,flags,valid
start=time.monotonic()
d=HERE/'out/v1'
seed=HERE/'tests/seed'
def room():
    deadline=datetime.now().replace(hour=13,minute=46,second=30,microsecond=0)
    return min(480.-(time.monotonic()-start),(deadline-datetime.now()).total_seconds())
def run(args,sec):
    left=min(sec,room())
    if left<5:return
    source=seed if '--compare-seeds' in args else d
    cmd=[*flags,str(source/'master.blend'),'-P',str(HERE/'render.py'),'--',*args,'--seconds',str(left),'--python',sys.executable]
    print(time.strftime('%H:%M:%S'),cmd,flush=True)
    return subprocess.call(cmd,cwd=ROOT)
def preview(startf):
    return run(['--pass','both','--preview','--no-preview-mb','--samples','12','--wire-samples','4','--resolution','960x540','--start',str(startf),'--step','2'],room())
def count():
    return len(resolve(model))
from make_film import resolve,Data,assemble
model=Data('v1')
if not all(f in set(resolve(model)) for f in [1,719]):
    preview(1)
elif len([f for f in resolve(model) if f%2])<360:
    preview(1)
if not all(valid(seed/k/('%04d.png'%f),(1920,1080)) for k in ['fixed','animated','quality48','quality64'] for f in ([*range(230,242),*range(600,612)] if k in ('fixed','animated') else [600,608])):
    run(['--pass','beauty','--compare-seeds','--data-dir',str(seed),'--force'],min(320.,room()))
print('Remaining time for optional even frames',round(room(),1),'s',flush=True)
if room()>431 and count()<720:preview(2)
n=count()
print('Complete source frames',n,flush=True)
if n<360:raise RuntimeError('More primary frames required')
assemble('v1','refuge_v1',max_gap=1,alternate=n<720,preset='veryfast')
print('V1 delivery turn took',round(time.monotonic()-start,2),flush=True)
