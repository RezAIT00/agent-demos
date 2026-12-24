import subprocess as sp,sys
fr,vox,out,png=sys.argv[1:5];extra=sys.argv[5:]
R=lambda *c:sp.run([sys.executable,*c]).returncode
r=R('work/SPLASH/sheet.py','sim',*extra) or R('work/SPLASH/sheet.py','mist',*extra) or R('work/SPLASH/sheet.py','mesh',out,'--vox',vox,'--frames',fr,*extra)
if not r: R('work/SPLASH/rayw.py',png,*[f'{out}/m{int(f):03d}.ply' for f in fr.split(',')])
