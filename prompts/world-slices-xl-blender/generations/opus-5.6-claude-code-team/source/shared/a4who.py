"""Which instances stand close to a camera key. blender -b X.blend --python shared/a4who.py -- cc frame name radius"""
import bpy,sys,json
from mathutils import Vector
cc,f,name,rad=sys.argv[sys.argv.index('--')+1:];f=float(f);rad=float(rad)
sc=bpy.context.scene;sc.frame_set(int(f),subframe=f-int(f));K=json.load(open('countries/%s/handoff.json'%cc))['camera']
a=max((k for k in K if k[0]<=f),key=lambda k:k[0]) if not isinstance(K[0],dict) else max((k for k in K if k.get('f',k.get('frame'))<=f),key=lambda k:k.get('f',k.get('frame')));print('KEY',a)
p=Vector((a[1:4] if not isinstance(a,dict) else (a.get('pos') or a.get('loc'))))
W=bpy.data.collections['WEDGE_'+cc]
for i in bpy.context.evaluated_depsgraph_get().object_instances:
    o=i.object
    if name in o.name:
        d=(i.matrix_world.translation-p).length
        if d<rad: print('WHO',o.name,i.parent.name if i.parent else '-',[round(v,2) for v in i.matrix_world.translation],round(d,2))
