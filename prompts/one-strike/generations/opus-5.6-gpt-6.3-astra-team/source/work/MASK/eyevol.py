import bpy
bpy.ops.wm.open_mainfile(filepath='publish/MASK_HERO.blend')
for o in bpy.data.objects:
    if o.type=='MESH':
        v=sum(p.center.dot(p.normal)*p.area for p in o.data.polygons)/3; c=sum((p.center*p.area for p in o.data.polygons),__import__('mathutils').Vector())/sum(p.area for p in o.data.polygons)
        print('VOL',o.name,round(sum((p.center-c).dot(p.normal)*p.area for p in o.data.polygons)/3*1e6,3),'cm3')
