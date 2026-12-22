"""Blender side of the eruption: smoke volumes, lava fountain, bombs, lightning, light. Used by life.py."""
import bpy, math, os, json, glob
import numpy as np
import choreo as C
from choreo import TL
HERE = os.path.dirname(os.path.abspath(__file__)); HERE = os.path.dirname(HERE) if os.path.basename(HERE) == "stage" else HERE; VDB = os.path.join(HERE, "vdb")
KA, KS = .10, .055       # extinction per metre at density 1: ash, steam
KINDS = ("main", "coast", "crater")      # ash and jets; steam where lava meets the sea; steam out of the crater
BOLT_GLOW = (.40, .37, 1.0)      # lightning as the smoke shows it
TINT = (.40, .42, .88, 1.3)     # fire light in the smoke: full colour from this strength on; below it red, green and blue fall with these powers
BOLT_E, BOLT_L = 11.0, 2.6       # brightness of the channels and of their light in the smoke
T_END = 9.0              # nothing of the eruption is left after this
O = {}

def _nt(name):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    try: m.use_nodes = True
    except Exception: pass
    m.node_tree.nodes.clear(); return m, m.node_tree
def _math(nt, op, a, b=None, c=None, clamp=False):
    n = nt.nodes.new("ShaderNodeMath"); n.operation = op; n.use_clamp = clamp
    for s, v in zip(n.inputs, (a, b, c)):
        if v is None: continue
        if isinstance(v, bpy.types.NodeSocket): nt.links.new(v, s)
        else: s.default_value = v
    return n.outputs[0]
def _vec(nt, op, a, b):
    n = nt.nodes.new("ShaderNodeVectorMath"); n.operation = op
    for i, v in enumerate((a, b)):
        s = n.inputs["Scale"] if (op == "SCALE" and i == 1) else n.inputs[i]
        if isinstance(v, bpy.types.NodeSocket): nt.links.new(v, s)
        else: s.default_value = v
    return n.outputs[0]

def volume_material(name, ka=KA, ks=KS, haze=False, bolts=False, wisp=0.0):
    """Smoke whose light was worked out with the simulation: it only absorbs and gives off the stored light, so it is free of noise and quick.
    Values named fire, sun, sky (colours of the three lights) and gain are set for every frame."""
    m, nt = _nt(name); at = {}
    for a in ("ash", "steam", "lf_fire", "lf_sun", "lf_sky"):
        n = nt.nodes.new("ShaderNodeAttribute"); n.attribute_name = a; at[a] = n.outputs["Fac"]
    gain = nt.nodes.new("ShaderNodeValue"); gain.name = "gain"; gain.outputs[0].default_value = 1.0
    def colour(nm): n = nt.nodes.new("ShaderNodeCombineXYZ"); n.name = nm; return n.outputs[0]
    a = _math(nt, "MULTIPLY", at["ash"], _math(nt, "MULTIPLY", gain.outputs[0], ka)); s = _math(nt, "MULTIPLY", at["steam"], _math(nt, "MULTIPLY", gain.outputs[0], ks)); sig = _math(nt, "ADD", a, s)
    if wisp:                                                                  # (Lead, 20:32) thin steam is torn, not a heap of round heads: noise of 5 to 40 m that rises with it eats holes into the density
        ge = nt.nodes.new("ShaderNodeNewGeometry"); dr = nt.nodes.new("ShaderNodeCombineXYZ"); dr.name = "drift"; q = _vec(nt, "SUBTRACT", ge.outputs["Position"], dr.outputs[0])
        no = nt.nodes.new("ShaderNodeTexNoise"); no.inputs["Scale"].default_value = 1 / wisp; no.inputs["Detail"].default_value = 4.0; no.inputs["Roughness"].default_value = 0.62; no.inputs["Distortion"].default_value = 0.5; nt.links.new(q, no.inputs["Vector"])
        mr = nt.nodes.new("ShaderNodeMapRange"); mr.interpolation_type = "SMOOTHSTEP"; nt.links.new(no.outputs[0], mr.inputs[0])
        for i, v in zip((1, 2, 3, 4), (.41, .72, .02, 1.7)): mr.inputs[i].default_value = v
        s = _math(nt, "MULTIPLY", s, mr.outputs[0]); sig = _math(nt, "ADD", a, s)
    F = _math(nt, "DIVIDE", at["lf_fire"], _math(nt, "ADD", _math(nt, "MULTIPLY", at["lf_fire"], 3.6), 1.0))         # never brighter than the lava itself
    fire = _vec(nt, "SCALE", colour("fire"), F)
    if bolts:                                                                 # near the camera: weak fire light is redder and darker, the way smoke swallows the short waves first
        k = nt.nodes.new("ShaderNodeValue"); k.name = "tint"; k.outputs[0].default_value = 0; q = _math(nt, "MINIMUM", _math(nt, "DIVIDE", F, TINT[0]), 1.0); f3 = nt.nodes.new("ShaderNodeCombineXYZ")
        for i in range(3): nt.links.new(_math(nt, "POWER", q, _math(nt, "MULTIPLY", k.outputs[0], TINT[1 + i])), f3.inputs[i])
        fire = _vec(nt, "MULTIPLY", fire, f3.outputs[0])
    direct = _vec(nt, "ADD", fire, _vec(nt, "SCALE", colour("sun"), at["lf_sun"])); sky = _vec(nt, "SCALE", colour("sky"), at["lf_sky"])
    if bolts:                                                                 # lightning: its light in the smoke was worked out beforehand too (erupt/bolts.py), one grid for each channel
        tot = None
        for i in range(3):
            n = nt.nodes.new("ShaderNodeAttribute"); n.attribute_name = f"lf_b{i}"; v = nt.nodes.new("ShaderNodeValue"); v.name = f"bolt{i}"; v.outputs[0].default_value = 0; e = _math(nt, "MULTIPLY", n.outputs["Fac"], v.outputs[0]); tot = e if tot is None else _math(nt, "ADD", tot, e)
        tot = _math(nt, "DIVIDE", tot, _math(nt, "ADD", _math(nt, "MULTIPLY", tot, .45), 1.0)); direct = _vec(nt, "ADD", direct, _vec(nt, "SCALE", BOLT_GLOW, tot))
    ea = _vec(nt, "MULTIPLY", C.ASH_COL, _vec(nt, "ADD", _vec(nt, "SCALE", direct, C.ASH_MS), sky)); es = _vec(nt, "MULTIPLY", C.STEAM_COL, _vec(nt, "ADD", _vec(nt, "SCALE", direct, C.STEAM_MS), sky))
    em = _vec(nt, "ADD", _vec(nt, "SCALE", ea, a), _vec(nt, "SCALE", es, s))
    if haze: em = _vec(nt, "ADD", _vec(nt, "MULTIPLY", em, colour("T")), _vec(nt, "SCALE", colour("H"), sig))
    ab = nt.nodes.new("ShaderNodeCombineXYZ")
    for i in range(3): nt.links.new(sig, ab.inputs[i])
    n = nt.nodes.new("ShaderNodeVolumeCoefficients"); nt.links.new(ab.outputs[0], n.inputs["Absorption Coefficients"]); n.inputs["Scatter Coefficients"].default_value = (0, 0, 0); nt.links.new(em, n.inputs["Emission Coefficients"])
    o = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(n.outputs[0], o.inputs["Volume"]); m.cycles.emission_sampling = "NONE"
    return m
def set_colour(nt, name, c):
    n = nt.nodes[name]
    for i in range(3): n.inputs[i].default_value = float(c[i])

def hot_material(name, power=1.0):
    """glowing rock: colour and strength from the attribute heat (0..1)"""
    m, nt = _nt(name); at = nt.nodes.new("ShaderNodeAttribute"); at.attribute_name = "lf_t"
    # hue and brightness are chosen together: the film's tone curve keeps orange vivid only when it is not too bright, so only the hottest core goes to white
    r = nt.nodes.new("ShaderNodeValToRGB"); e = r.color_ramp.elements; I = 5.0; H = [(0, (0, 0, 0), 0), (.10, (1, .05, 0), .07), (.25, (1, .11, 0), .24), (.42, (1, .22, 0), .42), (.60, (1, .38, .004), .62), (.78, (1, .56, .02), 1.2), (.90, (1, .70, .06), 2.8), (1, (1, .82, .16), 5.0)]
    e[0].position = 0; e[1].position = 1
    for p, c, i in H[1:-1]: e.new(p)
    for x, (p, c, i) in zip(sorted(e, key=lambda q: q.position), H): x.color = (*[q * i / I for q in c], 1)
    nt.links.new(at.outputs["Fac"], r.inputs[0]); s = I * power
    v = nt.nodes.new("ShaderNodeValue"); v.name = "glow"; s = _math(nt, "MULTIPLY", s, v.outputs[0])
    em = nt.nodes.new("ShaderNodeEmission"); nt.links.new(r.outputs[0], em.inputs[0]); nt.links.new(s, em.inputs[1])
    df = nt.nodes.new("ShaderNodeBsdfDiffuse"); df.inputs[0].default_value = (.018, .016, .015, 1); ad = nt.nodes.new("ShaderNodeAddShader")
    nt.links.new(em.outputs[0], ad.inputs[0]); nt.links.new(df.outputs[0], ad.inputs[1])
    o = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(ad.outputs[0], o.inputs["Surface"]); m.cycles.emission_sampling = "NONE"
    return m

def _points(name, col, n, mat):
    d = bpy.data.pointclouds.new(name); d.resize(n); d.materials.append(mat); o = bpy.data.objects.new(name, d); col.objects.link(o)
    if "radius" not in d.attributes: d.attributes.new("radius", "FLOAT", "POINT")
    d.attributes.new("lf_t", "FLOAT", "POINT")
    o.visible_diffuse = False; o.visible_volume_scatter = False; o.visible_shadow = False
    return o
def _set_points(o, p, r, h):
    d = o.data
    if len(d.points) != len(p): d.resize(len(p))
    d.attributes["position"].data.foreach_set("vector", p.astype("f4").ravel()); d.attributes["radius"].data.foreach_set("value", r.astype("f4")); d.attributes["lf_t"].data.foreach_set("value", h.astype("f4")); d.update_tag()

def _sweep():
    """mixed smoke files (cache/mix_*) of runs that have ended: this module made them, nobody else needs them"""
    from gpulock import _alive
    for f in glob.glob(os.path.join(HERE, "cache", "mix_*_*_*.vdb")):
        try:
            if not _alive(int(os.path.basename(f).split("_")[-2])): os.remove(f)
        except (OSError, ValueError): pass
def build(scene, col, quality):
    _sweep()
    c = bpy.data.collections.new("Life eruption"); col.children.link(c); O["col"] = c
    files = sorted(glob.glob(os.path.join(VDB, "main_*.vdb"))); O["main"] = {int(os.path.basename(f)[5:9]): f for f in files}
    O["main"].update({int(os.path.basename(f)[3:7]): f for f in glob.glob(os.path.join(VDB, "fl_*.vdb"))})      # the same smoke with the light of the lightning in it
    coast = sorted(glob.glob(os.path.join(VDB, "coast_*.vdb"))); O["coast"] = {int(os.path.basename(f)[6:10]): f for f in coast if int(os.path.basename(f)[6:10]) >= 224}
    O["crater"] = {int(os.path.basename(f)[7:11]): f for f in sorted(glob.glob(os.path.join(VDB, "crater_*.vdb")))}
    O["mat"] = volume_material("LF smoke", bolts=True); O["matc"] = volume_material("LF coast steam", ks=.022, wisp=60.0); O["matk"] = volume_material("LF crater steam", ks=.022, wisp=70.0)      # white steam is thinner than the ash
    for k in KINDS:
        v = bpy.data.volumes.new("LF " + k); v.render.space = "WORLD"; v.render.precision = "HALF"; v.materials.append(O[{"main": "mat", "coast": "matc", "crater": "matk"}[k]]); ob = bpy.data.objects.new("LF " + k, v); c.objects.link(ob); O["v" + k] = ob; O["f" + k] = None; ob.hide_render = True
    O["hot"] = hot_material("LF lava blobs"); O["hotb"] = hot_material("LF bombs", 1.0)
    O["fount"] = _points("LF fountain", c, 1, O["hot"]); O["bombs"] = _points("LF bombs", c, 1, O["hotb"])
    O["lights"] = []
    for i, (p, share, rad) in enumerate(zip(*C.fire_lights(0))):
        l = bpy.data.lights.new(f"LF fire {i}", "POINT"); l.color = C.FIRE_COL; l.shadow_soft_size = rad; ob = bpy.data.objects.new(l.name, l); c.objects.link(ob); ob.visible_camera = False; ob.visible_glossy = False; O["lights"].append((ob, share))
    m, nt = _nt("LF bolt"); tot = None
    for q in range(4):
        at = nt.nodes.new("ShaderNodeAttribute"); at.attribute_name = f"w{q}"; v = nt.nodes.new("ShaderNodeValue"); v.name = f"glow{q}"; e = _math(nt, "MULTIPLY", at.outputs["Fac"], v.outputs[0]); tot = e if tot is None else _math(nt, "ADD", tot, e)
    mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"; f = _math(nt, "DIVIDE", tot, _math(nt, "ADD", tot, 1.6)); fac, ca, cb = [next(x for x in mx.inputs if x.identifier == q) for q in ("Factor_Float", "A_Color", "B_Color")]; nt.links.new(f, fac); ca.default_value = (.36, .30, 1.0, 1); cb.default_value = (.84, .84, 1.0, 1)      # dim: violet, bright: nearly white
    em = nt.nodes.new("ShaderNodeEmission"); nt.links.new(next(x for x in mx.outputs if x.identifier == "Result_Color"), em.inputs[0]); nt.links.new(tot, em.inputs[1]); o = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(em.outputs[0], o.inputs["Surface"]); m.cycles.emission_sampling = "NONE"; O["matbolt"] = m
    O["bolts"] = []; fb = os.path.join(VDB, "bolts.npz"); Z = np.load(fb) if os.path.exists(fb) else None
    for i in range(len(C.FLASH)):
        if Z is None or f"{i}_0_0" not in Z.files: O["bolts"].append(None); continue
        me, pts = _bolt_mesh(i, Z); ob = bpy.data.objects.new(f"LF bolt {i}", me); me.materials.append(m); c.objects.link(ob); ob.hide_render = True; ob.visible_diffuse = False; ob.visible_volume_scatter = False; ob.visible_shadow = False; L = []
        for j, p in enumerate(pts):                                           # what falls on the sea and the land
            l = bpy.data.lights.new(f"LF bolt {i} light {j}", "POINT"); l.color = (.56, .60, 1.0); l.shadow_soft_size = 25; lo = bpy.data.objects.new(l.name, l); lo.location = p; c.objects.link(lo); lo.visible_camera = False; lo.visible_glossy = False; lo.hide_render = True; L.append(lo)
        O["bolts"].append((ob, L))

def _bolt_mesh(i, Z):
    """thin tubes along the stored channels (vdb/bolts.npz: x y z brightness kind); w0 main channel, w1 its branches, w2 and w3 the two sparks"""
    V, Fa, W = [], [], []; base = 0; cs, sn = [np.array([f(q) for q in np.arange(5) * 2 * np.pi / 5]) for f in (np.cos, np.sin)]
    for nm in Z.files:
        a, c, _ = nm.split("_")
        if int(a) != i: continue
        d = Z[nm]; P, w = d[:, :3].astype(float), d[:, 3]; g = [int(d[0, 4]), 2, 3][int(c)]; n = len(P)
        T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9; A = np.cross(T, [0, 1, 0.]); A /= np.linalg.norm(A, axis=1, keepdims=True) + 1e-9; B = np.cross(T, A); r = (.10 + .37 * np.sqrt(np.clip(w, 0, 1.5)))[:, None, None]
        V.append((P[:, None] + r * (A[:, None] * cs[None, :, None] + B[:, None] * sn[None, :, None])).reshape(-1, 3)); q = np.zeros((n * 5, 4), "f4"); q[:, g] = np.repeat(w, 5); W.append(q)
        k = np.arange(n - 1)[:, None] * 5 + base; e = np.arange(5)[None]; f = (e + 1) % 5; Fa.append(np.stack([k + e, k + f, k + 5 + f, k + 5 + e], -1).reshape(-1, 4)); base += n * 5
    me = bpy.data.meshes.new(f"LF bolt {i}"); me.from_pydata(C.to_world(np.concatenate(V)).tolist(), [], np.concatenate(Fa).tolist()); W = np.concatenate(W)
    for q in range(4): me.attributes.new(f"w{q}", "FLOAT", "POINT").data.foreach_set("value", W[:, q].copy())
    M = Z[f"{i}_0_0"][:, :3]; return me, [C.to_world(M[int(q * (len(M) - 1))] + np.array([0, 15., 0])) for q in (.3, .8)]

def _pick(k, t, quality="final"):
    """the saved smoke for film time t. Keys are 1/30 s apart; between two keys (60 fps) the two are mixed: the smoke moves less than one cell between them."""
    d = O[k]
    if not d: return None
    q = t * 60; ks = O.setdefault("keys" + k, np.array(sorted(d))); i = int(np.searchsorted(ks, q + 1e-6)) - 1
    if i < 0: return d[ks[0]] if ks[0] - q < 3 else None
    if i >= len(ks) - 1: return d[ks[-1]] if q - ks[-1] < 2.1 else None
    a, b = int(ks[i]), int(ks[i + 1]); f = (q - a) / (b - a)
    if f < .02 or b - a > 4: return d[a]
    if f > .98: return d[b]
    if quality != "final": return d[a] if f < .5 else d[b]
    r = O.setdefault("ready", {}).pop((k, round(t, 5)), None)
    return r or _mix(k, d[a], d[b], f)
def prepare(t):
    """the mixed smoke of the next frame, made in a thread while this one renders (no bpy in here)"""
    if O.get("q") != "final" or t >= T_END: return
    for k in KINDS:
        r = _pick(k, t, "final")
        if r and os.path.basename(r).startswith("mix_"): O["ready"][(k, round(t, 5))] = r
def _mix(k, fa, fb, f):
    import openvdb as vdb
    # a new name for every mix (Blender remembers files by name); the last but one of this run is taken away again
    n = O["mixn"] = O.get("mixn", 0) + 1; out = os.path.join(HERE, "cache", f"mix_{k}_{os.getpid()}_{n}.vdb"); G = []; old = O.setdefault("mixold", []); old.append(out)
    if len(old) > 6:
        try: os.remove(old.pop(0))
        except OSError: pass
    names = ["ash", "steam", "lf_fire", "lf_sun", "lf_sky"] + ([f"lf_b{i}" for i in range(3)] if "fl_" in os.path.basename(fa) + os.path.basename(fb) else [])
    for nm in names:
        has = [x for x in (fa, fb) if nm[:4] != "lf_b" or os.path.basename(x).startswith("fl_")]
        if len(has) == 1: G.append(vdb.read(has[0], nm)); G[-1].name = nm; G[-1].saveFloatAsHalf = True; continue
        g = [vdb.read(x, nm) for x in has]; bb = [x.evalActiveVoxelBoundingBox() for x in g if x.activeVoxelCount()]
        if not bb: G.append(g[0]); continue
        lo = tuple(min(b[0][i] for b in bb) for i in range(3)); hi = tuple(max(b[1][i] for b in bb) + 1 for i in range(3)); A = np.zeros([h - l for l, h in zip(lo, hi)], np.float32); B = np.zeros_like(A); g[0].copyToArray(A, ijk=lo); g[1].copyToArray(B, ijk=lo)
        if nm[0] == "l": both = (A > 0) & (B > 0); M = np.maximum(A, B); A = np.where(both, A * (1 - f) + B * f, M)      # light: where only one key knows it, take that one
        else: A *= 1 - f; B *= f; A += B; A[A < .003] = 0
        v = vdb.FloatGrid(); v.copyFromArray(A, ijk=lo); v.name = nm; v.saveFloatAsHalf = True; v.transform = g[0].transform; G.append(v)
    vdb.write(out, grids=G); return out

def update(scene, t, quality):
    T_ = os.environ.get("LF_TEST", ""); O["q"] = quality
    on = t < T_END; g = TL.glow(t)
    for k in KINDS:
        f = _pick(k, t, quality) if on else None; ob = O["v" + k]; ob.hide_render = f is None
        if f and f != O["f" + k]: ob.data.filepath = f; O["f" + k] = f; ob.data.update_tag()
    if on:
        O["matc"].node_tree.nodes["gain"].outputs[0].default_value = th = float((.85 - .23 * TL.smootherstep(5.0, 6.0, t)) * (1 - TL.smootherstep(6.0, 6.9, t))); O["vcoast"].hide_render |= th < .003       # the shore steam thins out after the lava stops
        O["matk"].node_tree.nodes["gain"].outputs[0].default_value = float(.7 * TL.smootherstep(5.9, 7.3, t) * (1 - TL.smootherstep(7.4, 8.4, t)))
        for q in ("matc", "matk"):
            w = TL.wind(t, 250.0); set_colour(O[q].node_tree, "drift", (float(w[0]) * t, float(w[1]) * t, 7.0 * t))
        for q in ("mat", "matc", "matk"):
            for nm, c in zip(("fire", "sun", "sky"), C.smoke_light(t)): set_colour(O[q].node_tree, nm, c)
        O["mat"].node_tree.nodes["tint"].outputs[0].default_value = C.side_tint(t)
    if T_:
        O["vmain"].visible_shadow = "noshadow" not in T_; O["vmain"].hide_render |= "novol" in T_
    fon = t < 6.6
    O["fount"].hide_render = O["bombs"].hide_render = not fon
    for ob, _ in O["lights"]: ob.hide_render = not fon
    if fon:
        P, R, H = C.fountain(t); _set_points(O["fount"], C.to_world(P), R, H)
        P, R, H = C.clot_points(t)
        if len(P): _set_points(O["bombs"], C.to_world(P), R, H)
        else: O["bombs"].hide_render = True
        O["hot"].node_tree.nodes["glow"].outputs[0].default_value = g; O["hotb"].node_tree.nodes["glow"].outputs[0].default_value = g
        f = C.fire(t) * g
        for (ob, share), p in zip(O["lights"], C.fire_lights(t)[0]): ob.location = C.to_world(p); ob.data.energy = 0.9 * C.FIRE_W * share * f
    al = dict(C.flash(t)) if fon else {}; top = max(al, key=lambda q: al[q][0]) if al else None; b = [q * g for q in al[top]] if al else [0, 0, 0, 0]; nt = O["mat"].node_tree
    for q, x in zip(range(3), (b[0], b[2], b[3])): nt.nodes[f"bolt{q}"].outputs[0].default_value = BOLT_L * x
    for q in range(4): O["matbolt"].node_tree.nodes[f"glow{q}"].outputs[0].default_value = BOLT_E * b[q]
    for i, e in enumerate(O["bolts"]):
        if e is None: continue
        ob, L = e; ob.hide_render = i != top
        for l in L: l.hide_render = i != top or b[0] < .03; l.data.energy = 5.0e5 * b[0]
