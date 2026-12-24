import sys,numpy as np; sys.path.insert(0,'work/HANDS'); from rig import *
G=np.load('work/HANDS/glove.npz'); v=G['R_v']; W=Rig().weights(Mesh(3)); own=W.argmax(1); N=['palm','fore','m4','m5','th1','th2','th3','in1','in2','in3','mi1','mi2','mi3','ri1','ri2','ri3','pi1','pi2','pi3']
def rot(p,a): c,s=np.cos(a),np.sin(a); return np.stack([c*p[:,0]-s*p[:,1],s*p[:,0]+c*p[:,1],p[:,2]],1)
for deg in (-15,-10,-5,0,5,8,10,15):
    d=sdf_grip(rot(v,np.radians(deg)))*1e3; b=[(N[k],round(-d[own==k].min(),1)) for k in range(19) if (own==k).any() and d[own==k].min()<-.5]
    # surface-following version: turn, then push each vertex back out onto the grip
    print(f'{deg:4d} deg  deepest {-d.min():.1f} mm  verts deeper than 0.5 mm {(d<-.5).sum():5d}  in:',b)
    fin=[d[own==k].min() for k in (9,12,15,18,6)]; print('          tip gaps in,mi,ri,pi,th',np.round(fin,1))
