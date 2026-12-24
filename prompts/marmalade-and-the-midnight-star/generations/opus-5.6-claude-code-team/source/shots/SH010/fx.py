"""07. SH010, The Snowflake. Neighbour flakes and a warm bokeh behind the hero flake (f1-60), cloud wisps while we fall (f55-104), snow in all depths over the valley, the train's steam
that wipes the lens (f200-222), smoke, breath, small snow under skates and boots. The hero flake itself is keyed by 08 (camera.py); here it only shrinks from macro size to nose size."""
import math

import bpy
import numpy as np
from mathutils import Euler, Vector

from core import anim
from core import world as W
from lib import fx_air as air
from lib import fx_make as M
from lib.fx_nodes import Graph, attach

A = M.A


def neighbours(fx, objs):
    """Six small flakes that drift past near the lens on f1-70, each on its own slow curve, given in the picture (x, y, metres from the lens)."""
    way = ((0.93, 1.00, 0.66, -0.05, -0.42, 2.4), (0.05, 0.24, 0.70, 0.05, -0.34, -3.1), (0.66, 0.20, 1.21, -0.02, -0.16, 1.7), (0.93, 0.42, 1.17, -0.04, -0.12, -2.0), (0.20, 0.92, 1.24, 0.03, -0.17, 2.6), (0.70, 0.74, 0.92, -0.03, -0.26, -1.4))
    F = np.arange(1, 97)
    for i, (x, y, d, vx, vy, w) in enumerate(way, 1):
        ob = objs.get(f"PRP_snowflake_{i:02d}")
        if ob is None:
            continue
        t = F / 48.0
        P = np.array([fx.cam.at(int(min(f, 60)), x + vx * q + 0.012 * math.sin(2.1 * q + i), y + vy * q, d) for f, q in zip(F, t)])
        up = np.maximum(0, F - 60)[:, None] * A((0, 0, 0.16))                      # the camera falls faster than they do
        fx.bake(ob, "location", P + up, first=1)
        ob.rotation_mode, qs = "QUATERNION", []
        for f, p, q in zip(F, P + up, t):                                           # every flake turns its face to the lens (from the edge it is only a stick) and tilts round that
            m = (fx.cam(int(min(f, 60))).translation - Vector(p)).to_track_quat("Y", "Z") @ Euler((0.38 * math.sin(w * q * 0.5 + i), w * q * 0.35 + i, 0.42 * math.sin(w * q * 0.4 + 2.2 * i)), "YXZ").to_quaternion()
            qs.append(-m if qs and m.dot(qs[-1]) < 0 else m)
        fx.bake(ob, "rotation_quaternion", np.array(qs), first=1)
        anim.show(ob, 1, True)
        anim.show(ob, 97, False)
        for l in fx.scene.objects:                                                  # the soft lamps of 08's tent light them too, its bright rims belong to the hero
            c = l.light_linking.receiver_collection if l.type == "LIGHT" and l.name.startswith(("L8_flake_teal", "L8_flake_violet", "L8_flake_warm")[:1 if d < 0.8 else 3]) else None
            for q in ob.children_recursive if c is not None else ():
                if q.type == "MESH" and q.name not in c.objects:
                    c.objects.link(q)


def bokeh(fx):
    """The lights of the village far below, out of focus: round discs of gold, orange and teal in many sizes, brighter in the middle of the swarm. Each belongs to a place in the world, but is
    drawn on a card 1.3 m from the lens, right behind the flake: so it costs nothing, has no noise, keeps its colour, and the ice picks it up."""
    r = np.random.default_rng(12)
    n = 340                                                                          # the lens tilts down on f24-60: half of them wait below the picture
    x, y = r.uniform(-0.10, 1.10, n), np.where(np.arange(n) % 2 == 0, np.clip(r.normal(0.20, 0.22, n), -0.25, 0.86), r.uniform(-1.0, 0.05, n))
    P = np.array([fx.cam.at(24, u, v, d) for u, v, d in zip(x, y, r.uniform(30, 90, n))])
    px = 13 + 62 * r.random(n) ** 1.9                                                 # radius of the disc in pixels of the final picture
    lv = 0.16 + 2.0 * r.random(n) ** 2.6
    lv *= np.interp(y, [0.0, 0.35, 0.86], [1.0, 0.85, 0.40]) * np.interp(px, [13, 75], [1.35, 0.60])
    u = np.arange(n) % 9
    tint = np.where(u < 5, 0.0, np.where(u < 7, 0.45, 1.0)) + r.uniform(0, 0.14, n) * (u < 7)
    q = A(((-1, -1), (1, -1), (1, 1), (-1, 1))) * 1.7
    me = M.cloud_mesh("FX_bokeh", np.zeros((4 * n, 3)), spot=np.repeat(P, 4, 0), corner=np.concatenate([np.tile(q, (n, 1)), np.zeros((4 * n, 1))], 1), px=np.repeat(px, 4), base=np.repeat(lv, 4),
                      tint=np.repeat(tint, 4), seed=np.repeat(r.random(n), 4))
    old = me
    me = bpy.data.meshes.new("FX_bokeh_cards")
    me.from_pydata([(0, 0, 0)] * (4 * n), [], [tuple(range(4 * i, 4 * i + 4)) for i in range(n)])
    for a in old.attributes:
        if a.name in ("spot", "corner", "px", "base", "tint", "seed"):
            b = me.attributes.new(a.name, a.data_type, "POINT")
            k = "vector" if a.data_type == "FLOAT_VECTOR" else "value"
            v = np.empty(4 * n * (3 if k == "vector" else 1), "f")
            a.data.foreach_get(k, v)
            b.data.foreach_set(k, v)
    bpy.data.meshes.remove(old)
    ob = fx.add(bpy.data.objects.new("FX_bokeh", me))
    g = Graph("FX_bokeh")
    show, ks = g.prop("show")
    T = g.object(fx.scene.camera).outputs["Transform"]
    lx, ly, lz = g.sep(g.to_local(T, g.attr("spot", "FLOAT_VECTOR")))
    cx, cy, _ = g.sep(g.attr("corner", "FLOAT_VECTOR"))
    depth, seed, t = 1.30, g.attr("seed"), g.frame() / 24.0
    k = depth / g.max(-lz, 1.0)
    w = g.attr("px") * (depth * 0.36 / 1920) * (0.9 + show * 0.1)
    sp = g.new("GeometryNodeSetPosition")
    g.K.new(g.geo, sp.inputs["Geometry"])
    g.put(sp.inputs["Position"], g.to_world(T, g.xyz(lx * k + cx * w, ly * k + cy * w, 0.0 - depth - seed * 0.02)))
    breathe = 0.86 + g.sin(t * (1.1 + seed * 1.7) + seed * 40.0) * 0.14
    g.out(g.material(g.store(sp.outputs[0], "level", g.attr("base") * breathe * show), M.disc("FX_bokeh_disc")))
    m = attach(ob, g.t)
    F = fx.F
    anim.bake(ob, f'modifiers["{m.name}"].properties.inputs.{ks}.value', 0, fx.a, np.interp(F, [1, 46, 60], [1, 1, 0]))
    me.materials.append(M.disc("FX_bokeh_disc"))
    for q in ("shadow", "diffuse", "volume_scatter"):
        setattr(ob, f"visible_{q}", False)
    anim.show(ob, 1, True)
    anim.show(ob, 61, False)


def wisps(fx):
    """Shreds of cloud that rush up past the lens before we break through its underside on f97."""
    r = np.random.default_rng(11)
    P, b, s = [], [], []
    for f in np.linspace(66, 97, 34):
        P.append(fx.cam.at(int(f), 0.5 + r.normal(0, 0.45), 0.5 + r.normal(0, 0.45), r.uniform(3, 9)))
        b.append(f - 34), s.append(r.uniform(0.9, 2.2))
    fx.particles("wisps", P, (0, 0, 0.4), b, 62, s, M.puff("FX_puff_cloud", "#F3E6E0", 0.42, 0.05), drag=0.5, turb=0.3, grow=(0.8, 1.5), fade=(0.3, 0.6))


def apply(shot, scene, objs):
    fx = M.Fx(shot, scene, objs)
    fx.states()
    fl = objs.get("PRP_snowflake")
    if fl is not None:                                                              # 0.10 m in the macro, 0.075 m on a cat's nose (agreed with 08); nobody sees it shrink while it falls
        F = fx.F
        k = np.interp(F, [1, 96, 380, 392, 449], [1, 1, 0.8, 0.8, 0.75])
        fx.bake(fl, "scale", np.stack([k] * 3, 1))
        fx.flake_glow(np.interp(F, [1, 40, 58, 84, 97], [0, 0, 0.92, 0.92, 0]), "clear")                           # frosted ribs in the macro, clear ice while it fills the picture
        fx.flake_glow(np.interp(F, [1, 380, 392, 430, 446], [0.0, 0.0, 0.08, 0.10, M.FLAKE_GLOW]))
    neighbours(fx, objs)
    bokeh(fx)
    wisps(fx)
    valley = [(1, 0.0), (62, 0.0), (72, 0.35), (97, 1.0)]                            # from the macro one sees no snow 50 m away, nor from the square once the lens is on his nose
    show = dict(near=[(1, 0.35), (70, 0.35), (97, 1.0)], mid=[(1, 0.35), (70, 0.35), (97, 1.0)], far=[(1, 0.35), (70, 0.35), (97, 1.0)], deep=valley + [(392, 1.0), (402, 0.0)], vast=valley + [(262, 1.0), (278, 0.0)])
    fx.snow(layers=("near", "mid", "far", "deep", "vast"), amount={"near": 0.8, "mid": 0.8, "far": 1.0, "deep": 1.0, "vast": 0.8}, clear=0.10, show=show, sparkle=0.45, size=1.25)
    air.fluff(fx, [(262, 0.0), (279, 1.0), (389, 1.0), (402, 0.0)], sparkle=0.4)                    # in the street one sees flakes, not dust
    air.lamp_glitter(fx)
    air.bulb_glitter(fx, near=45.0)                                                     # colour only where bulbs are; no confetti before f1889 (00)
    air.steam(fx)
    fx.chimneys(most=60)
    fx.train_steam()
    fx.lens_wipe(201, 208, peak=205, warm=1, engine=True)                                  # 00: cool white, blue in the shade, warm only on the side of the firebox, the lens free by f213
    if objs.get("CHR_marmalade") is not None:
        fx.hat_snow(objs["CHR_marmalade"])                                          # it falls on f577, in the next shot
    fx.steps()
    fx.finish()
    fx.cue(1, "flake_shimmer", fx.cam.at(1, 0.4, 0.5, 1.07), 0.4, until=72)
    fx.cue(66, "cloud_rush", tuple(fx.cam(80).translation), 0.6, until=97)
    fx.cue(97, "reveal", tuple(fx.cam(97).translation), 1.0)
    fx.cue(200, "steam_wipe", tuple(fx.cam(206).translation), 0.9, until=222)
