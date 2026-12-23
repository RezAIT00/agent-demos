"""Inside one GPU turn, run the sole Blender process and a CPU-only review encoder.
The excerpt never gets a second ticket or holds the GPU for a second rendering job.
"""
import os,subprocess,sys,time
from pathlib import Path
here=Path(__file__).resolve().parent
assert 'blender' in Path(sys.argv[1]).name.lower() and '--jobs' in sys.argv
job=subprocess.Popen(sys.argv[1:])
cpu=None
try:
    with (here/'out'/'ab_preview.log').open('wb') as log:
        env=dict(os.environ,OPENCV_OPENCL_RUNTIME='disabled',OPENBLAS_NUM_THREADS='1',OMP_NUM_THREADS='1')
        try:
            cpu=subprocess.Popen([sys.executable,'-B','-u',str(here/'clip.py'),'--lock','wide','--macro-lock','macroA2',
                '--bird-lock','birds','--start','1','--end','509','--name','refuge_ab','--follow-birds','--in-turn'],
                env=env,creationflags=getattr(subprocess,'IDLE_PRIORITY_CLASS',0),stdout=log,stderr=subprocess.STDOUT)
        except Exception as exc:
            print('Review copy skipped',exc,flush=True)
finally:
    result=job.wait()
    if cpu:
        if cpu.wait():print('Review failed, see ab_preview.log',flush=True)
        else:print('Review copy ready',flush=True)
raise SystemExit(result)
