import sys;sys.path.insert(0,'core');from common import *
reset();s=bpy.context.scene;s.frame_start,s.frame_end=1,54;s.render.fps=24
import samurai
c=samurai.load('A','CLASH');rig=next(o for o in c.all_objects if o.type=='ARMATURE')
try: samurai.animate(c,'S05')
except Exception as e: print('ANIM ERR',repr(e))
for f in (1,4,7,8,10,14,20,54):
    s.frame_set(f);b=[ (rig.matrix_world@rig.pose.bones[n].head) for n in('shin.R','foot.R','toe.R')]+[rig.matrix_world@rig.pose.bones['toe.R'].tail]
    print('POSE',f,[tuple(round(x,3) for x in v) for v in b])
print('OBJ',[(o.name,o.type,len(o.data.polygons) if o.type=='MESH' else 0) for o in c.all_objects][:60])
with bpy.data.libraries.load(P('publish/LEGS.blend')) as (a,b): print('LEGS',a.collections,a.objects)
with bpy.data.libraries.load(P('publish/COURT.blend')) as (a,b): print('COURT',[o for o in a.objects if 'WATER' in o],a.materials)
