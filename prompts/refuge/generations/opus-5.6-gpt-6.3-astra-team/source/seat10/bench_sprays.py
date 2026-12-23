"""Second timing experiment with the released shot camera and 10 leaves per twig."""
import math
import bpy
from mathutils import Euler,Vector

def use_camera(s,rc,here,sprays):
    rc.append_collection(str(here.parent/'seat01/out/camera.blend'),'CAMERA')
    s.camera=bpy.data.objects['CAM_main']
    cloud=bpy.data.objects['S10_leaves']
    leaf=bpy.data.objects['S10_leaf']
    if sprays:
        src=leaf.data
        me=bpy.data.meshes.new('S10_leafx10')
        verts=[]
        faces=[]
        for j in range(10):
            i0=len(verts)
            dx=Vector((.016*(j-4.5),.012*(-1)**j,.015*math.sin(j*.85)))
            rot=Euler((.55*math.sin(j*1.5),-.48*math.sin(j*1.12),(-1)**j*(.9+j*.076)))
            verts.extend([rot.to_matrix()@v.co+dx for v in src.vertices])
            faces.extend([tuple(i0+i for i in f.vertices) for f in src.polygons])
        me.from_pydata(verts,[],faces)
        me.update()
        me.materials.append(src.materials[0])
        leaf.data=me
        ng=cloud.modifiers['Foliage'].node_group
        inst=next(n for n in ng.nodes if n.bl_idname=='GeometryNodeInstanceOnPoints')
        index=ng.nodes.new('GeometryNodeInputIndex')
        mod=ng.nodes.new('ShaderNodeMath')
        mod.operation='MODULO'
        mod.inputs[1].default_value=10
        lt=ng.nodes.new('ShaderNodeMath')
        lt.operation='LESS_THAN'
        lt.inputs[1].default_value=.5
        ng.links.new(index.outputs[0],mod.inputs[0])
        ng.links.new(mod.outputs[0],lt.inputs[0])
        ng.links.new(lt.outputs[0],inst.inputs['Selection'])
        s['stress_tris']+=len(me.loop_triangles)-len(src.loop_triangles)
    s.frame_set(380)
    dg=bpy.context.evaluated_depsgraph_get()
    count=sum(1 for i in dg.object_instances if i.is_instance and i.parent and i.parent.original==cloud)
    assert count*(10 if sprays else 1)==150000,count
    s['stress_instances']=count
    print('S10 leaf test',s.camera.name,'DOF',s.camera.data.dof.use_dof,'instances',count,'leaf tris',count*len(leaf.data.loop_triangles),flush=True)
