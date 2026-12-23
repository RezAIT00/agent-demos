"""blender -b --factory-startup -noaudio -P build.py -- [frames to render...]   builds seat02/out/cavity.blend"""
import sys, os, time; sys.path[:0]=[r"{{FOLDER}}/common",r"{{FOLDER}}/seat02"]
import refuge_common as rc, bpy, s2_hoses, s2_metal
t=time.time(); s=rc.reset(); c=rc.collection("CAVITY"); s2_hoses.build(c); s2_metal.build(c)
sys.path.insert(0,r"{{FOLDER}}/seat07")
from wear import bake_wear
import s2_wear
for o in c.objects:
    if any(m and m.name.startswith("M_") for m in o.data.materials): bake_wear(o); s2_wear.extra(o)
print("S2 TRIS",rc.tris(c)); 
for o in c.objects: print("S2  %-22s %6d faces"%(o.name,len(o.data.polygons)))
out=r"{{FOLDER}}/seat02/out/cavity.blend"; bpy.ops.wm.save_as_mainfile(filepath=out+".tmp.blend",compress=True); os.replace(out+".tmp.blend",out); print("S2 SAVED",time.time()-t)
import dump_tris; dump_tris.dump(list(c.objects),r"{{FOLDER}}/seat02/tests/cavity_tris.npz")
