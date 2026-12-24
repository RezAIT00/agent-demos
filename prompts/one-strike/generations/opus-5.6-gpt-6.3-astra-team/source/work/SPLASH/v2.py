import subprocess as sp,sys
R=lambda *c:sp.run([sys.executable,*c]).returncode;D='tmp/splash/v2';import os;os.makedirs(D,exist_ok=True);X=['--sim','tmp/splash/sheet_v2.npz']
(os.path.exists(X[1]) and '--resim' not in sys.argv or not R('work/SPLASH/sheet.py','sim',*X)) and (R('work/SPLASH/sheet.py','mist',D+'/mist05.npz',*X) or R('work/SPLASH/grit.py',D) or R('work/SPLASH/sheet.py','mesh',D,'--vox','.001','--frames','12,22,32,46',*X) or R('work/SPLASH/rayw.py','stills/SPLASH/ray11.png',*[f'{D}/m{i:03d}.ply' for i in (12,22,32,46)]))
