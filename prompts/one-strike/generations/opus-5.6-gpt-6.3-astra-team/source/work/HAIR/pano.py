"""gpu: equirect of the courtyard + samurai A as seen from B's mouth -> work/HAIR/pano.exr"""
import sys; sys.path[:0]=['core']
from common import *; import shot
reset(); S=shot.Shot('S03'); S.env(); S.samurai('A','STANCE'); S.camera(); S.look(key=2.0,exposure=.75,flashes=[])
s=S.scene; gpu(s); c=bpy.data.cameras.new('PANO'); c.type='PANO'; c.clip_start=.02
for t in (c,getattr(c,'cycles',None)):
    try: t.panorama_type='EQUIRECTANGULAR'; print('pano ok'); break
    except Exception as e: print(e)
o=bpy.data.objects.new('PANO',c); s.collection.objects.link(o); o.location=(1.45,-.05,1.33); o.rotation_euler=(math.radians(90),0,math.radians(90)); s.camera=o   # looks to -X
s.render.resolution_x,s.render.resolution_y,s.render.resolution_percentage=1536,768,100; s.cycles.samples=48; s.cycles.use_denoising=True; s.cycles.max_bounces=5; s.render.use_motion_blur=False
s.frame_set(5); s.render.image_settings.file_format='OPEN_EXR'; s.render.filepath=P('work/HAIR/pano.exr'); bpy.ops.render.render(write_still=True)
