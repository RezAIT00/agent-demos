import bpy, math
from mathutils import Vector
s = bpy.context.scene; E = Vector((-math.sin(.7), math.cos(.7), 0))
for h in "sn":
    o = bpy.data.objects["IO_wheel_"+h]; r = []
    s.frame_set(320); inv = o.matrix_world.inverted(); q = inv @ Vector((0, 0, 0)); s.frame_set(321); r = (o.matrix_world @ q).dot(E); print("HOT", h, "point at the bite moves along E by", round(r, 3), "wheel at", [round(x, 1) for x in o.matrix_world.translation])
