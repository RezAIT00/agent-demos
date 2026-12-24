import sys; sys.path[:0]=['core']
from common import *
s=reset(); append_collection("publish/COURT.blend","COURT"); bpy.data.collections["COURT_WATERS"].hide_render=True
s.render.engine='BLENDER_WORKBENCH'; s.render.resolution_x,s.render.resolution_y=960,540; sh=s.display.shading; sh.light='STUDIO'; sh.show_cavity=True; sh.color_type='OBJECT'; s.display.render_aa='8'
bpy.data.objects["COURT_DRIPS"].color=(.1,.5,1,1)
for n,l,t,f in (("stairs",(1.5,8.5,1.6),(4.6,14.4,.6),45),("steps",(7.5,9.5,1.3),(4.9,14.4,.5),55)):
    if s.camera: bpy.data.objects.remove(s.camera)
    camera(l,t,f); s.frame_set(20); render(f"stills/COURT/form_{n}.png")
