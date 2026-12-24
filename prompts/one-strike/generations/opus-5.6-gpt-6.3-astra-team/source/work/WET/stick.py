"""do beads stay on a moving fighter? distance bead vertex -> nearest surface at several frames"""
import sys; sys.path.insert(0,'core')
from common import *
import wet, numpy as np
from mathutils.bvhtree import BVHTree
s=reset(); s.frame_end=48; c=append_collection('publish/SAM_A_CLASH.blend','SAM_A_CLASH'); rig=next(o for o in c.all_objects if o.type=='ARMATURE')
for f,k in ((0,0),(24,1),(49,-1)):
    for b,ax in (('chest',(1,0,0)),('spine',(0,0,1)),('upperarm.R',(1,0,0)),('head',(0,0,1))):
        p=rig.pose.bones[b]; p.rotation_mode='QUATERNION'; q=p.rotation_quaternion.copy() if f==0 else p.rotation_quaternion
        if f==0: p['q0']=list(q)
        p.rotation_quaternion=Quaternion(p['q0'])@Quaternion(ax,math.radians(6*k)); p.keyframe_insert('rotation_quaternion',frame=f)
cam=camera((-.1,-1.6,1.3),(-.7,0,1.15),50); w=wet.apply(c,camera=cam,slow=8,frames=48,tag='stick',film=0); w_=[o for o in w.objects if 'beads' in o.name]; print('OBJS',[(o.name,o.parent.name,o.parent_bone,len(o.data.vertices)) for o in w_])
rng=np.random.default_rng(1)
for f in (1,12,24,36,48):
    s.frame_set(f); dg=bpy.context.evaluated_depsgraph_get(); V=[];F=[];n=0
    for o in c.all_objects:
        if o.type!='MESH' or o.hide_render: continue
        e=o.evaluated_get(dg); me=e.data; me.calc_loop_triangles(); co=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',co); t=np.empty(len(me.loop_triangles)*3,np.int32); me.loop_triangles.foreach_get('vertices',t); M=np.array(e.matrix_world); V.append(co.reshape(-1,3)@M[:3,:3].T+M[:3,3]); F.append(t.reshape(-1,3)+n); n+=len(me.vertices)
    V=np.concatenate(V).astype(np.float32); F=np.concatenate(F); cen=V[F].mean(1); d=[]
    for o in w_:
        co=np.empty(len(o.data.vertices)*3,np.float32); o.data.vertices.foreach_get('co',co); M=np.array(o.evaluated_get(dg).matrix_world); p=co.reshape(-1,3)@M[:3,:3].T+M[:3,3]; p=p[rng.integers(0,len(p),max(20,int(1200*len(p)/sum(len(x.data.vertices) for x in w_))))]
        lo,hi=p.min(0)-.02,p.max(0)+.02; m=((cen>lo)&(cen<hi)).all(1); T=V[F[m]].reshape(-1,3); b=BVHTree.FromPolygons(T.tolist(),np.arange(len(T)).reshape(-1,3).tolist(),all_triangles=True)
        d+=[(b.find_nearest(Vector(x))[3] or 0) for x in p]
    d=np.array(d)*1000; print(f'STICK frame {f}: median {np.median(d):.2f} mm, 95% {np.percentile(d,95):.2f}, 99% {np.percentile(d,99):.2f}, max {d.max():.1f}',flush=True)
