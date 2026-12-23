"""Passive telemetry for an already-queued Blender job. No renders started here."""
import time,sys,os,json
sys.dont_write_bytecode=True
from bench_run import gpu,dedicated,shared,dest
pid=int(sys.argv[1])
out=dest/(sys.argv[2]+'.jsonl')
n=0
deadline=time.monotonic()+600
with out.open('w') as file:
    while time.monotonic()<deadline:
        vals=[time.time(),*gpu(),dedicated.read(pid),shared.read(pid)]
        print(json.dumps(vals),file=file,flush=True)
        n=0 if vals[4]>0 else n+1
        if n>10: break
        time.sleep(.2)
