import subprocess as sp,sys
R=lambda c,l:sp.run([sys.executable,*c.split()],stdout=open(l,'w'),stderr=sp.STDOUT).returncode
X='--sim tmp/splash/sheet_c.npz --seed 21 --v0 6.6 --lean .85,-.35'
R('work/SPLASH/mesh.py tmp/splash/m1 tmp/splash/m1m --vox .0017 --frames 15-23 --fade 16,22','tmp/splash/m1m_b.log')
R('work/SPLASH/sheet.py sim '+X,'tmp/splash/c1s.log') or R('work/SPLASH/sheet.py mesh tmp/splash/c1 --vox .0016 --frames 20,28,36 '+X,'tmp/splash/c1.log') or R('work/SPLASH/rayw.py stills/SPLASH/ray_c.png tmp/splash/c1/m020.ply tmp/splash/c1/m028.ply tmp/splash/c1/m036.ply tmp/splash/m1m/m002.ply','tmp/splash/c1r.log')
