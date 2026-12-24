"""blender: export collider triangles. args: POSE(STANCE|CLASH|AFTER|REST) -> work/HAIR/col_<POSE>.npz"""
import sys; sys.path.insert(0,'core')
from common import *
import numpy as np
pose=args()[0]; reset()
sam=P('publish',f'SAM_B_{pose}.blend'); F=np.eye(4)
from_sam=pose!='REST' and os.path.exists(sam)
if from_sam:
    append_collection(sam,f'SAM_B_{pose}')
else:
    append_collection('publish/BODY.blend','BODY')
bpy.context.view_layer.update()
dg=bpy.context.evaluated_depsgraph_get()
arms=[o for o in bpy.data.objects if o.type=='ARMATURE']; print('ARM',[a.name for a in arms])
if arms:
    a=arms[0]; pb=a.pose.bones['head']; F=np.array(a.matrix_world@pb.matrix@pb.bone.matrix_local.inverted()@a.matrix_world.inverted()) if False else np.array(a.matrix_world@pb.matrix@pb.bone.matrix_local.inverted())
def tri(objs,mats=None):
    V=[];T=[];n=0;names=[];oid=[]
    for o in objs:
        e=o.evaluated_get(dg)
        try: m=e.to_mesh()
        except Exception: continue
        if m is None or not len(m.polygons): continue
        m.calc_loop_triangles(); v=np.empty(len(m.vertices)*3,'f4'); m.vertices.foreach_get('co',v); v=v.reshape(-1,3)
        M=np.array(o.matrix_world) if mats is None else mats; v=v@M[:3,:3].T+M[:3,3]
        t=np.empty(len(m.loop_triangles)*3,'i4'); m.loop_triangles.foreach_get('vertices',t)
        V.append(v);T.append(t.reshape(-1,3)+n); n+=len(v); oid.append(np.full(len(t)//3,len(names))); names.append(o.name); e.to_mesh_clear()
    if not V: return np.zeros((0,3),'f4'),np.zeros((0,3),'i4'),np.zeros(0,int),[]
    return np.concatenate(V),np.concatenate(T),np.concatenate(oid),names
skip=('LEGS','kusazuri','sash','lacing','cords','HAIR','sword','SWORD','KATANA','CLOTH','eye','WET','drop','_mane')
pk=os.path.exists(P('publish/KABUTO.blend')); objs=[o for o in bpy.context.scene.objects if o.type in('MESH','CURVE') and not (pk and '_px_KABUTO' in o.name) and not any(k in o.name for k in skip)]
V,T,O,N=tri(objs)
has_kabuto=any(n.startswith('KABUTO_B') for n in N)
if not has_kabuto and os.path.exists(P('publish/KABUTO.blend')):
    before=set(bpy.data.objects); append_collection('publish/KABUTO.blend','KABUTO_B'); bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get()
    v,t,o,n=tri([x for x in bpy.context.scene.objects if x not in before]); v=v@F[:3,:3].T+F[:3,3]
    T=np.concatenate([T,t+len(V)]); V=np.concatenate([V,v]); O=np.concatenate([O,o+len(N)]); N=N+n; has_kabuto=True
bi=[i for i,n in enumerate(N) if 'KABUTO_B_bowl' in n]; BW=V[np.unique(T[np.isin(O,bi)])]; Fi=np.linalg.inv(F); BW=(BW@Fi[:3,:3].T+Fi[:3,3])
if len(BW)>200000: BW=BW[::len(BW)//150000]
print('BOWL',len(BW),BW.min(0),BW.max(0)) if len(BW) else print('NO BOWL')
hc=(np.array([0,-.045,1.685,1.])@F.T)[:3]; near=((V>hc-[.56,.56,.86])&(V<hc+[.56,.56,.46])).all(1)
big=np.bincount(O,minlength=len(N))>150000; tb=big[O]; bv=np.zeros(len(V),bool); bv[T[tb].ravel()]=True; PP=V[bv&near]   # dense meshes: points only
if len(PP): _,ui=np.unique((PP/.0025).astype('i4'),axis=0,return_index=True); PP=PP[ui]
kf=np.array([n.startswith(('KABUTO','MASK')) for n in N])[O][~tb]; T=T[~tb]; kf=kf[near[T].any(1)]; T=T[near[T].any(1)]; u,inv=np.unique(T,return_inverse=True); V=V[u]; T=inv.reshape(-1,3).astype('i4')
print('COL',pose,from_sam,len(V),len(T),len(PP),[n for n in N if 'KABUTO' in n][:30])
np.savez(P('work/HAIR',f'col_{pose}.npz'),V=V.astype('f4'),T=T,PP=PP.astype('f4'),F=F,kabuto=has_kabuto,BW=BW.astype('f4'),kf=kf)
