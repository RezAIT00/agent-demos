"""Verify the finished masters, collect frames, then play at 1x with Web Audio."""
from pathlib import Path
import concurrent.futures as cf,datetime,subprocess as sp,sys
q=Path('qa')
def log(*a):
 print(datetime.datetime.now().isoformat(timespec='seconds'),*a,flush=True)
def run(label,*args):
 log('start',label)
 with (q/(label+'.log')).open('w') as f:
  sp.run(list(args),stdout=f,stderr=sp.STDOUT,check=True)
 log('completed',label)
def py(label,*args):run(label,sys.executable,*args)
def containers():
 py('meters','meter.py','qa/wide.wav','qa/vertical.wav','world-slices-xxl.mp4','world-slices-xxl-vertical.mp4')
 py('containers','check.py')
 py('signal','qc_audio.py','wide','vertical')
def gallery():
 py('hero-frames','extract.py','wide','vertical','contact')
 py('audition','qa_reels.py','wide','vertical')
 py('close-review','step.py','wide','vertical')
def frames():
 py('frame-scan','qa_frames.py','wide','vertical')
 py('transfers','review/transfer_report.py')
with cf.ThreadPoolExecutor(max_workers=4) as pool:
 hardware=pool.submit(py,'hardware-decode','realtime_decode.py','vertical','wide')
 jobs=[pool.submit(fn) for fn in (containers,gallery,frames)]
 for job in jobs:job.result()
 run('final-playback','node','playback.mjs','vertical','wide')
 hardware.result()
py('checks','finished.py')
