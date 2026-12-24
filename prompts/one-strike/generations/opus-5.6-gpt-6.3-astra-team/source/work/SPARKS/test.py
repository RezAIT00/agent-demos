import sys; sys.path.insert(0,'core'); from common import *
import sparks, time
a=args(); s=reset(); setup_render(s,960,540,48); night_studio((0,0,1.55),.6)
m=bpy.data.materials.new('blk'); m.use_nodes=True; b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value=(.02,.02,.022,1); b.inputs['Roughness'].default_value=.25
for x in(-.34,.34):
    bpy.ops.mesh.primitive_monkey_add(size=.26,location=(x,.12,1.45),rotation=(math.pi/2,0,0)); o=bpy.context.object; o.modifiers.new('s','SUBSURF').render_levels=3; o.data.materials.append(m); bpy.ops.object.shade_smooth()
st=bpy.data.materials.new('st'); st.use_nodes=True; b=next(n for n in st.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); b.inputs['Metallic'].default_value=1; b.inputs['Roughness'].default_value=.16
for sgn in(1,-1):
    bpy.ops.mesh.primitive_cube_add(size=1); o=bpy.context.object; o.scale=(.03,.005,.72)
    o.rotation_euler=(math.radians(-10*sgn),math.radians(38*sgn),math.radians(30)); o.location=(-.012*sgn,-.006*sgn,1.55); o.data.materials.append(st)
camera((0,-1.75,1.5),(0,0,1.52),50,2.8,1.75); T=lambda f:(f-12)*.028/60
c=coll('SPARKS'); t0=time.time(); sparks.build(c,T,range(0,74),cam=lambda f:(0,-1.75,1.5),px=36/50/960,colliders=[o for o in s.objects if o.type=='MESH' and 'Suz' in o.name]); print('BUILD',time.time()-t0)
s.render.use_motion_blur=True
for f in map(int,a[0].split(',')):
    s.frame_set(f); t0=time.time(); render(f'stills/SPARKS/t{a[1]}_{f:02d}.png'); print('R',time.time()-t0)
