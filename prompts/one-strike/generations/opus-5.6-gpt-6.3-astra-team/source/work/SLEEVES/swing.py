"""swing check: collisions of the sode with arm, cuirass, helmet over the shot + splat data"""
import sys; sys.path[:0]=['core','work/SLEEVES']
from common import *; import numpy as np, samurai, sleeves_motion, cam
from mathutils.bvhtree import BVHTree
w,shot=args()[:2]; reset(); c=append_collection(f'publish/SAM_{w}_CLASH.blend',f'SAM_{w}_CLASH')
# swap in the newest sode if POSE has not rebuilt yet
if '--new' in sys.argv:
    with bpy.data.libraries.load(P(f'work/SLEEVES/build_{w}.blend')) as (a,b): b.objects=[f'SLEEVES_{w}_sode.L',f'SLEEVES_{w}_sode.R']
    for o in b.objects:
        old=next(x for x in c.all_objects if x.name.split('.')[0:2]==o.name.split('.')[0:2] and x is not o); old.data=o.data
fr=[1,10,20,40,72] if shot=='S08' else [1,84,146,156]
samurai.animate(c,shot,frames=fr+[0]); sleeves_motion.apply(c,shot); s=bpy.context.scene; Rz={}
def ev(o,dg):
    e=o.evaluated_get(dg); m=e.to_mesh(); v=np.empty(len(m.vertices)*3,'f'); m.vertices.foreach_get('co',v); v=v.reshape(-1,3); W=np.array(o.matrix_world); v=v@W[:3,:3].T+W[:3,3]; f=[p.vertices[:] for p in m.polygons]; e.to_mesh_clear(); return v,f
for f in fr:
    s.frame_set(f); dg=bpy.context.evaluated_depsgraph_get(); Rz[f'{f}_SH']=np.array([(samurai.rig_of(c).matrix_world@samurai.rig_of(c).pose.bones['upperarm.'+q].matrix).translation for q in 'LR'])
    for q in 'LR':
        so=next(o for o in c.all_objects if '_sode.'+q in o.name); v,fc=ev(so,dg); t=BVHTree.FromPolygons(v.tolist(),fc); Rz[f'{f}_sode.{q}']=v; hit=[]
        for o in c.all_objects:
            if o.type!='MESH' or not any(k in o.name for k in('_do','straps','lame','cloth','upperplates','splints','sodecords','tekko','chincord','robe')) or '_do_' in o.name: continue
            a,b=ev(o,dg); a_=np.array(a); near=(np.abs(a_-v.mean(0))<.3).all(1)
            if not near.any(): continue
            n=len(t.overlap(BVHTree.FromPolygons(a.tolist(),b)));
            if n: hit.append((o.name.replace(f'SLEEVES_{w}_','').replace('KABUTO_','K_'),n))
            if f in(fr[0],fr[2]): Rz[f'{f}_{o.name}']=a_[near]
        print('SW',shot,f,q,hit)
np.savez(P(f'work/SLEEVES/swing_{w}_{shot}.npz'),**Rz)
