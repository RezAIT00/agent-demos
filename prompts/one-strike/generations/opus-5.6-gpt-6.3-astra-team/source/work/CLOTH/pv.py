"""blender: pv.py -- out.png dist zc dx F_POSE:key ...   three views per fighter (camera side, back, front)"""
import sys; sys.path.insert(0,'core'); from common import *; import numpy as np
a=args(); out=a[0]; W_=float(a[1]); zc=float(a[2]); angs=[float(x) for x in a[3].split(',')]; s=reset(); s.render.engine='BLENDER_WORKBENCH'; sh=s.display.shading; sh.light='STUDIO'; sh.show_cavity=True; sh.cavity_type='BOTH'; sh.color_type='OBJECT'; sh.show_shadows=True; s.render.film_transparent=False
w=bpy.data.worlds.new('w'); s.world=w; w.color=(.2,.2,.2); COL=[(.3,.3,.33,1),(.35,.42,.6,1),(.8,.5,.25,1),(.7,.8,.5,1),(.8,.8,.8,1)]; k=0
for spec in a[4:]:
    nm,key=(spec.split(':')+['0'])[:2]; d=np.load(f'work/CLOTH/data/sim_{nm}.npz'); X=d['X'][int(key)].astype(np.float64).copy(); xc=X[d['pid']==0][:,:2].mean(0); X[:,:2]-=xc
    for ang in angs:
        A=np.radians(ang); R=np.array([[np.cos(A),-np.sin(A),0],[np.sin(A),np.cos(A),0],[0,0,1]]); Y=X@R.T; Y[:,0]+=k*W_; k+=1
        for i,n in enumerate(d['names']):
            q=d['Q'][d['QP']==i]; u,inv=np.unique(q,return_inverse=True); me=bpy.data.meshes.new(str(n)); me.from_pydata(Y[u].tolist(),[],inv.reshape(-1,4).tolist()); me.shade_smooth(); o=bpy.data.objects.new(str(n),me); o.color=COL[i]; s.collection.objects.link(o)
c=camera(((k-1)*W_/2,-20,zc),((k-1)*W_/2,0,zc),50); c.data.type='ORTHO'; c.data.ortho_scale=k*W_; s.render.resolution_x=2000; s.render.resolution_y=int(2000/(k*W_)*min(1.7,W_*1.2)); render(out)
