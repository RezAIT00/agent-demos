import subprocess as sp,sys
J=lambda *a:sp.run([sys.executable,'work/SPLASH/job.py',*a])
J('k1','--foot work/SPLASH/foot.npz --vz 3.4 --dx .0014 --d0 .055 --px .19 --py .28 --visc .38 --gamma 5 --nmax 12 --xs 900 --mumin .06','51.05','.0010','30,46,15,22,38,8')
sp.run([sys.executable,'work/SPLASH/mist.py','tmp/splash/k1','work/SPLASH/mist05.npz','5200','-.45,-.42,.045'])
J('l1','--foot work/SPLASH/foot.npz --traj work/SPLASH/lunge.npz --dx .0018 --d0 .05 --px .19 --py .30 --visc .3 --gamma 5 --nmax 12 --xs 700 --mumin .07','44.05','.0017','20,30,40')
