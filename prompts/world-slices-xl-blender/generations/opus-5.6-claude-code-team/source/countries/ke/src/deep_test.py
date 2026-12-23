"""only slab, water and deep rock, for quick looks. blender -b --python deep_test.py -- ke|au"""
import sys, time; sys.path[:0] = [r"{{FOLDER}}\countries\ke\src"]; sys.path.append(r"{{FOLDER}}\shared")
from kit import *; import base as B, deep
cc = sys.argv[-1]; T0 = time.time(); cols = ws.fresh(cc); cols["FAR"] = coll(cc+"_FAR", bpy.data.collections["WEDGE_"+cc]); G, parts, info = B.base(cc, cols, False); deep.build(cc, parts, cols, lambda s: print(f"STEP {s} {time.time()-T0:.0f}s", flush=True)); print("TRIS", {o.name: tris(o.data) for o in bpy.data.objects if o.type == "MESH" and "deep" in o.name}); ws.save(f"countries/{cc}/assets/deeptest_{cc}.blend")
