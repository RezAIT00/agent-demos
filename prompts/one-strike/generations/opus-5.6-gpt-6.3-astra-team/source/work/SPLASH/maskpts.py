import sys;sys.path.insert(0,'core');sys.path.insert(0,'shots');from common import *
import numpy as np
reset();import importlib.util,json
sp=importlib.util.spec_from_file_location('S10',P('shots','S10.py'));m=importlib.util.module_from_spec(sp);sp.loader.exec_module(m)
import cam as C
L=Vector(C.point('S10','mask_land'));lc=Vector(C.loc('S10',90));L=lc+(L-lc)*.76;L.z=m.CZ;m.LAND=L
cl=Vector(C.loc('S10',48));yaw=Quaternion((0,0,1),math.atan2(cl.x-L.x,-(cl.y-L.y)))
c=append_collection('publish/MASK.blend','MASK_B_HALF');bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get();rng=np.random.default_rng(1);A=[]
for o in c.all_objects:
    if o.type!='MESH':continue
    e=o.evaluated_get(dg);me=e.to_mesh();me.calc_loop_triangles();v=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',v);M=np.array(o.matrix_world);v=v.reshape(-1,3)@M[:3,:3].T+M[:3,3]
    t=np.empty(len(me.loop_triangles)*3,np.int32);me.loop_triangles.foreach_get('vertices',t);t=v[t.reshape(-1,3)];a=np.linalg.norm(np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]),axis=1)/2;n=min(400000,int(a.sum()/.0008**2));i=rng.choice(len(t),n,p=a/a.sum());u=rng.random((n,2));u=np.where(u.sum(1,keepdims=True)>1,1-u,u);A.append(t[i,0]+(t[i,1]-t[i,0])*u[:,:1]+(t[i,2]-t[i,0])*u[:,1:]);print('PART',o.name,n,v.min(0),v.max(0))
p=np.concatenate(A);f0=m.HIT-.35;ts=np.arange(0,.60,.001);R=[];T=[]
for t in ts:
    q0,q=m.mask_motion(f0+t*24);q=yaw@q;R.append(np.array(q.to_matrix()));T.append(np.array(q0-Vector((L.x,L.y,0))))
np.savez('work/SPLASH/maskpts.npz',p=p.astype(np.float32));np.savez('work/SPLASH/mask_traj.npz',t=ts,R=np.array(R),T=np.array(T))
z=[(p[::50]@R[i].T+T[i])[:,2].min() for i in (0,5,10,15,20,40,100,290,599)];print('LAND',tuple(L),'f0',f0,'zmin',z)
