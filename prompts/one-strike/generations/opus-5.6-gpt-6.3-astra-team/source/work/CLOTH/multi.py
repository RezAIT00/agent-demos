"""several sims in one queue slot: multi.py A_CLASH:3.4 B_AFTER:5 ..."""
import sys,subprocess,os
for a in sys.argv[1:]:
    k,h=a.split(':'); r=subprocess.run([sys.executable,'work/CLOTH/sim.py',k[0],k[2:],h],capture_output=True,text=True); open(f'work/CLOTH/data/sim_{k}.log','w').write(r.stdout+r.stderr)
    print(k,'exit',r.returncode,(r.stdout+r.stderr)[-160:].replace('\n',' | '),flush=True)
