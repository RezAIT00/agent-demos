"""terrain -> trails -> terrain -> walls in one queue slot:  python tools/ws.py cpu -- "<full path of the python with numpy>" countries/us/scripts/landchain.py"""
import subprocess,sys,shutil,time,os
S='countries/us/scripts/';C='countries/us/cache/'
if os.path.exists(C+'trail.json'): os.remove(C+'trail.json')      # draft of our own last run; the CP1 trail is kept as trail_cp1.json
def run(n):
    t=time.time();r=subprocess.run([sys.executable,'-X','utf8',S+n]);print(f'== {n} {time.time()-t:.0f}s exit {r.returncode}',flush=True)
    if r.returncode: sys.exit(r.returncode)
run('terrain.py');run('trail.py');shutil.copy(C+'trail_draft.json',C+'trail.json');run('terrain.py');run('walls.py')
