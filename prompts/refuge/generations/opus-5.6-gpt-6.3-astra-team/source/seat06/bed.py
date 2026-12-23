import os,sys
if sys.platform=="win32":
    import ctypes
    k=ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(),0x4000)
else:os.nice(10)
sys.dont_write_bytecode=True
import bpy,json,math
from pathlib import Path
from mathutils import Vector,Matrix
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/"common"))
import refuge_common as rc
sc=rc.reset("Terrain")
with bpy.data.libraries.load(str(HERE.parent/"seat08/out/world.blend"),link=False) as (src,dst):
    dst.objects=[m for m in src.objects if m in ("GROUND_near","SOIL_heap")]
for ob in dst.objects:
    sc.collection.objects.link(ob)
    print(ob.name)
rc.fix_duplicates()
bpy.context.view_layer.update()
sc.frame_set(181)
dg=bpy.context.evaluated_depsgraph_get()
for x in [-1.62,-1.53,-1.50,-1.47,-1.43,-1.38,-1.32,-.55,-.50,-.46,-.44,-.42,-.38,-.36,-.34,-.32,-.30,-.28,-.26,-.24,-.22,-.20,.19,.32,.48,.62,.76,.9]:
    row=[]
    for y in [-.45,-.40,-.35,-.32,-.30,-.28,-.27,-.26,-.25,-.24,-.23,-.21]:
        hit,p,n,i,q,xm=sc.ray_cast(dg,(x,y,1),(0,0,-1))
        row.append(round(p.z*1000) if hit else None)
    print(x,row)
