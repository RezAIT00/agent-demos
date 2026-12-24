# anything WET draws for the fallen mask that is not on the mask: distance of every wet vertex to the shell
import sys; sys.path.insert(0,'core')
from common import *
import bpy, numpy as np, shot
from mathutils.kdtree import KDTree
_b=shot.load_py
o={'lite':1}
if 'on' in sys.argv: o['mdrip']=1
if 'none' in sys.argv: o['noriv']=1
S=shot.Shot  # build through the module, lens cleaning skipped (rain does not matter here)
def lp(p,n):
    m=_b(p,n)
    if n=='shot_S10': m.clean_lens=lambda S:None
    return m
shot.load_py=lp; S=shot.build('S10',o); getattr(S,'finish',None) and S.finish(); s=S.scene
def pts(ob,dg):
    e=ob.evaluated_get(dg); me=e.to_mesh(); a=np.empty(len(me.vertices)*3,'f'); me.vertices.foreach_get('co',a); M=np.array(e.matrix_world); e.to_mesh_clear(); a=a.reshape(-1,3); return a@M[:3,:3].T+M[:3,3]
W=[x for x in s.objects if x.name.startswith('WET')]; H=[x for x in s.objects if x.name.startswith('MASK_B_half')]
print('FLOAT objects',[x.name for x in W],[x.name for x in H])
for f in (50,58,62,66,72,80,96):
    s.frame_set(f); dg=bpy.context.evaluated_depsgraph_get(); h=np.concatenate([pts(x,dg)[::3] for x in H]); k=KDTree(len(h)); [k.insert(p,i) for i,p in enumerate(h)]; k.balance()
    for x in W:
        a=pts(x,dg)
        if len(a)==0: print('FLOAT',f,x.name,'empty'); continue
        a=a[::max(1,len(a)//6000)]; d=np.array([k.find(p)[2] for p in a]); print('FLOAT',f,x.name,'verts',len(a),'max mm',round(d.max()*1000,1),'over 6 mm',int((d>.006).sum()))
