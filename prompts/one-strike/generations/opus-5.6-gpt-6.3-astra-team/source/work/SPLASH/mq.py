"""mq.py OUT vox frames png [extra] : mesh + raycast preview in one run slot"""
import subprocess as sp,sys
out,vox,fr,png=sys.argv[1:5];x=sys.argv[5:];R=lambda *c:sp.run([sys.executable,*c]).returncode
r=R('work/SPLASH/sheet.py','mesh',out,'--vox',vox,'--frames',fr,*x)
if not r and png!='-':R('work/SPLASH/rayw.py',png,*[f'{out}/m{int(f):03d}.ply' for f in fr.split(',')])
sys.exit(r)
