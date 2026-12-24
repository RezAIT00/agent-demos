import sys, time; sys.path.insert(0,'core'); from common import *
sys.path.insert(0,P('work','SPARKS')); import tip_132138 as T
bpy.ops.wm.open_mainfile(filepath=P('work','SPARKS','S08_rev1.blend')); s=bpy.context.scene; T.fix(); gpu(s); r=s.render; s.cycles.samples=48; r.use_border=r.use_crop_to_border=True; im=r.image_settings; im.media_type='IMAGE'; im.file_format='PNG'; im.color_mode='RGB'
r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=.35,.95,.45,1
for f in (1,3,4,6,7,8): s.frame_set(f); r.resolution_percentage=60; r.filepath=P('stills','SPARKS',f'tipchk_{f}.png'); bpy.ops.render.render(write_still=True)
