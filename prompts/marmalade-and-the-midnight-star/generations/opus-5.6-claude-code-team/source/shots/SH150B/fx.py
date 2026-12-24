"""07. SH150B, The Globe, on the windowsill (f3073-3216): the same storm at 1:1000 inside the glass, dying down; the gleam of the cut fades. While the lens draws back (f3086-3092) a flurry fills
the glass, and behind it the true village (a blue band from here on, smaller than the blur) gives its place to the miniature of assets/07/mini_village.py."""
import sys

import bpy
import numpy as np

from core import anim
from core import world as W
from lib import fx_make as M
from lib.mat_nodes import G

sys.path.append(str(M.ROOT / "assets" / "07"))
import mini_village as mini                                          # noqa: E402

A = M.A
SWAP = 3089


def shrink_lamps():
    """A lamp keeps its watts when its collection is made small, so at 1:1000 it is a million times too bright. The lamps of my train get their watts scaled like an area."""
    for g in [o for o in bpy.data.objects if o.instance_type == "COLLECTION" and o.instance_collection and 0 < o.scale.x < 0.01]:
        for o in g.instance_collection.all_objects:
            if o.type == "LIGHT" and o.name.startswith("PRP_"):
                o.data.energy *= g.scale.x ** 2


def swap(fx, objs):
    """The true village goes, the miniature comes. False if one of them is missing."""
    parts = [o for o in bpy.data.objects if o.name.startswith("PRP_snowglobe_mini")]
    old = objs.get("GLOBE_village")
    if not parts or old is None:
        return False
    for f, new in ((fx.a, False), (SWAP, True)):
        anim.show(old, f, not new, children=False)
        for o in parts:
            anim.show(o, f, new, children=False)
    meshes = [o for o in parts if o.type == "MESH"]
    only = bpy.data.collections.new("FX_only_mini")                  # its two small lamps light nothing but the miniature
    for o in meshes:
        only.objects.link(o)
    for o in parts:
        if o.type == "LIGHT":
            o.light_linking.receiver_collection = only
    way = bpy.data.collections.get("L8_not_in_the_way")              # 08: what stands in the globe must not throw its shadow on his face
    if way is not None:
        for o in meshes:
            way.objects.link(o)
        for q in way.collection_objects:
            q.light_linking.link_state = "EXCLUDE"
    # the flurry
    r = np.random.default_rng(3089)
    n = 170
    d = M.sphere_dirs(n, r) * (0.118 * r.random(n) ** 0.45)[:, None] * A((1, 1, 0.75)) + A((0, 0, -0.006))
    v = np.stack([-d[:, 1], d[:, 0], 0 * d[:, 0]], 1) * 1.1 + r.normal(0, 0.012, (n, 3)) + A((0, 0, 0.03))
    b = 3076 + 9 * r.random(n)
    fx.particles("flurry", A(W.GLOBE_CENTRE) + d, v, b, r.uniform(22, 36, n), 0.010 + 0.012 * r.random(n), M.puff("FX_puff_flurry", "#F2F5FD", 0.80, 0.05, near=(0.02, 0.09)), drag=1.6, turb=0.004, grow=(0.35, 1.5), fade=(0.22, 0.45))
    return True


def caustic(fx, name, at, turn, size, colour, watt, seed, objs):
    """Light that the globe has gathered and throws on the sill: a bright cusp, folds of light inside it, a breath of colour at its edges. A lamp from above with the pattern in it, so that it lies on
    whatever 05 puts there, cloth or wood. The film renders without caustics. at: place on the sill; turn: degrees, the way it points away from the globe; size: metres."""
    h = 0.42
    l = fx.light(name, colour, 0.002, kind="SPOT", shadow=False)
    l.location = (at[0], at[1], h)
    l.rotation_euler = (0, 0, np.radians(turn))
    l.data.spot_size, l.data.spot_blend = 2 * np.arctan(size * 1.1 / h), 0.15
    l.data.use_nodes = True
    g = G(l.data.node_tree)
    x, y, z = g.xyz(g.tc("Normal"))
    k = h / size
    u, v = x / abs(z) * k, y / abs(z) * k                                                # -1 .. 1 over the pattern; +v points away from the globe
    q = g.vadd(g.vec(u, v, seed), g.vscale(g.vsub(g.noise(g.vec(u, v, seed), 2.4, 2.0, out="Color"), (0.5, 0.5, 0.5)), 0.34))
    qx, qy, _ = g.xyz(q)

    def cusp(k0):                                                                        # two arcs that meet in a point, as in a cup of tea
        d1 = g.sqrt((abs(qx) + 0.42) * (abs(qx) + 0.42) + (qy + 0.62) * (qy + 0.62)) - 1.02 * k0
        return g.step(d1, 0.03, -0.03), g.math("POWER", 2.718, abs(d1) * -15.0) * g.step(d1, 0.10, 0.0)
    net = g.voronoi(g.vec(qx * 1.0, qy * 0.62, seed), 4.2, "DISTANCE_TO_EDGE")
    folds = g.math("POWER", 2.718, net * -22.0)
    parts = []
    for k0 in (0.965, 1.0, 1.035):                                                       # red, green and blue are bent by a hair more each
        inside, rim = cusp(k0)
        parts.append(inside * (0.10 + folds * 0.75) + rim * 1.25)
    fade = g.step(g.sqrt(u * u + v * v), 1.0, 0.45) * g.step(v, -0.98, -0.60)
    col = g.vscale(g.rgb(*parts), fade)
    e = g.add("ShaderNodeEmission")
    g.put(e.inputs["Color"], col)
    e.inputs["Strength"].default_value = 1.0
    o = g.add("ShaderNodeOutputLight")
    l.data.node_tree.links.new(e.outputs[0], o.inputs[0])
    not_these = bpy.data.collections.new(f"FX_not_{name}")
    for ob in bpy.data.objects:
        if ob.type in ("MESH", "CURVES") and ob.name.startswith(("PRP_snowglobe", "CHR_", "FX_", "GLOBE")):
            not_these.objects.link(ob)
    for c in not_these.collection_objects:
        c.light_linking.link_state = "EXCLUDE"
    l.light_linking.receiver_collection = not_these
    F = fx.F
    fx.bake(l.data, "energy", watt * (1 + 0.10 * np.sin(F * 0.83 + seed) + 0.06 * np.sin(F * 2.1 + 2 * seed)))      # it breathes with the flame


def apply(shot, scene, objs):
    fx = M.Fx(shot, scene, objs)
    fx.states()
    true = A(W.GLOBE_CENTRE) + (A(W.STAR) - A((0, -60, 30))) * W.GLOBE_SCALE                                # same star, same glint on both sides of the cut
    at = np.tile(true, (len(fx.F), 1))
    if swap(fx, objs):
        at[fx.F >= SWAP] = A(mini.STAR)
    fx.star_glint(at, W.GLOBE_SCALE)
    shrink_lamps()
    M.globe_snow(fx, W.GLOBE_SCALE, W.GLOBE_CENTRE, show=M.JOIN)
    M.globe_snow(fx, W.GLOBE_SCALE, W.GLOBE_CENTRE, n=620, show=[(3078, 0.0), (3094, 1.0)], size=1.05)            # large soft flakes that still wander when the storm is over (00)
    caustic(fx, "caustic_fire", (0.035, -0.245, 0), 180, 0.115, "#FFB347", 3.0, 1.3, objs)                        # the fire stands behind the globe: its light comes out towards us
    caustic(fx, "caustic_candle", (0.262, 0.015, 0), -90, 0.100, "#FFC766", 2.2, 4.1, objs)                       # the candle stands on the left
    M.glare(fx, 4.0 * W.GLOBE_SCALE * 8, at)
    k = next(n for n in bpy.data.materials["FX_glare"].node_tree.nodes if n.type == "EMISSION").inputs["Strength"].links[0].from_node.inputs[1]
    k.default_value *= 1.27                                                          # inside the globe there is less light behind the white than in SH150: f3073 was 3 % darker than f3072 (00)
    fx.finish()
    fx.cue(3073, "globe_shimmer", W.GLOBE_CENTRE, 0.5, until=3130)
