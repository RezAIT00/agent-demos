"""The frame of my ENV_ modules: collection, root, control, empties, houses with their ground.

    E = Env("ENV_village", quality)
    E.house(row of layout05)          builds it, places its windows, notes chimney and door
    E.put(builder, "ground")          one mesh object in world coordinates
    E.empty("ATT_x", pos, yaw)        yaw in degrees, 0 = facing -Y
    return E.done()
"""
import math

import bpy
import numpy as np

import floor05  # noqa: F401
import goods05  # noqa: F401
import house05
import inst05
import layout05 as L
import mats05
import parts05  # noqa: F401   all helpers are imported here: later, while build() runs, this folder is no longer on the path
import letters05  # noqa: F401
import shop05  # noqa: F401
import streetparts05  # noqa: F401
import dressparts05  # noqa: F401
import yardparts05  # noqa: F401
import yards05  # noqa: F401
from core import world as W
from house05 import base_height, make_house, to_world  # noqa: F401
from kit05 import A, B  # noqa: F401

LEVEL = {"proxy": 0, "mid": 1, "hero": 2}


class Env:
    def __init__(self, aid, quality):
        self.aid, self.quality, self.q = aid, quality, LEVEL[quality]
        self.col = bpy.data.collections.new(aid)
        bpy.context.scene.collection.children.link(self.col)
        self.root = bpy.data.objects.new(aid, None)
        self.col.objects.link(self.root)
        self.inst = inst05.Instances(aid, quality)
        self.numbers = {}

    def control(self):
        c = mats05.control()
        if c.name not in self.col.objects:
            self.col.objects.link(c)
        return c

    def empty(self, name, pos, yaw=0.0, **props):
        o = bpy.data.objects.new(name, None)
        o.empty_display_size = 0.25
        o.location, o.rotation_euler[2] = [float(v) for v in pos], math.radians(yaw)
        for k, v in props.items():
            o[k] = v
        self.col.objects.link(o)
        o.parent = self.root
        return o

    def lights(self, *names):
        """LGT_ empties of layout05.light_places() whose name starts with one of these."""
        from core.meshkit import srgb
        for n, d in L.light_places().items():
            if n.startswith(names):
                o = self.empty(n, d["pos"], energy=float(d["energy"]), size=float(d["size"]), lit_at=float(d["lit_at"]), note=d["note"])
                o.color = srgb(d["color"])

    def put(self, b, name, **kw):
        ob = b.to_object(f"{self.aid}_{name}", self.col, self.root, **kw)
        self.inst.take(b, kw.get("origin", (0, 0, 0)), kw.get("yaw", 0.0))
        return ob

    def house(self, s, near=0, cls=None):
        """near: 2 beside the camera's street, 1 round the square, 0 in the distance. The three distance levels: detail = the smaller of near and the quality."""
        h, z0 = make_house(s, min(near, self.q), cls)
        self.put(h.b, s["id"].replace("shop_", ""), origin=(s["x"], s["y"], z0), yaw=s["yaw"])
        short = s["id"].replace("shop_", "")
        for i, (_, p, r) in enumerate(h.chimneys):
            self.empty(f"ATT_chimney_{short}" + (f"_{i + 1}" if i else ""), to_world(s, z0, p), radius=float(r))
        for i, (_, p, yaw, _) in enumerate(h.doors[:1]):
            self.empty(f"ATT_door_{short}", to_world(s, z0, p), s["yaw"] + yaw)
        return h, z0

    def done(self, control=True):
        if control:
            self.control()
        n = self.inst.make(self.col, self.root)
        if n:
            print(f"[film] {self.aid}: instances {sum(n.values())} of {len(n)} parts")
        return self.col


def text(E, name, body, size, depth, mat, pos, yaw=0.0, width=None):
    """Raised letters, centred on pos, facing -Y (yaw degrees). Phase A: Blender's own font; phase B: letters cut by hand."""
    cu = bpy.data.curves.new(name, "FONT")
    cu.body, cu.size, cu.extrude, cu.bevel_depth, cu.align_x, cu.align_y = body, size, depth / 2, 0.008, "CENTER", "CENTER"
    t = bpy.data.objects.new(name, cu)
    bpy.context.scene.collection.objects.link(t)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(t.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(t)
    me.name = f"{E.aid}_{name}"
    v = np.empty(len(me.vertices) * 3, "f")
    me.vertices.foreach_get("co", v)
    v = v.reshape(-1, 3)
    if width:
        v[:, 0] *= width / (v[:, 0].max() - v[:, 0].min())
    v -= [(v[:, 0].max() + v[:, 0].min()) / 2, (v[:, 1].max() + v[:, 1].min()) / 2, 0]
    me.vertices.foreach_set("co", v.ravel())
    at = me.attributes.new("tint", "FLOAT_COLOR", "POINT")
    at.data.foreach_set("color", np.tile((*mats05.colour_of(mat), 1.0), (len(v), 1)).astype("f").ravel())
    if mat[0] in mats05.GLOW:
        me.attributes.new("lit_at", "FLOAT", "POINT").data.foreach_set("value", np.full(len(v), L.lit_at(pos[0], pos[1]), "f"))
    me.materials.clear()
    me.materials.append(mats05.get(mat))
    me.polygons.foreach_set("material_index", np.zeros(len(me.polygons), "i"))
    o = bpy.data.objects.new(f"{E.aid}_{name}", me)
    o.location, o.rotation_euler = pos, (math.radians(90), 0, math.radians(yaw))
    E.col.objects.link(o)
    o.parent = E.root
    return o
