"""gpu: the picture inside the hero drop: samurai A as a silhouette before the glowing gate -> work/HAIR/inside.exr"""
import sys; sys.path[:0]=['core']
from common import *; import shot
reset(); S=shot.Shot('S03'); S.env(); a_=S.samurai('A','STANCE'); S.camera(); S.look(at=None,c=(-1.7,0,1.1),r=1.0,flashes=[])
s=S.scene; gpu(s); c=bpy.data.cameras.new('IN'); c.lens=37; c.sensor_width=36; o=bpy.data.objects.new('IN',c); s.collection.objects.link(o); o.location=(-1.35,-2.9,.75)
o.rotation_euler=(Vector((-1.62,0,1.12))-o.location).to_track_quat('-Z','Y').to_euler(); s.camera=o
k=bpy.data.materials.new('IN_black'); k.use_nodes=True; b=next(n for n in k.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value=(.004,.004,.006,1); b.inputs['Roughness'].default_value=.55
for q in S.objs(a_):
    if q.type in ('MESH','CURVES') and q.data:
        for sl in q.material_slots: sl.link='OBJECT'; sl.material=k
g=bpy.data.materials.new('IN_glow'); g.use_nodes=True; nt=g.node_tree; nt.nodes.clear(); N=nt.nodes.new; L=nt.links.new
tc=N('ShaderNodeTexCoord'); gr=N('ShaderNodeTexGradient'); gr.gradient_type='SPHERICAL'; L(tc.outputs['Object'],gr.inputs[0]); pw=N('ShaderNodeMath'); pw.operation='POWER'; pw.inputs[1].default_value=1.6; L(gr.outputs[1],pw.inputs[0])
em=N('ShaderNodeEmission'); em.inputs[0].default_value=(1,.42,.12,1); em.inputs[1].default_value=2.2; tr=N('ShaderNodeBsdfTransparent'); mx=N('ShaderNodeMixShader'); L(pw.outputs[0],mx.inputs[0]); L(tr.outputs[0],mx.inputs[1]); L(em.outputs[0],mx.inputs[2]); ou=N('ShaderNodeOutputMaterial'); L(mx.outputs[0],ou.inputs[0])
me=bpy.data.meshes.new('IN_glow'); me.from_pydata([(-1,-1,0),(1,-1,0),(1,1,0),(-1,1,0)],[],[(0,1,2,3)]); me.materials.append(g); d=bpy.data.objects.new('IN_glow',me); s.collection.objects.link(d); v=Vector((-1.62,0,1.12))-o.location; d.location=Vector((-1.62,0,1.25))+v.normalized()*2.6; d.rotation_euler=o.rotation_euler; d.scale=(2.6,2.1,1)
s.render.resolution_x=s.render.resolution_y=640; s.render.resolution_percentage=100; s.cycles.samples=40; s.cycles.use_denoising=True; s.cycles.max_bounces=5; s.render.use_motion_blur=False
s.frame_set(2); s.render.image_settings.file_format='OPEN_EXR'; s.render.filepath=P('work/HAIR/inside.exr'); bpy.ops.render.render(write_still=True)
