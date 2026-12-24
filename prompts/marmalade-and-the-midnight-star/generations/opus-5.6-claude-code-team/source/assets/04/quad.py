"""A critter on four legs: the skeleton of core/rig_core.build_quadruped, with a bigger, higher head. Everything else comes from critter.py."""
import json

import bpy
import numpy as np
from mathutils import Vector

import critter as c
from core import rig_core
from critter_geo import A


class Quad(c.Critter):
    """h = shoulder height. moves: {bone: (head, tail)} in shoulder heights, given for the left side and the middle; only bones that no IK depends on."""

    def __init__(self, aid, quality, height, moves, eye_r, head_centre, head_radii):
        self.aid, self.quality, self.h, self.crowd = aid, quality, height, False
        self.lod = c.LOD[quality]
        self.col = bpy.data.collections.new(aid)
        bpy.context.scene.collection.children.link(self.col)
        self.rig = rig = rig_core.build_quadruped(aid, height)
        for k in list(rig.users_collection):
            k.objects.unlink(rig)
        self.col.objects.link(rig)
        bpy.context.view_layer.objects.active = rig
        bpy.ops.object.mode_set(mode="EDIT")
        eb = rig.data.edit_bones
        for b, (a, t) in moves.items():
            for name, x in ([(b, 1.0)] if not b.endswith(".L") else [(b, 1.0), (b[:-2] + ".R", -1.0)]):
                e = eb[name]
                z = e.z_axis.copy()
                e.use_connect = False
                e.head, e.tail = Vector((a[0] * x, a[1], a[2])) * height, Vector((t[0] * x, t[1], t[2])) * height
                e.align_roll(z)
        bpy.ops.object.mode_set(mode="OBJECT")
        L = {b.name: (b.head_local.copy(), b.tail_local.copy()) for b in rig.data.bones}
        L["head_centre"], L["head_radii"], L["eye_radius"] = Vector(head_centre) * height, Vector(head_radii) * height, eye_r * height
        info = json.loads(rig["film_layout"])
        info.update(eye_radius=eye_r * height, head_centre=list(L["head_centre"]), head_radii=list(L["head_radii"]))
        rig["film_layout"] = json.dumps(info)
        bpy.context.view_layer.update()
        self.L = L
        self._start()
