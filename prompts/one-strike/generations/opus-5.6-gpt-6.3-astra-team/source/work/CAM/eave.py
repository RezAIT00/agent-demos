import bpy, json
from mathutils import Vector
bpy.ops.wm.open_mainfile(filepath='publish/COURT.blend')
s=bpy.context.scene; dg=bpy.context.evaluated_depsgraph_get()
for cy,cz in ((-8.41,.22),(-8.41,.47),(-9.4,.22)):
    c=Vector((0,cy,cz))
    for ax in (1.70,):          # B's head x at y=0
        last=None
        for k in range(60,330,5):
            e=k/1000; d=Vector((ax,-cy,-cy*e)).normalized(); ok,p,n,i,o,m=s.ray_cast(dg,c+d*.3,d)
            nm=(o.name.split('.')[0],o.material_slots[o.data.polygons[i].material_index].name if ok and o.material_slots and i<len(o.data.polygons) else '') if ok else None
            if nm!=last: print('RAY cam',cy,cz,'tan',e,'z at fighters %.2f'%(cz-cy*e),nm,tuple(round(v,2) for v in p) if ok else ''); last=nm
bpy.ops.wm.open_mainfile(filepath='publish/SAM_B_STANCE.blend')
dg=bpy.context.evaluated_depsgraph_get(); z={}
for i in dg.object_instances:
    o=i.object
    if o.type not in('MESH','CURVES','CURVE'): continue
    q=[i.matrix_world@Vector(c) for c in o.bound_box]; m=max(b.z for b in q)
    if m>1.5: k=o.name.split('.')[0]; z[k]=max(z.get(k,0),m)
print('TOP',sorted(((round(v,2),k) for k,v in z.items()),reverse=True)[:14])
