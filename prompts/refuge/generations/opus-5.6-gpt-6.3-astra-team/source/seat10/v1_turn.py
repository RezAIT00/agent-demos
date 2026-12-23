"""V1 production turn. Sequential jobs, hard stop before ten minutes, rerun to resume."""
import sys,os,subprocess,time,json
sys.dont_write_bytecode=True
from launch import HERE,ROOT,flags,valid
start=time.monotonic()
d=HERE/'out/v1'
seed=HERE/'tests/seed'
def run(args,sec):
    left=min(sec,550-(time.monotonic()-start))
    if left<4:return
    cmd=[*flags,str(d/'master.blend'),'-P',str(HERE/'render.py'),'--',*args,'--seconds',str(left),'--python',sys.executable]
    print(time.strftime('%H:%M:%S'),cmd,flush=True)
    return subprocess.call(cmd,cwd=ROOT)
if 'aux' not in sys.argv:
    run(['--pass','wire','--frames','85,300,345,520','--samples','8','--data-dir',str(seed)],24)
    code=run(['--pass','both','--preview','--no-preview-mb','--samples','12','--wire-samples','4','--resolution','960x540','--step','2'],540)
    if code:raise SystemExit(code)
if 'aux' in sys.argv or time.monotonic()-start<405:
    run(['--pass','beauty','--compare-seeds','--data-dir',str(seed)],160)
print('Elapsed',time.monotonic()-start,flush=True)
