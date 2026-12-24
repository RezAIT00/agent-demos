import sys; sys.path[:0]=['core','work/SLEEVES']
from common import *; import numpy as np
from mathutils.bvhtree import BVHTree
suit=args()[0]; bpy.ops.wm.open_mainfile(filepath=P(f'work/SLEEVES/build_{suit}.blend')); s=bpy.context.scene
with bpy.data.libraries.load(P('publish/BODY.blend')) as (x,b): b.objects=['BODY_mesh','RIG']
for o in b.objects: s.collection.objects.link(o)
rig=bpy.data.objects['RIG']; bd=bpy.data.objects['BODY_mesh']; C=bpy.data.collections['SLEEVES_'+suit]; pb=rig.pose.bones
print('body armature mods',[(m.name,m.use_deform_preserve_volume) for m in bd.modifiers if m.type=='ARMATURE'])
for o in C.objects:
    if o.modifiers.get('Armature'): o.modifiers['Armature'].object=rig
def rot(n,axis,deg):
    p=pb[n]; bpy.context.view_layer.update(); M=p.matrix.copy(); h=M.to_translation(); p.matrix=Matrix.Translation(h)@Matrix.Rotation(math.radians(deg),4,axis)@Matrix.Translation(-h)@M; bpy.context.view_layer.update()
def ev(o,modnode=False):
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m=e.to_mesh(); v=np.empty(len(m.vertices)*3,'f'); m.vertices.foreach_get('co',v); v=v.reshape(-1,3); W=np.array(o.matrix_world); r=v@W[:3,:3].T+W[:3,3]; e.to_mesh_clear(); return r
R={}
for el in (0,80,120):
    for p in pb: p.matrix_basis=Matrix()
    if el:
        f=pb['forearm.L']; d=(f.tail-f.head).normalized(); rot('forearm.L',d.cross(Vector((0,-1,.35))).normalized(),el)
    dg=bpy.context.evaluated_depsgraph_get(); bv=BVHTree.FromObject(bd,dg)
    def depth(V):
        o=[]
        for v in V[::max(1,len(V)//2500)]:
            q=bv.find_nearest(v); o.append((Vector(v)-q[0]).dot(q[1]))
        return np.array(o)*100
    for nm in ('cloth','splints','elbow','upperplates','sode'):
        o=C.objects[f'SLEEVES_{suit}_{nm}.L']
        V=ev(o)
        if 'bone' in o: p=pb[o['bone']]; M=np.array(p.matrix@p.bone.matrix_local.inverted()); V=V@M[:3,:3].T+M[:3,3]
        D=depth(V); print(f'elbow {el:3d} {nm:12s} gap to body cm: min {D.min():.2f} p1 {np.percentile(D,1):.2f} median {np.median(D):.2f}  inside {100*(D<0).mean():.1f}%'); R[f'{el}_{nm}']=V
    R[f'{el}_body']=ev(bd)
np.savez(P(f'work/SLEEVES/bend_{suit}.npz'),**R)
