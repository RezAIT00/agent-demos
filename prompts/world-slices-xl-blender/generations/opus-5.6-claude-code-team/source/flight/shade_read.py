"""Read only: what stands in for a land behind the camera. blender -b world/cache/lod/au.blend --python flight/shade_read.py -- au"""
import bpy, sys
from mathutils import Vector
cc = sys.argv[-1]; print("SHADE collections", [c.name for c in bpy.data.collections])
c = bpy.data.collections.get(cc + "_SHADE")
for o in (c.all_objects if c else []):
    b = [o.matrix_world @ Vector(v) for v in o.bound_box]; print("SHADE", o.name, o.type, len(o.data.polygons) if o.type == "MESH" else "", "hidden" if o.hide_render else "", "shadow", o.visible_shadow, [round(min(v[i] for v in b)) for i in range(3)], [round(max(v[i] for v in b)) for i in range(3)], [m.name if m else None for m in o.data.materials][:4] if o.type == "MESH" else "")
