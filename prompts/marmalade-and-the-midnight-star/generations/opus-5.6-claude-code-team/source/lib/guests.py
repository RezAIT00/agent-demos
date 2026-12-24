"""10. The rest of the village on the square in SH100 and SH110 (the colour round, 22 Dec): everybody who has come out of the houses when the star is back. The same people in the same places in both shots.

    spots()         [(x, y, deg, r)]: free places round the tree (plain numpy, no Blender). Kept free: the 33 of stage.SQUARE_SPOTS and their ways, the lane, the drift, the lens of SH110, 05's stalls and benches
    street()        [(x, y)]: lanes in Main Street, for SH100
    come(C)         SH100: they stand in awe, the wave goes through, they jump, and the outer ones run in
    watch(C)        SH110: heads after him, duck, silence, joy
    lake(C) SH040, gather(C) SH050, roofs(C) SH130, valley(C) SH150
    first_look(C)   SH010 f85 to 283: the valley from above, not behind ready()
    evening(C)      SH010 from f360 on, when the lens comes out of the street: soft colours left and right of Marmalade, never behind him and gone from the picture before SH020
Every one is an instance of one of a few light villagers who act round the origin (Cast.far). Look: python lib/guests.py OUT.jpg"""
import json
import math
import os
from functools import lru_cache
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
WHO = (("CRD_04", "teal"), ("CRD_12", "raspberry"), ("CRD_18", "blue"), ("CRD_02", "mustard"), ("CRD_10", "plum"), ("CRD_19", "mint"), ("CRD_24", "coral"), ("CRD_15", "royal"), ("CRD_13", "rose"), ("CRD_06", "pistachio"))


def ready():
    """00, 22 Dec 18:55: no more people before 04's light version exists."""
    from core import assets
    from lib.ensemble import LIGHT
    return bool(os.environ.get("FILM_GUESTS")) or all(assets.built_path(aid, LIGHT).exists() for aid, _ in WHO)      # FILM_GUESTS=1: to try it in a build of my own (--modules)


A2 = lambda p: np.asarray(p, float)[:2]


@lru_cache(None)
def spots(room=1.05):
    from lib import stage
    feet = json.loads((ROOT / "assets/05/feet.json").read_text())["feet"]
    taken = [p for p in stage.SQUARE_SPOTS.values()] + [stage.slide_spot(k) for k in stage.SQUARE_SPOTS] + list(stage.SLIDE_START.values()) + list(stage.LANE_BACK.values())
    out, n = [], 0
    for r in (10.3, 11.5, 12.8, 14.1, 15.4, 16.7):
        m = int(2 * math.pi * r / 1.55)
        for i in range(m):
            n += 1
            j = lambda k: (n * k) % 1.0 - 0.5                   # an even, repeatable scatter
            deg = 360.0 * (i + 0.9 * j(0.618034)) / m - 180.0
            q = r + 1.1 * j(0.754878)
            x, y = q * math.sin(math.radians(deg)), -q * math.cos(math.radians(deg))
            if j(0.569840) > 0.14:                              # groups and gaps, no wallpaper
                continue
            if 2.0 < x < 11.7 and y < -6.0:                     # the lane, the flight, the pile, the lens behind it, all who run in
                continue
            if -7.5 < x < 5.5 and y < -8.0:                     # the two rings, Pip, the penguins, the way of the lens in SH120's first bar
                continue
            if x > 7.0 and -8.0 < y < 9.0 and q < 13.5:         # SH110 f2095-2125: the lens comes down here to the height of a face
                continue
            if any(math.hypot(x - u, y - v) < 1.0 for u, v in taken):
                continue
            if any(math.hypot(x - f["x"], y - f["y"]) < (f.get("radius") or 0.62 * f.get("w", 1.0)) + 0.55 for f in feet):
                continue
            if any(math.hypot(x - u, y - v) < room for u, v, _, _ in out):
                continue
            out.append((round(x, 2), round(y, 2), round(deg, 1), round(q, 2)))
    return out


@lru_cache(None)
def street():
    out = []
    for i in range(38):
        y = -25.5 - 1.55 * i + 0.5 * math.sin(i * 2.3)
        out.append((round((-2.5, 1.1, 2.6, -0.9)[i % 4] + 0.35 * math.sin(i * 1.7), 2), round(y, 2)))
    return out


def yaw_in(x, y, off=0.0):
    """Degrees, for an instance: its source looks south (0), it shall look at the tree."""
    return math.degrees(math.atan2(-x, y)) + off


# ================================================================== the sources
def _person(C, n, tag, place=(0.0, 0.0), **kw):
    aid, colour = WHO[n % len(WHO)]
    k = C.clone(aid, f"{tag}{n}", dye=colour, light=True)
    return k, C.actor(k, place, 0.0, energy=1.3, detail=0, **kw)


def _spread(places, sources, off=lambda i: 11.0 * math.sin(i * 2.7), yaw=yaw_in):
    """Who stands where: neighbours never come from the same source. yaw(x, y, off): where the front of an instance points, in degrees."""
    out = [[] for _ in range(sources)]
    last = []
    for i, (x, y) in enumerate(places):
        near = [s for u, v, s in last if math.hypot(x - u, y - v) < 3.2]
        s = min(range(sources), key=lambda q: (near.count(q), len(out[q]), (q * 7 + i) % sources))
        out[s].append((x, y, yaw(x, y, off(i))))
        last.append((x, y, s))
    return out


def come(C):
    """SH100. The lens sees the ground from about f1868 on, from 60 m, and flies back to 280 m: only outlines, colour and jumping count. The wave comes past r 10 to 17 on about f1893 to 1896, past the street until f1925."""
    from core import world as W
    from lib import ensemble as en, motion as mo, stage
    P = spots()
    inner, outer = [p[:2] for p in P if p[3] < 14.6], [p for p in P if p[3] >= 14.6]
    joy = ("cheer", "hops", "cheer", "wave", "clap")

    def one(n, tag, r, run=0.0, start=0):
        k, a = _person(C, n, tag)
        g = stage.light_frame(0.0, r) + 1.5 * (n % 3)
        a.pose(a.f0, ("awe", "clasp", "relaxed")[n % 3])
        a.mood(a.f0, "awe")
        a.look(a.f0, (0.0, -r, 24.0), head=0.7)
        a.tweak(a.f0, {"torso": (-12, 0, 0)}, 1, "float")
        a.pose(1846 + 5 * (n % 5), mo.POSES["shade"] if n % 2 else mo.mirror(mo.POSES["shade"]), 7, "pop")
        a.pose(g, "blown", 2.5, "snap")
        a.mood(g + 6, "delighted")
        t = g + 9 + 2.3 * (n % 4)
        a.tweak(t, {"torso": (-6, 0, 0), "arms": (12, 116, 0), "elbows": 10}, 4, "pop")
        if run:                                                 # arms up, towards the tree, then they jump there
            f1 = t + 3 + run / 0.17
            en.go(a, t + 3, f1, lambda f: (0.0, -run * float(np.clip((f - t - 4) / (f1 - t - 5), 0, 1))), gait="run", cycle=11 + n % 3, face=0.0, end="stand", arms=0.3)
            t = f1
        f, m = t + 2, n
        while f < C.last - 6:
            d = 34 + (n * 13 + m * 7) % 22
            what = joy[m % 5]
            en.act(a, what, f, min(f + d, C.last + 2), **({"height": 0.20} if what == "hops" else {"hop": 0.20} if what == "cheer" else {}))
            f, m = f + d + 3, m + 1
        return k
    for n, L in enumerate(_spread(inner, 5)):
        C.far([one(n, "gi", 12.5)], L, tag=f"gi{n}")
    # the outer ring starts 4 m farther out, at the doors, and runs in
    away = [(x * (r + 4.0) / r, y * (r + 4.0) / r) for x, y, _, r in outer]
    for n, L in enumerate(_spread(away, 4, off=lambda i: 0.0)):
        C.far([one(n + 5, "go", 19.0, run=4.0)], L, tag=f"go{n}")
    for n, L in enumerate(_spread(street(), 4, off=lambda i: 0.0)):
        C.far([one(n + 2, "gs", 32.0 + 12 * n, run=9.0 + n)], [(x, y, 180.0) for x, y, _ in L], tag=f"gs{n}")


def watch(C):
    """SH110. They are what the ride flies over (f2040-2110, lens 5 to 10 m high) and what fills the square behind the pile (f2137-2208, 15 to 40 m away). Same clock as everybody() in shots/SH110/ensemble.py."""
    from lib import ensemble as en, hero_path as hp
    from lib import stage
    joy = ("cheer", "laugh", "hops", "clap", "wave")
    P = [p[:2] for p in spots() if not stage.in_gap(p[0], p[1], 0.35)]      # behind the hole in the snow nobody
    for n, L in enumerate(_spread(P, 9)):
        k, a = _person(C, n, "gw")
        ph = (n * 0.618) % 1.0
        high = lambda f: hp.head(max(C.first, min(C.last, f - 3)), "SH110")[2]
        a.pose(a.f0, ("awe", "clasp", "relaxed")[n % 3])
        a.mood(a.f0, "delighted")
        a.look(a.f0, lambda f: (0.0, -7.5, float(high(f))), head=0.7)
        a.tweak(a.f0, {"torso": (-9, 0, 0)}, 1, "float")
        f, m = 2019 + 9 * ph, n
        while f < 2118:                                         # he rides past: they jump and wave
            d = 24 + (n * 11 + m * 5) % 18
            en.act(a, joy[m % 5], f, min(f + d, 2126), **({"hop": 0.16} if m % 5 == 0 else {}))
            f, m = f + d + 4, m + 1
        s = 2131 + 9 * ph
        a.tweak(s, {"arms": (60, 40, 0), "elbows": 60, "grips": 0.0, "torso": (-14, 0, 0), "shoulders": (4, 12, 0)}, 4, "snap")
        a.mood(s, "startled", move=3)
        a.look(s + 6, (0.0, -8.0, 0.9), head=0.7, move=6)
        q = 2162 + 5 * ph
        a.tweak(q, {"arms": (22, -16, 0), "elbows": 60, "grips": 0.5, "torso": (16, 0, 0), "shoulders": (8, -4, 0)}, 7, "soft")
        a.mood(q, dict(wide=0.4, brow_up=1.0, brow_sad=0.3, mouth_o=0.06, cheek_puff=0.3), move=5)
        t = 2181 + 6 * ph
        a.mood(t, "delighted", move=3)
        en.act(a, ("cheer", "hops", "cheer")[n % 3], t + 1, a.last + 2, **({"hop": 0.16} if n % 3 != 1 else {"height": 0.16}))
        C.far([k], L, tag=f"gw{n}")


def _free(C, places, room=0.9):
    """Without the places that somebody of the shot itself comes too near to, on any frame."""
    F = range(C.first, C.last + 1, 4)
    T = [np.array([a.base[a.i(f)][:2] for f in F]) for a in C.actors if getattr(a, "on", None) is None]
    return [p for p in places if all(np.min(np.hypot(t[:, 0] - p[0], t[:, 1] - p[1])) > room for t in T)]


def _shoulders(C, n, child, tag, look):
    """A grown-up with a child on the shoulders: (names). The child points, waves and bounces."""
    from lib import ensemble as en
    k, a = _person(C, n, tag)
    a.pose(a.f0, {"torso": (-8, 0, 0), "head": (-8, 0, 0), "arms": (36, 58, 0), "elbows": 108})
    a.look(a.f0, look, head=0.6)
    a.mood(a.f0, "delighted")
    en.sway(a, None, None, every=70, size=0.8)
    C.bake(a)
    j = a.B["upper_arm.L"]["rest"][:3, 3]
    name = C.clone(child[0], f"{tag}{n}c", dye=child[1], light=True)
    m = C.rider(name, en.Platform.of_bone(a, "chest"), seat=(0.0, float(j[1]) + 0.10, float(j[2]) + 0.07 * a.h), energy=1.5, detail=0)
    m.pose(m.f0, {"torso": (-8, 0, 0), "head": (-10, 0, 0), "arms": (20, 100, 0), "elbows": 14})
    en.sit(m)
    m.mood(m.f0, "delighted")
    m.look(m.f0, m.on.local(look) if callable(look) or np.ndim(look) else look, head=0.6)
    m.add("arms", lambda f: (10 * math.sin(f / 4.1), 14 * math.sin(f / 5.3), 0))
    return [k, name]


# ================================================================== SH010, the first look over the valley
LOOK = (70, 290)               # they live from the clouds (f85) until the lens is through the gate; hidden after that


def _tiny(C, aid, colour, tag, place, yaw=0.0, detail=0, **kw):
    """Somebody who is 6 to 60 pixels tall. The light version of 04 when it exists; until then the usual one without hairs."""
    from core import assets
    from lib.ensemble import LIGHT
    light = assets.built_path(aid, LIGHT).exists()
    k = C.clone(aid, tag, dye=colour, light=light, fur=light)
    a = C.actor(k, place, yaw, first=LOOK[0], last=LOOK[1], detail=detail, **kw)
    a.rigname = C.o[k].name
    C.show(k, None, LOOK[1])
    return a


def _lantern(C, a, tag, side="R", low=0.20, r=0.10, lamp=0.0):
    """A warm point that wanders along with somebody's paw (a = an actor) or on a path (a = function of the frame). lamp: watts of a real light in it, so that the coat and the ice around it glow."""
    import bmesh
    import bpy
    me = bpy.data.meshes.new(f"L10_lantern_{tag}")
    b = bmesh.new()
    bmesh.ops.create_icosphere(b, subdivisions=2, radius=r)
    b.to_mesh(me)
    b.free()
    m = bpy.data.materials.get("L10_lantern")
    if m is None:
        m = bpy.data.materials.new("L10_lantern")
        m.use_nodes = True
        t = m.node_tree
        t.nodes.clear()
        e, o = t.nodes.new("ShaderNodeEmission"), t.nodes.new("ShaderNodeOutputMaterial")
        e.inputs["Color"].default_value, e.inputs["Strength"].default_value = (1.0, 0.52, 0.16, 1.0), 40.0
        t.links.new(e.outputs[0], o.inputs["Surface"])
        m.cycles.emission_sampling = "NONE"                    # it is seen, it lights nothing: no noise
    me.materials.append(m)
    ob = bpy.data.objects.new(me.name, me)
    ob.visible_diffuse = ob.visible_shadow = False
    C.scene.collection.objects.link(ob)

    both = [ob]
    if lamp:
        d = bpy.data.lights.new(me.name, "POINT")
        d.energy, d.color, d.shadow_soft_size = lamp, (1.0, 0.62, 0.30), r
        both.append(bpy.data.objects.new(me.name + "_lamp", d))
        C.scene.collection.objects.link(both[1])

    def go():
        g = a if callable(a) else a.where(f"grip.{side}")
        way = np.array([g(f) for f in range(LOOK[0], LOOK[1] + 1)]) - (0, 0, low)
        for q in both:
            C.level(q, LOOK[0], way)
            C.show(q, None, LOOK[1])
    C.later(go)


TURQUOISE = "#17C6D0"


def _valley_light(C, people, also=()):
    """On the dark lake a coat is only a black stroke (10cc). Two suns that nobody but these people receives: a warm one from the side of the lens, so that red, yellow, white and turquoise read from 100 m, and a golden edge from
    the village. Names L10_valley_front and L10_valley_edge; the numbers are 08's to change. also: skaters
    who are far away and dark at f245 to 254 and come near later; the light has faded when they reach the lens."""
    import bpy
    from mathutils import Vector
    col = bpy.data.collections.new("L10_valley_people")
    for rig in [bpy.data.objects[a.rigname] for a in people] + [C.o[k] for k in also if k in C.o]:
        for o in rig.children_recursive:
            if o.type in {"MESH", "CURVES"} and o.name not in col.objects:
                col.objects.link(o)
    for name, colour, strength, at in (("front", (1.0, 0.86, 0.70), 2.6, (-3.0, -10.0, 6.5)), ("edge", (1.0, 0.66, 0.30), 2.2, (2.0, 10.0, 4.0))):
        d = bpy.data.lights.new(f"L10_valley_{name}", "SUN")
        d.energy, d.color, d.angle, d.use_shadow = strength, colour, math.radians(12), False      # no shadows: the viaduct and the firs stand between
        ob = bpy.data.objects.new(d.name, d)
        ob.rotation_euler = (-Vector(at)).to_track_quat("-Z", "Y").to_euler()
        ob.light_linking.receiver_collection = col
        ob.visible_glossy = False
        for f, k in ((252, 1.0), (264, 0.0)):
            d.energy = strength * k
            d.keyframe_insert("energy", frame=f)
        C.scene.collection.objects.link(ob)
        C.later(lambda ob=ob: C.show(ob, None, LOOK[1]))


def first_look(C):
    """SH010 f85 to 199 (from 200 m down to 60 m away, over the train) and f208 to 283 (low over the lake into the gate). From up there only colour and rhythm read (00): a chain of nine hand in hand in an S over the ice, in red, yellow,
    white and turquoise, scarves flying, the first one with a small lantern; three pairs in the same coats; a sledge on the western slope, three lanterns on the shore, a family who waves at the train. Everything moves evenly all the
    time; nobody is nearer than 7 m to the way of the lens (x -3 to 1), nobody appears or vanishes while in the picture."""
    from core import allow, world as W
    from lib import ensemble as en, stage
    ice = W.ICE_Z
    all_ = []

    def skater(aid, colour, tag, way, **kw):
        mood, energy, detail = kw.pop("mood", "delighted"), kw.pop("energy", 1.2), kw.pop("detail", 0)
        a = _tiny(C, aid, colour, f"v{tag}", way(LOOK[0]), energy=energy, detail=detail)
        en.skate(a, a.f0, a.f1, way, **kw)
        a.mood(a.f0, mood)
        all_.append(a)
        return a
    f0 = LOOK[0]
    # the chain: an S that runs from west to east through the middle of the lake. Table of the length of the curve -> place
    gx = np.linspace(-40.0, 40.0, 1601)
    gy = -115.5 + 2.6 * np.sin(2 * math.pi * gx / 11.5)
    gs = np.concatenate([[0.0], np.cumsum(np.hypot(np.diff(gx), np.diff(gy)))])
    s0 = float(np.interp(-0.5, gx, gs))                          # the first one on f0
    along = lambda f, i: s0 + 0.125 * (f - f0) - 0.95 * i
    at = lambda s: (float(np.interp(s, gs, gx)), float(np.interp(s, gs, gy)))
    chain = (("CRD_15", "berry"), ("CRD_06", "mustard"), ("CRD_12", "cream"), ("CRD_08", TURQUOISE), ("CRD_18", "berry"), ("CRD_02", "mustard"), ("CRD_16", "cream"), ("CRD_24", TURQUOISE), ("CRD_20", "berry"))
    nine = [skater(k, c, f"a{i}", lambda f, i=i: at(along(f, i)), push=24, phase=0.22 * i, arms="free", detail=1) for i, (k, c) in enumerate(chain)]
    for i, a in enumerate(nine):
        for q, j in (("R", i - 0.5), ("L", i + 0.5)):
            if 0 < j < len(nine) - 1:
                a.paw(q, a.f0, at=lambda f, j=j: (*at(along(f, j)), ice + 0.58), space="world", move=1)
        a.tweak(a.f0, {"torso": (4, 0, 0)}, 1, "float")
        a.wind(a.f0, a.f1, (-5.0, 0.0, 0.6))                    # the scarves fly out behind them
    nine[0].paw("R", nine[0].f0, at=(0.55, 0.70, 0.35), space="chest", move=1)
    _lantern(C, nine[0], "a", low=0.16, r=0.14, lamp=60.0)
    nine[-1].add("arm.L", np.stack([0 * nine[-1].F, 70 + 22 * np.sin(nine[-1].F / 3.5), 0 * nine[-1].F], 1))      # the last and smallest one waves
    ring = lambda cx, cy, rx, ry, v, start=0.0, back=0.0: (lambda f: (cx + rx * math.cos(start + (v * (f - f0) - back) / rx), cy + ry * math.sin(start + (v * (f - f0) - back) / rx)))
    # two pairs turn round each other, both paws joined: big ones in the west, children further out
    for tag, (cx, cy), who, wide, beat, high in (("b", (-9.5, -121.0), (("CRD_05", "berry"), ("CRD_19", "cream")), 0.50, 14.0, 0.72), ("c", (-18.0, -112.5), (("CRD_21", "mustard"), ("CRD_13", TURQUOISE)), 0.40, 8.0, 0.36)):
        for i, (k, c) in enumerate(who):
            mid = ring(cx, cy, 2.4, 1.6, 0.045, 1.0)
            turn = lambda f, i=i, mid=mid, wide=wide, beat=beat: (mid(f)[0] + wide * math.cos(f / beat + math.pi * i), mid(f)[1] + wide * math.sin(f / beat + math.pi * i))
            a = skater(k, c, f"{tag}{i}", turn, push=28, phase=0.5 * i, arms="free", face=lambda f, i=i, beat=beat: math.degrees(f / beat + math.pi * i) - 90.0, detail=1)
            for q in "LR":
                a.paw(q, a.f0, at=lambda f, q=q, i=i, mid=mid, beat=beat, high=high: (*(A2(mid(f)) + 0.18 * (1 if (q == "L") == (i == 0) else -1) * A2((-math.sin(f / beat), math.cos(f / beat)))), ice + high), space="world", move=1)
    # the old couple, arm in arm, an oval in the east
    for i, (k, c) in enumerate((("CRD_01", "cream"), ("CRD_08", "berry"))):
        q = 0.27 * (1 - 2 * i)
        skater(k, c, f"d{i}", ring(20.0, -127.0, 4.6 + q, 3.2 + q, 0.080 * (4.6 + q) / 4.6, 2.2), push=34, arms="back", mood="content", energy=0.9)
    # ---- a sledge down the western slope, at an even pace; it runs out on the shore while the steam covers the lens
    P0, P1 = np.array((-51.0, -88.5)), np.array((-33.5, -113.5))
    d = (P1 - P0) / np.linalg.norm(P1 - P0)
    v, stop = 0.225, float(np.linalg.norm(P1 - P0))
    dist = lambda f: v * (f - 80) if f < 185 else v * 105 + (stop - v * 105) * math.tanh(v * (f - 185) / (stop - v * 105))
    way = lambda f: P0 + d * dist(f) + np.array((-d[1], d[0])) * 0.8 * math.sin(dist(f) / 6.0)

    def pose(f):
        p, a, b = way(f), way(f - 1.0), way(f + 1.0)
        h = b - a
        if np.linalg.norm(h) < 1e-3:
            h = d * 1e-3
        z = float(W.ground_z(*p))
        slope = (float(W.ground_z(*(p + 0.6 * d))) - float(W.ground_z(*(p - 0.6 * d)))) / 1.2
        return stage.Frame(np.array((*p, z + 0.02)), math.atan2(h[0], -h[1]), math.atan(slope), 0.0)
    P = en.Platform.of_frames(C.first, C.last, pose)
    if C.prop("PRP_sledge") is not None:
        ob = C.copy_prop("PRP_sledge", "v")
        C.matrices(ob, C.first, P.span(C.first, C.last - C.first + 2))
        C.show(ob, None, LOOK[1])
    for i, (k, c, y) in enumerate((("CRD_10", "mustard", -0.16), ("CRD_14", "berry", 0.20))):
        a = _tiny(C, k, c, f"vf{i}", (0, y, 0.21), energy=1.4)
        a.on, a.has_ground = P, False
        a.ground = lambda x, y: np.full(np.shape(x), 0.21) if np.ndim(x) else 0.21
        en.sit(a)
        a.mood(a.f0, "delighted")
        a.tweak(a.f0, {"arms": (20, 100 - 60 * i, 0), "elbows": 16 + 40 * i, "torso": (-10, 0, 0)}, 1, "float")
        a.add("arms", lambda f, i=i: (12 * math.sin(f / 4.0 + i), 10 * math.sin(f / 5.0), 0))
        all_.append(a)
    # ---- three lanterns wander home along the shore
    shore = lambda deg, r: (r * math.sin(math.radians(deg)), W.LAKE[1] + r * math.cos(math.radians(deg)))
    for i, (k, c, deg, r, v) in enumerate((("CRD_19", "berry", -64.0, 38.2, 0.034), ("CRD_03", "mustard", -66.0, 38.0, 0.034), ("CRD_01", TURQUOISE, 57.0, 38.0, -0.030))):
        w = lambda f, deg=deg, r=r, v=v: shore(deg + math.degrees(v * (f - f0) / r), r)
        a = _tiny(C, k, c, f"vg{i}", w(f0), energy=0.9)
        en.go(a, a.f0, a.f1, w, gait="walk", cycle=(28, 19, 26)[i], start="moving", end="moving", arms={"L": 0.8, "R": 0.0})
        a.mood(a.f0, "content")
        a.paw("R", a.f0, at=(0.35, 0.72, 0.0), space="chest", move=1)
        _lantern(C, a, f"{i}")
        all_.append(a)
    # ---- and a family on the snow above the rails: the train!
    for i, (k, c, x, y, what) in enumerate((("CRD_05", "berry", -46.6, -139.4, "wave"), ("CRD_07", "mustard", -45.7, -139.9, "hops"), ("CRD_22", "cream", -44.9, -139.2, "cheer"), ("CRD_15", TURQUOISE, -43.9, -138.6, "wave"))):
        a = _tiny(C, k, c, f"vh{i}", (x, y), math.degrees(W.yaw_to((x, y), (-40.0, -172.0))), energy=1.3)
        loco = lambda f: stage.train_point("car1", f, z=2.0)
        a.look(a.f0, loco, head=0.7)
        a.mood(a.f0, "delighted")
        en.act(a, what, a.f0 + 3 * i, a.f1, **({"height": 0.2} if what == "hops" else {"hop": 0.16} if what == "cheer" else {}))
        a.wave("LR"[i % 2], a.f0 + 4 * i, a.f1, every=8 + i, height=1.35)
        all_.append(a)
    _valley_light(C, all_, ("CRD_24", "CHR_fergus"))
    for a in all_:
        for q in ("overlap", "foot_slide", "foot_float"):
            allow.add(q, LOOK[0], LOOK[1], "seen from 30 to 200 m, on skates, on a sledge or in a round dance", who=a.rigname)


# ================================================================== SH030, the last lamp
def pavement(C):
    """SH030. The street opens beside the bakery (f779 to 816): behind it, 13 to 26 m from the lens, people on their way home stop for the lamp that comes on at f785 and cheer it, half a second after the tap."""
    from lib import ensemble as en
    lamp = (-3.2, -34.0)
    P = [(-13.6, -34.6), (-14.4, -35.0), (-16.4, -35.6), (-18.6, -36.2), (-19.4, -36.0), (-21.6, -36.8), (-24.0, -37.6)]      # the gap between SWEETS and the bakery is 2.2 m wide
    to = lambda x, y, o=0.0: math.degrees(math.atan2(lamp[0] - x, y - lamp[1])) + o
    for n, L in enumerate(_spread(P, 4, yaw=to)):
        k, a = _person(C, (5, 8, 7, 4)[n], "pa")
        a.mood(a.f0, "content")
        a.look(a.f0, (0.0, -12.0, 2.2), head=0.6)
        a.pose(a.f0, ("clasp", "relaxed", "hug_self", "relaxed")[n])
        a.mood(787 + 2 * n, "delighted", move=3)
        en.act(a, ("clap", "hops", "wave", "cheer")[n], 789 + 3 * n, C.last + 2, **({"height": 0.18} if n == 1 else {"hop": 0.14} if n == 3 else {}))
        C.far([k], L, tag=f"pa{n}")


# ================================================================== SH040, the lake
def lake(C):
    """SH040. The lens glides low over the ice from the south and looks at the gate. On the shore under the gate families watch: a child on shoulders, some with cold paws; they clap at Fergus' bow (f913), hold their breath
    when Marmalade windmills and cheer the conga (f961). Far out two chains of four hold hands, two pairs dance, two children race. Nobody nearer than 12 m to the lens."""
    from lib import ensemble as en, stage
    spin = stage.FERGUS_SPIN
    to_spin = lambda x, y, o=0.0: math.degrees(math.atan2(spin[0] - x, y - spin[1])) + o
    P = [(-6.7, -109.6), (-5.9, -110.0), (-15.6, -112.2), (-16.4, -111.6), (4.4, -108.4), (5.2, -108.0), (11.4, -110.8), (15.6, -113.2), (16.3, -112.6),      # on the ice
         (-7.2, -100.6), (-6.4, -100.2), (-13.6, -102.0), (-14.4, -101.6), (6.6, -100.7), (7.4, -100.2), (12.0, -101.0), (12.8, -101.4), (17.0, -103.0), (17.8, -102.6)]      # up on the shore
    here = (0.0, -20.0, 0.6)                                    # the show, 20 m in front of everybody
    for n, L in enumerate(_spread(_free(C, P, 1.0), 5, off=lambda i: 9.0 * math.sin(i * 2.7), yaw=to_spin)):
        if n == 4:                                              # the fifth is a grown-up with a child up there
            C.far(_shoulders(C, 1, ("CRD_13", "rose"), "la", here), L, tag="la4")
            continue
        k, a = _person(C, (0, 5, 7, 4)[n], "la")
        a.pose(a.f0, ("clasp", "relaxed", "hug_self", "hands_back")[n])
        a.look(a.f0, here, head=0.5)
        a.mood(a.f0, ("content", "delighted")[n % 2])
        en.act(a, ("cold", "sway", "cold", "wave")[n], C.first, 868 + 7 * n)
        a.mood(874 + 2 * n, "awe")
        en.act(a, "clap", 914 + 3 * n, 938 + 3 * n)
        a.mood(941 + 2 * n, dict(wide=0.6, brow_up=1.0, mouth_o=0.5))
        a.tweak(941 + 2 * n, {"torso": (12, 0, 0), "arms": (52, -8, 0), "elbows": 112}, 6, "pop")
        a.mood(959 + 2 * n, "delighted")
        en.act(a, ("cheer", "hops", "laugh", "cheer")[n], 960 + 3 * n, C.last + 2, **({"hop": 0.16} if n in (0, 3) else {"height": 0.16} if n == 1 else {}))
        C.far([k], L, tag=f"la{n}")
    # two chains, hand in hand: the first one leads them through long curves
    v, gap = 0.10, 0.74
    s_of = lambda f, i: v * (f - C.first) - gap * i
    way = lambda s: (0.9 * math.sin(s / 3.1), -s)
    names, who = [], []
    for i, n in enumerate((2, 9, 3, 8)):
        k = C.clone(WHO[n][0], f"lb{n}", dye=WHO[n][1], light=True)
        a = C.actor(k, way(s_of(C.first, i)), 0.0, energy=1.3, detail=0)
        en.skate(a, a.f0, a.f1, lambda f, i=i: way(s_of(f, i)), push=24, phase=0.25 * i, arms="free", ground=False)
        a.mood(a.f0, ("grin", "delighted", "delighted", "startled")[i])
        a.look(a.f0, lambda f, i=i: (*way(s_of(f, i) + (2.0 if i % 2 else -1.4)), 0.8), head=0.5)
        names.append(k)
        who.append(a)
    for i, a in enumerate(who):
        for s, j in (("R", i - 0.5), ("L", i + 0.5)):
            if 0 < j < 3:
                a.paw(s, a.f0, at=lambda f, j=j: (*way(s_of(f, j)), 0.46), space="world", move=1)
    C.far(names, [(18.0, -118.6, -84.0), (-16.6, -105.6, 88.0)], tag="lb")
    # two pairs who dance on skates
    names = [C.clone(WHO[n][0], f"lc{n}", dye=WHO[n][1], light=True) for n in (6, 0)]
    a, b = C.couple(*names, lambda f: (0.7 * math.sin(f / 31.0), 0.5 * math.cos(f / 31.0)), 200.0, 30.0, 140, 817, open=24.0)
    a.mood(a.f0, "content")
    b.mood(b.f0, "delighted")
    C.far(names, [(10.2, -104.9, 40.0), (-19.6, -121.8, 200.0)], tag="lc")
    # two children race round a snowman's place
    names = []
    for i, n in enumerate((8, 4)):
        k = C.clone(WHO[n][0], f"ld{n}", dye=("teal", "raspberry")[i], light=True)
        oval = lambda f, i=i: (3.4 * math.cos((f - 817) * 0.040 - 0.42 * i), 1.7 * math.sin((f - 817) * 0.040 - 0.42 * i))
        a = C.actor(k, oval(C.first), energy=1.5, detail=0)
        en.skate(a, a.f0, a.f1, oval, push=13, phase=0.4 * i, bend=26, arms="swing", ground=False)
        a.mood(a.f0, ("determined", "delighted")[i])
        names.append(k)
    C.far(names, [(-8.4, -105.0, 10.0), (14.6, -106.6, 60.0)], tag="ld")


# ================================================================== SH050, the great tree
def gather(C):
    """SH050. The lens stands south of the tree and looks north until it rises (f1045 to 1056). Behind the 24 of the shot the rest of the village arrives in three waves, families hand in hand, a child on shoulders;
    then they look up to the star, one points, small clouds of breath are 07's. f1137: the flinch goes through all of them."""
    from lib import ensemble as en
    P = [p for p in _free(C, spots(), 1.0) if p[1] > -9.0]
    L = _spread([p[:2] for p in P], 8, off=lambda i: 9.0 * math.sin(i * 2.7))
    star = (0.0, -13.5, 24.0)
    C.far(_shoulders(C, 1, ("CRD_13", "mustard"), "ha", star), L[7], tag="ha7")
    for n in range(7):
        k, a = _person(C, (0, 2, 3, 5, 7, 8, 9)[n], "ha")
        run = (0.0, 2.6, 3.4, 0.0, 4.2, 3.0, 0.0)[n]
        a.pose(a.f0, ("awe", "relaxed", "relaxed", "clasp", "relaxed", "relaxed", "hands_back")[n])
        a.mood(a.f0, "delighted")
        a.look(a.f0, star, head=0.6)
        if run:                                                 # still on the way when the shot begins
            f1 = 1012 + 9 * n
            v = 0.052 if n != 5 else 0.075
            y = lambda f, run=run, f1=f1, v=v: (0.0, min(run, v * max(0.0, f1 - f)))
            en.go(a, a.f0, f1, y, gait="run" if n == 5 else "walk", cycle=(24, 22, 26, 24, 23, 13, 24)[n], face=0.0, start="moving", end="stand", arms=0.8)
        t = 1026 + 7 * n
        en.act(a, ("point", "wave", "cheer", "sway", "point", "hops", "clap")[n], t, t + 46, **({"height": 0.18} if n == 5 else {"hop": 0.16} if n == 2 else {}))
        en.act(a, ("sway", "clap", "sway", "cold", "sway", "clap", "sway")[n], t + 52, 1132)
        a.mood(1137 + n % 3, "startled", move=3)
        a.tweak(1138 + n % 3, {"torso": (-10, 0, 0), "shoulders": (4, 14, 0), "arms": (40, 6, 0), "elbows": 70}, 4, "snap")
        a.mood(1147 + n % 4, "worried", move=6)
        C.far([k], L[n], tag=f"ha{n}")


# ================================================================== SH130, over the roofs
def roofs(C):
    """SH130. Small figures on ridges and in gardens where the lens sees them best while it flies past: they wave with both arms, hop, a family at a chimney. (frame, u, v): places in the picture; found with rays, so they follow
    the camera of 08. The six of the shot itself come first, so nobody stands on top of them."""
    from core import world as W
    from lib import ensemble as en, stage
    seen = ((2501, 0.62, 0.24), (2509, 0.16, 0.22), (2515, 0.52, 0.16), (2523, 0.72, 0.20), (2529, 0.34, 0.18), (2537, 0.18, 0.24), (2541, 0.66, 0.16), (2549, 0.80, 0.22), (2553, 0.24, 0.16), (2561, 0.40, 0.20),
            (2566, 0.78, 0.18), (2574, 0.20, 0.20), (2582, 0.70, 0.14), (2596, 0.16, 0.16), (2608, 0.84, 0.16))
    taken = [tuple(a.base[a.i(C.first)][:2]) for a in C.actors if getattr(a, "on", None) is None]
    P = []
    for f, u, v in seen:
        hit = en.seen_place(C, f, u, v)
        if hit is None:
            continue
        x, y, z = en.rooftop(hit[0], hit[1], 2.2)
        if any(math.hypot(x - p, y - q) < 1.6 for p, q in taken) or math.hypot(x, y) < 8.5:
            continue
        s = stage.sleigh(f).pos
        if np.linalg.norm(np.asarray(s) - (x, y, z)) < 7.0 or np.linalg.norm(np.asarray(C.lens(f)) - (x, y, z)) < 10.0:
            continue
        taken.append((x, y))
        P.append((x, y, math.degrees(W.yaw_to((x, y), s)), z, f))
    print(f"   guests on roofs: {[tuple(round(float(q), 1) for q in p[:4]) for p in P]}")
    up = (0.0, -9.0, 6.0)
    L = [P[i::4] for i in range(4)]
    for n in range(4):
        if not L[n]:
            continue
        at = [(x, y, yaw, z) for x, y, yaw, z, _ in L[n]]
        if n == 3:
            C.far(_shoulders(C, 1, ("CRD_13", "mustard"), "ra", up), at, tag="ra3")
            continue
        k, a = _person(C, (2, 3, 8)[n], "ra")
        a.mood(a.f0, "delighted")
        a.look(a.f0, up, head=0.7)
        en.act(a, ("cheer", "hops", "wave")[n], C.first, C.last + 2, **({"hop": 0.18}, {"height": 0.20}, {})[n])
        if n == 1:
            a.wave("L", C.first, C.last, every=8, height=1.35)
        C.far([k], at, tag=f"ra{n}")


# ================================================================== SH150, the valley from above
def valley(C):
    """SH150. The lens leaves the roof and rises to 280 m: figures become dots of colour, only their moving counts. Pairs still dance round the tree, a family goes home along Main Street, skaters on the lake."""
    from lib import ensemble as en
    P = _free(C, [p[:2] for p in spots()], 1.3)
    pairs = [((2, "royal"), (7, "rose")), ((0, "mint"), (3, "raspberry")), ((5, "plum"), (6, "teal"))]
    for n, who in enumerate(pairs):
        names = [C.clone(WHO[i][0], f"va{n}{q}", dye=c, light=True) for q, (i, c) in enumerate(who)]
        a, b = C.couple(*names, lambda f: (0.0, 0.0), (150.0, 180.0, 120.0)[n], 50.0 * n, 150 + n, 2977 + n, open=20.0)
        a.mood(a.f0, "content")
        b.mood(b.f0, "content")
        C.far(names, [(x, y, 67.0 * i) for i, (x, y) in enumerate(P[n::5])], tag=f"va{n}")
    names = []
    for i, (n, x) in enumerate(((1, 0.45), (8, 0.0), (9, -0.45))):      # home, hand in hand, the child in the middle
        k = C.clone(WHO[n][0], f"vb{n}", dye=("blue", "mustard", "raspberry")[i], light=True)
        a = C.actor(k, (x, 0.0), 0.0, energy=0.9, detail=0)
        en.go(a, a.f0, a.f1, lambda f, x=x: (x, -0.026 * (f - 2977)), gait="walk", cycle=(28, 17, 27)[i], face=0.0, start="moving", end="moving")
        a.mood(a.f0, "content")
        names.append(k)
    C.far(names, [(1.4, -31.0, 0.0), (-1.7, -44.0, 0.0), (1.2, -58.0, 180.0), (-1.2, -73.0, 0.0), (0.8, -88.0, 180.0)], tag="vb")
    v = 0.09
    names = []
    for i, n in enumerate((4, 3, 0)):
        k = C.clone(WHO[n][0], f"vc{n}", dye=("rose", "teal", "mustard")[i], light=True)
        R = 4.4 + 0.5 * i
        oval = lambda f, R=R, i=i: (R * math.cos(v * (f - 2977) / 4.4 + 2.1 * i), R * math.sin(v * (f - 2977) / 4.4 + 2.1 * i))
        a = C.actor(k, oval(C.first), energy=1.2, detail=0)
        en.skate(a, a.f0, a.f1, oval, push=26, phase=0.3 * i, arms="out", ground=False)
        names.append(k)
    C.far(names, [(-7.0, -118.0, 0.0), (9.0, -126.0, 130.0), (-3.0, -136.0, 60.0)], tag="vc")


EVENING = (((-11.2, -9.6, 24.0), (9.4, -10.2, -148.0), (-12.6, 1.6, 80.0), (12.4, -3.4, 200.0)),        # two walk past, arm in arm
           ((-8.6, -11.4, 150.0), (6.4, -9.4, 205.0), (11.6, -7.6, 230.0), (-10.9, -4.6, 110.0)),       # look up at the lights and point
           ((-9.6, -7.4, 200.0), (7.9, -7.9, 120.0), (-13.2, -4.9, 60.0)),                                  # a child who hops
           ((-13.6, -8.4, 100.0), (10.6, -12.4, 250.0)))                                                    # two who chat


def evening(C):
    """SH010 f360 to 480. The focus is on the snowflake: they are spots of colour that move. Behind Marmalade's face (x -6 to 5) nobody."""
    from lib import ensemble as en
    tag = "ge"
    names = []
    for n, x in ((0, 0.24), (4, -0.24)):
        k, a = _person(C, n, tag, (x, 0.0))
        en.go(a, a.f0, a.f1, lambda f, x=x: (x, -0.030 * (f - 425)), gait="walk", cycle=26 + n // 4, face=0.0, start="moving", end="moving")
        a.look(a.f0, (-3.0 * x / 0.24, -2.0, 1.1), head=0.4)
        a.mood(a.f0, "content")
        names.append(k)
    C.far(names, EVENING[0], tag="ge0")
    k, a = _person(C, 5, tag)
    a.pose(a.f0, "awe")
    a.look(a.f0, (0.6, -4.0, 6.0), head=0.8)
    a.mood(a.f0, "awe")
    en.act(a, "point", 384, 420)
    en.act(a, "clap", 432, 470)
    C.far([k], EVENING[1], tag="ge1")
    k, a = _person(C, 8, tag)
    a.mood(a.f0, "delighted")
    a.look(a.f0, (0.5, -4.0, 4.0), head=0.6)
    for f in range(352, 470, 44):
        en.act(a, "hops", f, f + 32, height=0.18)
    C.far([k], EVENING[2], tag="ge2")
    names = []
    for n, x in ((1, 0.42), (7, -0.42)):
        k = C.clone(WHO[n][0], f"{tag}{n}", dye=WHO[n][1], light=True)
        a = C.actor(k, (x, 0.0), -90.0 if x > 0 else 90.0, energy=1.2, detail=0)
        a.mood(a.f0, "grin")
        a.look(a.f0, (-x, 0.0, 1.0), head=0.6)
        en.act(a, "chat", a.f0 + 9 * n, a.f1 - 4, target=(-x, 0.0, 1.0))
        names.append(k)
    C.far(names, EVENING[3], tag="ge3")


if __name__ == "__main__":
    import sys
    import types
    from unittest.mock import MagicMock
    sys.path.insert(0, str(ROOT))
    for m in ("bpy", "mathutils", "mathutils.kdtree", "bmesh"):
        sys.modules.setdefault(m, MagicMock())
    from PIL import Image, ImageDraw
    from lib import stage
    S = 20
    im = Image.new("RGB", (48 * S, 48 * S), (40, 46, 70))
    d = ImageDraw.Draw(im)
    to = lambda x, y: ((x + 24) * S, (24 - y) * S)
    dot = lambda x, y, r, c: d.ellipse((*to(x - r, y + r), *to(x + r, y - r)), fill=c)
    dot(0, 0, 8, (40, 110, 70))
    for f in json.loads((ROOT / "assets/05/feet.json").read_text())["feet"]:
        dot(f["x"], f["y"], f.get("radius") or 0.5 * f.get("w", 1), (150, 110, 80))
    for k in stage.SQUARE_SPOTS:
        dot(*stage.slide_spot(k)[:2], 0.3, (240, 210, 90))
    for x, y, *_ in spots():
        dot(x, y, 0.3, (240, 90, 140))
    t = ROOT / "build/10/track_SH110.json"
    if t.exists():
        j = json.loads(t.read_text())
        for M in j["cam"][::4]:
            dot(M[3], M[7], 0.12, (255, 255, 255))
    d.text((8, 8), f"{len(spots())} on the square, {len(street())} in the street; white: lens of SH110", fill=(255, 255, 255))
    im.save(sys.argv[1], quality=88)
    print(len(spots()), "places")
