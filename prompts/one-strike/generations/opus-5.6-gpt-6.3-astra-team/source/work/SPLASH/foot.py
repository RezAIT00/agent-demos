import sys;sys.path.insert(0,'core');from common import *
import numpy as np
reset();s=bpy.context.scene;import samurai
c=samurai.load('A','CLASH');s.frame_set(1);dg=bpy.context.evaluated_depsgraph_get();P0=[];rng=np.random.default_rng(1)
for o in c.all_objects:
    if o.type!='MESH' or not any(k in o.name for k in('waraji.R','tabi.R','suneate.R')): continue
    e=o.evaluated_get(dg);m=e.to_mesh();m.calc_loop_triangles();v=np.empty(len(m.vertices)*3,np.float32);m.vertices.foreach_get('co',v);v=v.reshape(-1,3);M=np.array(o.matrix_world);v=v@M[:3,:3].T+M[:3,3]
    t=np.empty(len(m.loop_triangles)*3,np.int32);m.loop_triangles.foreach_get('vertices',t);t=v[t.reshape(-1,3)];t=t[t[...,2].min(1)<.13]
    a=np.linalg.norm(np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]),axis=1)/2;n=int(a.sum()/(.0006**2));i=rng.choice(len(t),n,p=a/a.sum());u=rng.random((n,2));u=np.where(u.sum(1,keepdims=True)>1,1-u,u)
    p=t[i,0]+(t[i,1]-t[i,0])*u[:,:1]+(t[i,2]-t[i,0])*u[:,1:];P0.append(p);print('PART',o.name,len(p),p.min(0),p.max(0))
p=np.concatenate(P0);np.save('tmp/splash/foot_world.npy',p.astype(np.float32));w=p[p[:,2]<.02];print('SOLE',w.min(0),w.max(0))
