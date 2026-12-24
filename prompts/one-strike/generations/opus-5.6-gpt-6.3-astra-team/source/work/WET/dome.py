"""a helmet-like dome and a shoulder plate in backlight: splash halo test"""
import sys; sys.path.insert(0,'core'); sys.path.insert(0,'work/WET')
from common import *
import wet
a=args(); dry='dry' in a; fr=[int(x) for x in a[0].split(',')]; slow=float(a[1]); s=reset(); s.frame_end=72
bpy.ops.mesh.primitive_uv_sphere_add(segments=96,ring_count=64,radius=.13,location=(0,0,1.5)); o=bpy.context.object; bpy.ops.object.shade_smooth(); o.name='iron_dome'; m=bpy.data.materials.new('iron_dome'); m.use_nodes=True; b=m.node_tree.nodes[0]; b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value=(.02,.02,.022,1); b.inputs['Metallic'].default_value=1; b.inputs['Roughness'].default_value=.4; o.data.materials.append(m)
cam=camera((.1,-1.1,1.56),(0,0,1.58),85,5.6); night_studio((0,0,1.5),.4); s.world.node_tree.nodes['Background'].inputs[1].default_value=.25
setup_render(s,960,540,48); s.render.use_motion_blur=True; wet.apply([o],camera=cam,slow=slow,frames=72,tag='dome',splash=1)
if not dry:
    for f in fr: s.frame_set(f); render(f'stills/WET/dome_s{int(slow)}_{f:03d}.png')
