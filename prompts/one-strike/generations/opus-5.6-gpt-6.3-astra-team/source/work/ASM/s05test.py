import sys,os,time; sys.path[:0]=["core","render","tools"]
import bpy,finalset; s=bpy.context.scene; r=s.render; K=[o for o in s.objects if o.name in("LOOK_KEY","LOOK_KEY_WATER")]; print("KEYS",[o.name for o in K])
def go(n):
    finalset.apply(s,finalset.table("S05",{"samples":24})); r.use_border=r.use_crop_to_border=True; r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=700/1920,1250/1920,1-560/1080,1-150/1080
    s.frame_set(49); r.filepath=os.path.abspath(f"tmp/v/s05_{n}.exr"); t=time.time(); bpy.ops.render.render(write_still=True); print("S5T",n,round(time.time()-t,1),flush=True)
go("save3")
for o in K: o.visible_transmission=False
go("notrans")
for o in K: o.visible_transmission=True; o.visible_glossy=False
go("nogloss")
