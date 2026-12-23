"""People for World Slices XL. Owner: agent 6. Real clothed people (Microsoft Rocketbox, MIT) with baked loops, linked from shared/people.blend.

  import sys; sys.path.insert(0, os.path.join(ws.ROOT, "shared")); import people as pp

  # standing, talking, sitting groups. headings = degrees clockwise from +Y (same as the sun's az), or (dx, dy) vectors
  pp.crowd(points, headings, kind="jp", seed=1, action={"stand": 3, "talk": 2, "phone": 1}, coll=cols["NEAR"], camera="countries/jp/handoff.json")
  # people who really walk along polylines (one walker per path, or many=5 spread along each). They turn round at the ends.
  pp.walkers(paths, kind="jp", seed=2, coll=cols["NEAR"], at_frame=235, ground=lambda x, y: z)
  # one hero person you want exactly here
  pp.place("jp_farmer1", "stoop", (x, y, z), heading=90, lod=0, coll=cols["NEAR"])
  pp.kinds()   -> what exists

kind: jp jp_farm eg is br us in au ke (Maasai) ke_safari (tourists) team (players) raft row.  action: walk run stand talk sit wave photo phone dance cheer stoop squat work lie jump carry brolly brollywalk ride paddle row, where the kind has it (pp.kinds()).
"ride": the origin is the saddle, the legs hang below it.
points are the feet, so z must be the ground there. "sit": the point is under the pelvis, feet on the ground in front, seat height about 0.45 m (`seat` in people.json).
lod: 0 = 7-13k triangles (nearer than about 12 m), 1 = 3k (12-60 m), 2 = 700 (further). "auto" picks per person from the distance to your camera path:
camera = handoff.json path, or a list of (x, y, z). Without a camera "auto" means lod 1.
Everything loops over 1-1800. In crowd() and walkers() every person is one instance for Cycles, so for numbers use the crowd MODULES at the end of this file (10-40 people = one object). Put lod 0 and 1 in <cc>_NEAR, light twins (lod 2) in <cc>_FAR.
"""
import os, json, math, random
import bpy
HERE = os.path.dirname(os.path.abspath(__file__)); BLEND = os.path.join(HERE, "people.blend")
META = json.load(open(os.path.join(HERE, "people.json")))


def kinds():
    return {k: sorted(v) for k, v in META["kinds"].items()}


def _get(kind, name):
    pool = getattr(bpy.data, kind); lib = next((x for x in pool if x.name == name and x.library), None)
    if lib: return lib
    with bpy.data.libraries.load(BLEND, link=True, relative=bool(bpy.data.filepath)) as (src, dst):
        if name not in getattr(src, kind): raise KeyError(f"{name} is not in people.blend. Available: {kinds()}")
        setattr(dst, kind, [name])
    return getattr(dst, kind)[0]


def _rot(h):
    if hasattr(h, "__len__"): return -math.atan2(h[0], h[1])
    return -math.radians(h)


def _campts(camera):
    if camera is None: return None
    if isinstance(camera, str):
        p = camera if os.path.isabs(camera) else os.path.join(os.path.dirname(HERE), camera)
        if not os.path.exists(p): return None
        k = [c["pos"] for c in json.load(open(p))["camera"]]
    else: k = [tuple(c) for c in camera]
    out = []
    for a, b in zip(k, k[1:]):
        n = max(1, int(math.dist(a, b) / 4)); out += [[a[i] + (b[i] - a[i]) * j / n for i in range(3)] for j in range(n)]
    return out + [list(k[-1])]


def _lod(p, cam, lod):
    if lod != "auto": return int(lod)
    if not cam: return 1
    d = min(math.dist(p, c) for c in cam); return 0 if d < 12 else 1 if d < 60 else 2


def _emit(name, rows, kind, act, lod, coll, keys=None):
    """rows: (x, y, z, rot, size, pick)"""
    me = bpy.data.meshes.new(name); me.from_pydata([r[:3] for r in rows], [], [])
    for n, t, i in (("rot", "FLOAT", 3), ("size", "FLOAT", 4), ("pick", "INT", 5)):
        me.attributes.new(n, t, "POINT").data.foreach_set("value", [r[i] for r in rows])
    if keys:
        for f in range(len(keys[0])): me.attributes.new(f"k_{f}", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", [v for k in keys for v in k[f]])
    ob = bpy.data.objects.new(name, me); (coll or bpy.context.scene.collection).objects.link(ob)
    md = ob.modifiers.new("crowd", "NODES"); md.node_group = g = _get("node_groups", "PPL_Crowd"); sid = {s.name: s.identifier for s in g.interface.items_tree if s.in_out == "INPUT"}
    getattr(md.properties.inputs, sid["People"]).value = _get("collections", f"PPLC_{kind}_{act}_L{lod}"); getattr(md.properties.inputs, sid["Walk"]).value = bool(keys)
    return ob


def crowd(points, headings=None, kind="au", seed=0, action="stand", lod="auto", coll=None, camera=None, name=None, size=.04, only=None):
    """Static places, animated bodies. action: one name or {name: weight}. only = list of person ids to use. Returns the objects made."""
    rnd = random.Random(seed); K = META["kinds"][kind]; w = action if isinstance(action, dict) else {action: 1}
    bad = [a for a in w if a not in K]
    if bad: raise KeyError(f"kind {kind} has no {bad}, only {sorted(K)}")
    cam = _campts(camera); B = {}; last = None
    for i, p in enumerate(points):
        a = rnd.choices(list(w), list(w.values()))[0]; l = _lod(p, cam, lod); names = K[a][str(l)]
        pool = [j for j, n in enumerate(names) if not only or any(n.startswith(f"ppl_{o}_") for o in only)]
        j = rnd.choice(pool); j = rnd.choice(pool) if j == last else j; last = j
        h = headings[i] if headings is not None else rnd.uniform(0, 360)
        B.setdefault((a, l), []).append((p[0], p[1], p[2], _rot(h), rnd.gauss(1, size / 2), j))
    return [_emit(f"{name or 'ppl_crowd_' + kind + str(seed)}_{a}_L{l}", r, kind, a, l, coll) for (a, l), r in B.items()]


def walkers(paths, kind="au", seed=0, action="walk", lod="auto", coll=None, camera=None, at_frame=900, ground=None, many=1, both_ways=True, name=None, size=.04, only=None):
    """People walking along polylines at the true speed of their step, 60 s of walk, there and back. ground(x, y) -> z overrides the path's z."""
    rnd = random.Random(seed); K = META["kinds"][kind][action]; cam = _campts(camera); B = {}
    for P in paths:
        P = [tuple(q) + (0,) * (3 - len(q)) for q in P]; S = [0.]
        for a, b in zip(P, P[1:]): S.append(S[-1] + math.dist(a[:2], b[:2]))
        T = S[-1]
        def at(s):
            s = s % (2 * T); s = s if s <= T else 2 * T - s; i = max(i for i in range(len(P)) if S[i] <= s + 1e-9); i = min(i, len(P) - 2); t = (s - S[i]) / max(1e-6, S[i + 1] - S[i])
            x, y, z = (P[i][k] + (P[i + 1][k] - P[i][k]) * t for k in range(3)); return x, y, (ground(x, y) if ground else z)
        for m in range(many):
            s0 = (m + rnd.random()) / many * T; d = -1 if both_ways and rnd.random() < .5 else 1; l = _lod(at(s0), cam, lod); names = K[str(l)]
            pool = [j for j, n in enumerate(names) if not only or any(n.startswith(f"ppl_{o}_") for o in only)]; j = rnd.choice(pool)
            sz = rnd.gauss(1, size / 2); v = META["people"][names[j][4:].rsplit("_", 3)[0]]["actions"][action]["speed"] * sz; off = 0. if d > 0 else 2 * T - 2 * s0
            keys = [at(s0 + off + v * (f * 30 + 1 - at_frame) / 30) for f in range(63)]
            B.setdefault(l, []).append(((*keys[0], 0., sz, j), keys))
    return [_emit(f"{name or 'ppl_walk_' + kind + str(seed)}_{action}_L{l}", [r[0] for r in R], kind, action, l, coll, [r[1] for r in R]) for l, R in B.items()]


def place(person, action, pos, heading=0., lod=0, coll=None, scale=1., name=None):
    c = _get("collections", f"PPL_{person}_{action}_L{lod}"); o = bpy.data.objects.new(name or f"ppl_{person}_{action}", None); o.instance_type = "COLLECTION"; o.instance_collection = c; o.empty_display_size = .3
    o.location, o.rotation_euler, o.scale = pos, (0, 0, _rot(heading)), (scale,) * 3; (coll or bpy.context.scene.collection).objects.link(o); return o


# ---------- crowd modules: joined groups of 10-40 people doing something together (shared/crowds.blend) ----------
#   pp.modules()                                                    -> names, kinds, size (x, y) in m, triangles
#   pp.group("market", (x, y, z), heading, kind="eg", lod=1, coll=cols["NEAR"])          one module = ONE object
#   pp.group("market", ..., lod=2, coll=FAR)                                             the same people at the same spots, light; FAR = your <cc>_FAR collection
#   pp.group("field", ..., fit=lambda x, y: z)                      follows uneven ground (its own mesh, so for places near the path)
#   pp.pair("market", pos, heading, kind="eg", seed=3, near=cols["NEAR"], far=FAR)       both versions at once
#   pp.groups("tribune", points, headings, kind="br", lod=2, coll=FAR)                   one instance per point, for hundreds of blocks
#   pp.march(path, n=30, width=3, kind="in", lod=1, coll=..., at_frame=960)              a procession along a road, joined into one object
CROWDS = os.path.join(HERE, "crowds.blend")


def modules():
    return json.load(open(os.path.join(HERE, "crowds.json")))


def _lib(kind, name, path=CROWDS):
    pool = getattr(bpy.data, kind); lib = next((x for x in pool if x.name == name and x.library), None)
    if lib: return lib
    with bpy.data.libraries.load(path, link=True, relative=bool(bpy.data.filepath)) as (src, dst):
        if name not in getattr(src, kind): raise KeyError(f"{name} is not in {os.path.basename(path)}. See pp.modules()")
        setattr(dst, kind, [name])
    return getattr(dst, kind)[0]


def _variant(name, kind, seed, v):
    m = modules().get(name)
    if not m or kind not in m["kinds"]: raise KeyError(f"no module {name} for {kind}: " + ", ".join(f"{n} ({' '.join(q['kinds'])})" for n, q in modules().items()))
    n = m["kinds"][kind]["variants"]; return (random.Random(seed).randrange(n) if v is None else v % n)


def group(name, pos, heading=0., kind="au", lod=1, coll=None, seed=0, v=None, fit=None, scale=1.):
    """One module. heading turns its +Y, clockwise in degrees or a (dx, dy) vector. lod 1 for NEAR (3k triangles a person), 2 for FAR and MAIN (700)."""
    src = _lib("objects", f"crd_{name}_{kind}_{_variant(name, kind, seed, v)}_L{lod}"); r = _rot(heading)
    if fit:
        o = src.copy(); me = o.data = src.data.copy(); n = len(me.vertices); c, s = math.cos(r) * scale, math.sin(r) * scale; A = [0.] * (2 * n); me.attributes["anc"].data.foreach_get("vector", A)
        g = {}
        def z(x, y):
            k = (round(x, 2), round(y, 2))
            if k not in g: g[k] = (fit(pos[0] + x * c - y * s, pos[1] + x * s + y * c) - pos[2]) / scale
            return g[k]
        P = [0.] * (3 * n); me.vertices.foreach_get("co", P)
        for i in range(n): P[3 * i + 2] += z(A[2 * i], A[2 * i + 1])
        me.vertices.foreach_set("co", P); G = [0] * n; me.attributes["grp"].data.foreach_get("value", G); idx = [i for i in range(n) if G[i] >= 0]
        for f in range(63):
            a = me.attributes.get(f"k_{f}")
            if a:
                for i in idx: q = a.data[i].vector; a.data[i].vector = (q[0], q[1], q[2] + z(q[0], q[1]))
        me.update()
        o.location, o.rotation_euler, o.scale = pos, (0, 0, r), (scale,) * 3; (coll or bpy.context.scene.collection).objects.link(o); return o
    o = groups(name, [(0, 0, 0)], [0], kind, lod, coll, v=int(src.name.split("_")[-2]), obname=src.name + "_at"); o.location, o.rotation_euler, o.scale = pos, (0, 0, r), (scale,) * 3; return o


def pair(name, pos, heading=0., near=None, far=None, **kw):
    """The full version in NEAR and the light one in <cc>_FAR, same people at the same spots."""
    return group(name, pos, heading, lod=1, coll=near, **kw), group(name, pos, heading, lod=2, coll=far, **kw)


def groups(name, points, headings, kind="au", lod=2, coll=None, seed=0, obname=None, v=None):
    """Hundreds of modules in one object, one instance each: stadium stands, long streets. Variants are mixed."""
    c = _lib("collections", f"CRDC_{name}_{kind}_L{lod}"); n = len(c.objects); rnd = random.Random(seed); rows = [(*p, _rot(h), 1., rnd.randrange(n) if v is None else v) for p, h in zip(points, headings)]
    o = _emit(obname or f"crd_{name}_{kind}{seed}_many_L{lod}", rows, "au", "stand", 2, coll); g = o.modifiers["crowd"].node_group; sid = {s.name: s.identifier for s in g.interface.items_tree if s.in_out == "INPUT"}
    getattr(o.modifiers["crowd"].properties.inputs, sid["People"]).value = c; return o


def march(path, n=30, width=3., gap=1.1, kind="in", lod=1, coll=None, at_frame=900, seed=0, ground=None, speed=None, name=None, only=None):
    """A procession: n people in loose rows walk along the polyline and keep their order. At `at_frame` the middle of the group is at the middle of the path. One joined object."""
    rnd = random.Random(seed); P = [tuple(q) + (0,) * (3 - len(q)) for q in path]; S = [0.]; names = META["kinds"][kind]["walk"][str(lod)]; pool = [j for j, q in enumerate(names) if not only or any(q.startswith(f"ppl_{o}_") for o in only)]
    for a, b in zip(P, P[1:]): S.append(S[-1] + math.dist(a[:2], b[:2]))
    if speed is None: speed = sum(META["people"][names[j][4:].rsplit("_", 3)[0]]["actions"]["walk"]["speed"] for j in pool) / len(pool)
    def at(s, u):
        s = min(max(s, 0.), S[-1] - 1e-6); i = max(i for i in range(len(P) - 1) if S[i] <= s); t = (s - S[i]) / max(1e-6, S[i + 1] - S[i]); a, b = P[i], P[i + 1]; d = math.dist(a[:2], b[:2]) or 1.
        x, y = a[0] + (b[0] - a[0]) * t - (b[1] - a[1]) / d * u, a[1] + (b[1] - a[1]) * t + (b[0] - a[0]) / d * u; return x, y, ground(x, y) if ground else a[2] + (b[2] - a[2]) * t
    per = max(1, int(width / .85)); rows = []; K = []; o0 = P[len(P) // 2]
    for i in range(n):
        s0 = S[-1] / 2 + ((n / per) / 2 - i // per) * gap + rnd.uniform(-.25, .25); u = ((i % per) - (per - 1) / 2) * width / per + rnd.uniform(-.18, .18); k = [at(s0 + speed * (f * 30 + 1 - at_frame) / 30, u) for f in range(63)]; k = [tuple(a - b for a, b in zip(q, o0)) for q in k]
        K.append(k); rows.append((*k[0], 0., min(1.06, max(.94, rnd.gauss(1, .025))), rnd.choice(pool)))
    ob = _emit(name or f"crd_march_{kind}{seed}_L{lod}", rows, kind, "walk", lod, coll, K); ob.location = o0; me = ob.data; me.attributes.new("grp", "INT", "POINT")
    ob.modifiers.remove(ob.modifiers["crowd"]); md = ob.modifiers.new("crowd", "NODES"); md.node_group = g = _lib("node_groups", "CRD_Module"); sid = {s.name: s.identifier for s in g.interface.items_tree if s.in_out == "INPUT"}
    getattr(md.properties.inputs, sid["C0"]).value = _get("collections", f"PPLC_{kind}_walk_L{lod}"); getattr(md.properties.inputs, sid["W0"]).value = True; return ob
