"""tables of rigid motion for sph.py --traj.  lunge: the front foot drives forward through the water."""
import numpy as np,math
t=np.arange(0,.081,.0005);R=[];T=[]
V=3.2;stop=.050
for x in t:
    u=min(x,stop);s=V*(u-.5*u*u/stop);S=.5*V*stop           # decelerating slide, total S
    z=max(-.03+.0014,.012-2.6*x+0*x);k=min(1,max(0,(z+.0286)/.04));p=math.radians(7)*k
    c,q=math.cos(-p),math.sin(-p);A=np.array([[1,0,0],[0,c,-q],[0,q,c]]);piv=np.array([0,.12,0]);R.append(A);T.append(piv-A@piv+np.array([0,S-s,z]))
np.savez('work/SPLASH/lunge.npz',t=t,R=np.array(R),T=np.array(T));print('slide',S)
