"""08. Lights of this shot, and the sky's controls."""
import math

import bpy

from core import anim


def apply(shot, scene, objs):
    d = bpy.data.lights.new("LGT_moon", "SUN")
    d.energy, d.color, d.angle = 1.5, (0.27, 0.46, 1.0), 0.05
    o = bpy.data.objects.new("LGT_moon", d)
    o.rotation_euler = (math.radians(50), 0, math.radians(150))
    scene.collection.objects.link(o)
    anim.ctrl("ENV_sky", "aurora", [(1, 1.0), (48, 0.6)])
