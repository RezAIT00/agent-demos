"""stills in the real master scene with my newest CAVITY.  args: percent samples frame ... or name=x,y,z,width,az,el:frame"""
import sys, time; sys.path[:0]=[r"{{FOLDER}}/common",r"{{FOLDER}}/seat05"]
import bpy
bpy.ops.wm.open_mainfile(filepath=r"{{FOLDER}}/master/master.blend")
import refuge_common as rc, light
s=bpy.context.scene; old=bpy.data.collections["CAVITY"]
olds=list(old.all_objects)
for o in olds: o.name="OLD_"+o.name
for m in list(bpy.data.materials):
    if m.name.startswith("S2_") or m.name=="M_amber_glass": m.name="OLD_"+m.name
old.name="OLD_CAVITY"; oldn={o.name[4:]:o for o in olds}
rc.append_collection(r"{{FOLDER}}/seat02/out/cavity.blend","CAVITY")
for n,o in oldn.items():
    r=bpy.data.objects.get(n)
    if r: o.user_remap(r)
for o in olds: bpy.data.objects.remove(o)
if bpy.data.collections.get("OLD_CAVITY"): bpy.data.collections.remove(bpy.data.collections["OLD_CAVITY"])
print("S2 M", [m.name for m in bpy.data.materials if m.name[-4:-3]=="."])
a=sys.argv[sys.argv.index("--")+1:]; import os; a=open(r"{{FOLDER}}/seat02/tests/override.txt").read().split() if os.path.exists(r"{{FOLDER}}/seat02/tests/override.txt") else a; rc.preview_setup(s,int(a[1]),int(a[0])); light.grade(s); s.render.use_motion_blur=False
hide=[]
if "nobird" in a: a.remove("nobird"); hide=["BIRDS"]
for h in hide:
    if h in bpy.data.collections: bpy.data.collections[h].hide_render=True
for x in a[2:]:
    if x[0]=='@': s.render.resolution_percentage=int(x[1:]); continue
    p=x.split(":"); t=time.time()
    if "=" in p[0]: nm,v=p[0].split("="); v=[float(q) for q in v.split(",")]; f=int(p[1]); s.frame_set(f); rc.look_at_camera(s,v[:3],v[3],v[4],v[5])
    else: f=int(p[0]); nm="f%03d"%f; s.frame_set(f); s.camera=bpy.data.objects["CAM_main"]
    rc.render_still(s,r"{{FOLDER}}/seat02/tests/%s.png"%nm); print("S2 T",nm,round(time.time()-t,1))
