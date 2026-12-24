"""The neutral studio in which every asset is judged (still.py --asset, --lineup). Built for a subject about 1.35 m high at the origin, facing -Y;
the tools scale the root with the subject and the lights with the square of that.

One soft warm key from the front left (form), a hard cool rim from behind right and a warm one from behind left (silhouette, fur, translucency),
a warm bounce from below (shows modelling in the shade side), and soft boxes in the world for reflections. The key leaves the shade side dark enough
to show dents, seams and clipping.  CTRL_SET_lookdev.night = 1 dims everything for lamps and flames: still.py --asset PRP_lamp --set SET_lookdev.night=1
"""
import math

import bpy
from mathutils import Vector

from core import meshkit as mk
from lib.mat_nodes import G

ASSET_ID = "SET_lookdev"


def build(quality):
    col = bpy.data.collections.new(ASSET_ID)
    bpy.context.scene.collection.children.link(col)
    root = bpy.data.objects.new(ASSET_ID, None)
    col.objects.link(root)
    c = bpy.data.objects.new(f"CTRL_{ASSET_ID}", None)
    c["night"] = 0.0
    col.objects.link(c)
    c.parent = root
    # ---- a curved backdrop with a soft pool of light painted in
    m = bpy.data.materials.new(f"{ASSET_ID}_backdrop")
    g = G(m.node_tree)
    x, y, z = g.xyz(g.tc("Object"))
    r = g.length(g.vec(x * 0.8, (y - 1.0) * 0.55, (z - 1.2) * 0.75))
    n = g.noise(g.tc("Object"), 40.0, 3.0, 0.7)
    c0 = g.ramp(r / 9.0, [(0.0, "#80869A"), (0.35, "#585F75"), (1.0, "#262B3D")])
    g.output(g.principled(Base_Color=g.tint(c0, g.map(n, 0.3, 0.7, 0.94, 1.05)), Roughness=0.62, Specular_IOR_Level=0.25, Normal=g.bump(n * 0.0015)).outputs[0])
    m.diffuse_color = mk.srgb("#8E93A3")
    prof = [(-14.0, 0.0), (2.6, 0.0)] + [(2.6 + 2.6 * math.sin(a), 2.6 - 2.6 * math.cos(a)) for a in (math.radians(9 * i) for i in range(1, 11))] + [(5.2, 12.0)]
    V = [(sx, yy, zz) for yy, zz in prof for sx in (-16, 16)]
    me = bpy.data.meshes.new(f"{ASSET_ID}_backdrop")
    me.from_pydata(V, [], [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(len(prof) - 1)])
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.materials.append(m)
    o = bpy.data.objects.new(me.name, me)
    col.objects.link(o)
    o.parent = root
    # ---- lights: name, place, size, energy, colour, aim, how much is left at night
    for name, loc, size, energy, hexc, aim, left in (
            ("key", (-2.5, -3.4, 2.9), (1.7, 1.7), 205, "#FFE7CB", (0, 0, 0.62), 0.05),
            ("rim", (2.3, 2.5, 2.5), (0.7, 1.6), 520, "#9FBEFF", (0, 0, 0.75), 0.22),
            ("kick", (-2.7, 2.2, 1.7), (0.5, 1.6), 210, "#FFC08A", (0, 0, 0.7), 0.05),
            ("bounce", (2.6, -2.4, 0.35), (2.2, 1.0), 26, "#FFCFA0", (0, 0, 0.5), 0.05),
            ("top", (0.2, 0.5, 4.2), (2.2, 2.2), 48, "#C6D6FF", (0, 0, 0.0), 0.15)):
        l = bpy.data.lights.new(f"{ASSET_ID}_{name}", "AREA")
        l.shape, l.size, l.size_y = "RECTANGLE", *size
        l.energy = energy
        rgb = mk.srgb(hexc)[:3]
        l.color = rgb
        for i in range(3):                                      # by colour, because the tools set the energy
            mk.drive_value(l, "color", c, "night", index=i, scale=rgb[i] * (left - 1.0), offset=rgb[i])
        o = bpy.data.objects.new(l.name, l)
        col.objects.link(o)
        o.parent, o.location = root, loc
        o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    # ---- world: a dim studio with soft boxes, so that metal, glass and eyes have something to mirror
    w = bpy.data.worlds.get(ASSET_ID) or bpy.data.worlds.new(ASSET_ID)
    w["film_world"] = ASSET_ID
    g = G(w.node_tree)
    d = g.norm(g.tc("Generated"))
    x, y, z = g.xyz(d)
    base = g.ramp(z * 0.5 + 0.5, [(0.0, "#3A302C"), (0.46, "#4A4A58"), (0.56, "#566078"), (1.0, "#2A3350")])

    def box(az, el, wx, wz, hexc, k):
        a, e = math.radians(az), math.radians(el)
        f = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
        r = Vector((0, 0, 1)).cross(f).normalized()
        u = f.cross(r)
        q = g.max(g.dot(d, tuple(f)), 0.001)
        s = g.step(abs(g.dot(d, tuple(r)) / q), wx, wx * 0.86) * g.step(abs(g.dot(d, tuple(u)) / q), wz, wz * 0.9) * (g.dot(d, tuple(f)) > 0.0)
        return g.mix(1.0, (0, 0, 0, 1), g.tint(mk.srgb(hexc), s * k), "ADD")
    sky = base
    for b in (box(-38, 38, 0.42, 0.42, "#FFF0DC", 5.0), box(118, 25, 0.12, 0.55, "#CFE0FF", 4.0), box(62, 12, 0.16, 0.5, "#FFE2C2", 1.4), box(-140, 20, 0.14, 0.5, "#FFD0A0", 2.0)):
        sky = g.mix(1.0, sky, b, "ADD")
    bg, out = g.add("ShaderNodeBackground"), g.add("ShaderNodeOutputWorld")
    g.put(bg.inputs["Color"], sky)
    g.put(bg.inputs["Strength"], g.driven(c, "night", -0.40, 0.45))
    g.L.new(bg.outputs[0], out.inputs["Surface"])
    w.sun_threshold = 0.0                                       # no light taken out of the picture of the world
    bpy.context.scene.world = w
    return col
