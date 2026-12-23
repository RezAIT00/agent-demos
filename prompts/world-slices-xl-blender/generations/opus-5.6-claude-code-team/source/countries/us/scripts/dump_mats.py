import sys,os
sys.path.insert(0,r"{{FOLDER}}\lib")
import bpy,wscommon as ws
for f in sys.argv[sys.argv.index('--')+1:]:
    ws.fresh();bpy.ops.import_scene.gltf(filepath=f)
    A={}
    for o in bpy.data.objects:
        if o.type=='MESH':
            for p in o.data.polygons:
                m=o.data.materials[p.material_index].name if o.data.materials and o.data.materials[p.material_index] else '-'
                A[m]=A.get(m,0)+p.area*o.matrix_world.median_scale**2
    print('CAR',os.path.basename(f))
    t=sum(A.values())
    for m,v in sorted(A.items(),key=lambda x:-x[1])[:14]:
        M=bpy.data.materials.get(m);b=next((n for n in M.node_tree.nodes if n.type=='BSDF_PRINCIPLED'),None) if M else None
        print('   %-34s %.3f'%(m,v/t),('col %s met %.1f ro %.2f tr %.1f a %.2f %s'%(['%.2f'%x for x in b.inputs['Base Color'].default_value[:3]],b.inputs['Metallic'].default_value,b.inputs['Roughness'].default_value,b.inputs['Transmission Weight'].default_value,b.inputs['Alpha'].default_value,'TEX' if b.inputs['Base Color'].is_linked else '')) if b else '',flush=True)
