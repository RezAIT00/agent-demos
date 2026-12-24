import subprocess as sp,sys
R=lambda c:sp.run([sys.executable,*c.split()]).returncode
A='--nd 1300 --sim tmp/splash/s10a.npz --seed 3 --v0 3.4 --lean=-.62,-.24 --t0 .4 --ax .075 --by .035';B='--sim tmp/splash/s10b.npz --seed 5 --v0 1.6 --throw .2 --lean=-.48,-.25 --t0 .6 --ax .06 --by .05 --nd 520 --rd .8'
w=sys.argv[1];X={'a':A,'b':B}[w];D=f'tmp/splash/S10n/{w}';L={'a':14,'b':10}[w]
not R(f'work/SPLASH/sheet10.py sim {X}') and (R(f'work/SPLASH/sheet10.py mesh {D} --vox .0015 --frames 0-{L} {X}') or R(f'work/SPLASH/rayw.py stills/SPLASH/ray_s10{w}.png '+' '.join(f'{D}/m{i:03d}.ply' for i in ((0,1,2,5)))))
