import subprocess as sp,sys
R=lambda c,l:sp.run([sys.executable,*c.split()],stdout=open(l,'w'),stderr=sp.STDOUT).returncode
r=R('work/SPLASH/sph.py --foot work/SPLASH/maskpts.npz --traj work/SPLASH/mask_traj.npz --dx .0025 --px .33 --py .33 --foothx .09 --foothy .10 --d0 .09 --dm .08 --c 55 --visc .2 --gamma 5 --nmax 12 --xs 300 --mumin .1 --every 41.66667 --ms 958.4 --out tmp/splash/m1','tmp/splash/m1.log')
if not r: R('work/SPLASH/mesh.py tmp/splash/m1 tmp/splash/m1m --vox .0017 --frames 0-23 --fade 16,22','tmp/splash/m1m.log')
