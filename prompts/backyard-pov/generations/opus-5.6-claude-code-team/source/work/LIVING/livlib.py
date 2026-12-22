"""LIVING helpers: numpy meshes, cloth sims, piping, fuzz, materials. Imported by every part script (bpy inside Blender)."""
import bpy, bmesh, sys, os, math, time, random
import numpy as np
if sys.platform == "win32":
    import ctypes; ctypes.windll.kernel32.SetPriorityClass(ctypes.windll.kernel32.GetCurrentProcess(), 0x4000)
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); sys.path[:0] = [HERE, os.path.join(ROOT, "core")]
import plan
PH = os.path.join(ROOT, "assets", "ph"); PARTS = os.path.join(HERE, "parts"); os.makedirs(PARTS, exist_ok=True)
rng = np.random.default_rng(7)
T0 = time.time()
def log(*a): print(f"[{time.time() - T0:6.1f}s]", *a, flush=True)

def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.fps = 30; return sc
from geo import *
def verts(o): a = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get("co", a); return a.reshape(-1, 3).astype(float)
def set_verts(o, v): o.data.vertices.foreach_set("co", np.asarray(v, np.float32).ravel()); o.data.update()
def eval_verts(o):
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = e.to_mesh(); a = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", a); e.to_mesh_clear(); return a.reshape(-1, 3).astype(float)
def normals(o): a = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get("normal", a); return a.reshape(-1, 3).astype(float)
def collider(o, thick=.003, fr=8.): m = o.modifiers.new("col", "COLLISION"); o.collision.thickness_outer = thick; o.collision.cloth_friction = fr; return o
def cloth(o, frames=40, pressure=0., tension=25., comp=None, shear=8., bend=.6, mass=.25, shrink=0., pin=None, pin_stiff=1., gravity=1., quality=6, selfcol=False, colq=3, dist=.003, damp=None, grab=(), air=1., keep=False):
    """run a cloth sim from frame 1, return vertex positions at the end (or at the frames in `grab`). object mesh is left untouched"""
    sc = bpy.context.scene; import hashlib, pickle; h = hashlib.md5(verts(o).tobytes() + repr((sorted((k, v) for k, v in locals().items() if k not in ("o", "sc", "hashlib", "pickle", "h", "keep")), [tuple(p.vertices) for p in o.data.polygons][::97], [[(g.group, round(g.weight, 4)) for g in v.groups] for v in o.data.vertices][::7])).encode())
    for f in (1, frames // 3, 2 * frames // 3, frames):
        sc.frame_set(f)
        for c in sorted((c for c in sc.objects if any(m.type == "COLLISION" for m in c.modifiers)), key=lambda c: c.name): h.update(np.round(np.array([c.matrix_world @ v.co for v in c.data.vertices]), 5).tobytes())
    sc.frame_set(1); cf = os.path.join(HERE, "cache", h.hexdigest() + ".pkl"); os.makedirs(os.path.dirname(cf), exist_ok=True)
    if os.path.exists(cf) and not keep: log("cloth", o.name, "from cache"); return pickle.load(open(cf, "rb"))
    md = o.modifiers.new("cloth", "CLOTH"); s, c = md.settings, md.collision_settings
    s.quality = quality; s.mass = mass; s.tension_stiffness = tension; s.compression_stiffness = comp or tension; s.shear_stiffness = shear; s.bending_stiffness = bend; s.air_damping = air
    s.tension_damping = s.compression_damping = damp if damp is not None else 8; s.bending_damping = .6
    if pressure: s.use_pressure = True; s.uniform_pressure_force = pressure
    s.shrink_min = shrink; s.effector_weights.gravity = gravity
    if pin: s.vertex_group_mass = pin; s.pin_stiffness = pin_stiff
    c.use_collision = True; c.collision_quality = colq; c.distance_min = dist; c.use_self_collision = selfcol; c.self_distance_min = dist
    md.point_cache.frame_start = 1; md.point_cache.frame_end = frames + 5; got = {}; t = time.time()
    for f in range(1, frames + 1):
        sc.frame_set(f)
        if f in grab: got[f] = eval_verts(o)
    r = eval_verts(o); log(f"cloth {o.name}: {len(r)} verts, {frames} frames, {time.time() - t:.1f}s, moved max {np.linalg.norm(r - verts(o), axis=1).max():.3f}")
    if not keep: o.modifiers.remove(md)
    pickle.dump((r, got) if grab else r, open(cf, "wb"))
    return (r, got) if grab else r

# ---------- materials ----------
class N:
    """tiny node builder"""
    def __init__(s, name):
        s.mat = bpy.data.materials.new("LIVING_" + name); s.mat.use_nodes = True; s.t = s.mat.node_tree; s.t.nodes.clear(); s.out = s.t.nodes.new("ShaderNodeOutputMaterial")
    def n(s, typ, inp=None, **kw):
        nd = s.t.nodes.new("ShaderNode" + typ)
        for k, v in kw.items(): setattr(nd, k, v)
        for k, v in (inp or {}).items(): s.set(nd.inputs[k], v)
        return nd
    def set(s, sock, v):
        if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, sock)
        elif isinstance(v, bpy.types.Node): s.t.links.new(v.outputs[0], sock)
        else: sock.default_value = (*v, 1) if isinstance(v, (tuple, list)) and len(v) == 3 and sock.type == "RGBA" else v
    def math(s, op, a, b=0., c=0., clamp=False): nd = s.n("Math", operation=op, use_clamp=clamp); s.set(nd.inputs[0], a); s.set(nd.inputs[1], b); s.set(nd.inputs[2], c); return nd.outputs[0]
    def mix(s, f, a, b, blend="MIX"):
        nd = s.n("Mix", data_type="RGBA", blend_type=blend); s.set(nd.inputs[0], f); s.set(nd.inputs[6], a); s.set(nd.inputs[7], b); return nd.outputs[2]
    def lerp(s, f, a, b): nd = s.n("Mix", data_type="FLOAT"); s.set(nd.inputs[0], f); s.set(nd.inputs[2], a); s.set(nd.inputs[3], b); return nd.outputs[0]
    def ramp(s, f, stops, interp="LINEAR"):
        nd = s.n("ValToRGB", {0: f}); e = nd.color_ramp; e.interpolation = interp
        while len(e.elements) < len(stops): e.elements.new(.5)
        for x, (p, c) in zip(e.elements, stops): x.position = p; x.color = (*c, 1) if len(c) == 3 else c
        return nd.outputs[0]
    def rng(s, v, a, b, c=0., d=1.): nd = s.n("MapRange", {0: v, 1: a, 2: b, 3: c, 4: d}); return nd.outputs[0]
    def img(s, path, vec, data=True, scale=1., interp="Linear"):
        im = bpy.data.images.load(path, check_existing=True); im.colorspace_settings.name = "Non-Color" if data else "sRGB"; im.name = "LIVING_" + os.path.basename(path)
        nd = s.n("TexImage", interpolation=interp); nd.image = im
        if vec is not None: s.set(nd.inputs[0], vec)
        return nd.outputs[0]
    def uv(s, scale=1., rot=0., loc=(0, 0, 0), name="UVMap"): return s.n("Mapping", {0: s.n("UVMap", uv_map=name).outputs[0], 1: loc, 2: (0, 0, rot), 3: (scale, scale, scale) if not isinstance(scale, tuple) else (*scale, 1)}).outputs[0]
    def attr(s, name): return s.n("Attribute", attribute_name=name).outputs[2]
    def noise(s, scale, detail=3., rough=.55, vec=None, out=0, dist=0.): nd = s.n("TexNoise", {"Scale": scale, "Detail": detail, "Roughness": rough, "Distortion": dist}); s.set(nd.inputs[0], vec if vec is not None else s.n("TexCoord").outputs[3]); return nd.outputs[out]
    def surf(s, x, disp=None): s.set(s.out.inputs[0], x); 
def ph(id, m, res="2k"):
    d = os.path.join(PH, id)
    for f in sorted(os.listdir(d)):
        if f.lower().startswith(f"{id}_{m}_{res}".lower()): return os.path.join(d, f)
    raise FileNotFoundError(id + " " + m)

def fabric(name, tex, tile, tint, sat=1., gain=1., rough=.9, sheen=.35, sheen_tint=(1, 1, 1), nstr=1., scale=1., wear=True, trans=0., rot=0., pivot=.5, worn_tint=None, dirt=(.10, .075, .05), res="2k", contrast=1., slub=0.):
    """woven cloth from a real scan. uv in metres. tile = scan size (m). vertex attributes: wear 0..1 (rubbed shiny), dirt 0..1 (grime, crease shade)"""
    k = N(name); uv = k.uv((scale / tile[0], scale / tile[1]), rot); col = k.img(ph(tex, "Diffuse", res), uv, False); lum = k.n("RGBToBW", {0: col}).outputs[0]
    v = k.math("POWER", k.math("DIVIDE", lum, pivot), contrast)                          # 1 = average thread
    base = k.mix(1., tint, k.n("CombineColor", {0: v, 1: v, 2: v}).outputs[0], "MULTIPLY") if sat == 0 else k.mix(sat, k.mix(1., tint, k.n("CombineColor", {0: v, 1: v, 2: v}).outputs[0], "MULTIPLY"), col)
    big = k.noise(2.3, 4, .6); mid = k.noise(17, 3, .6)                                      # sun fade + uneven dye
    base = k.mix(1., base, k.n("CombineColor", {0: k.rng(big, .3, .7, .88 * gain, 1.13 * gain), 1: k.rng(big, .3, .7, .88 * gain, 1.12 * gain), 2: k.rng(big, .3, .7, .90 * gain, 1.07 * gain)}).outputs[0], "MULTIPLY")
    base = k.mix(1., base, k.n("CombineColor", {0: k.rng(mid, .3, .7, .95, 1.05), 1: k.rng(mid, .3, .7, .95, 1.05), 2: k.rng(mid, .3, .7, .95, 1.05)}).outputs[0], "MULTIPLY")
    sh = None
    if slub:                                                                              # uneven hand: thick and thin yarns run through both directions, single threads take the dye differently
        U0 = k.n("UVMap", uv_map="UVMap").outputs[0]; st = lambda a, b, o: k.n("TexNoise", {"Vector": k.n("Mapping", {0: U0, 1: (o, o * .7, 0), 3: (a, b, 1)}).outputs[0], "Scale": 1., "Detail": 2.5, "Roughness": .6})
        h1, h2 = st(26, 420, 3.), st(420, 26, 9.); h3, h4 = st(14, 520, 21.), st(520, 14, 33.); wv = k.math("ADD", k.rng(h1.outputs[0], .3, .7, -1., 1.), k.rng(h2.outputs[0], .3, .7, -1., 1.)); thick = k.math("MAXIMUM", k.rng(h3.outputs[0], .63, .72), k.rng(h4.outputs[0], .63, .72))
        f = k.math("ADD", k.math("ADD", 1., k.math("MULTIPLY", wv, .13 * slub)), k.math("MULTIPLY", thick, .22 * slub)); base = k.mix(1., base, k.n("CombineColor", {0: f, 1: f, 2: f}).outputs[0], "MULTIPLY"); base = k.mix(k.math("MULTIPLY", k.rng(h2.outputs[0], .52, .66), .35 * slub), base, k.mix(1., base, (1.22, 1.0, .72), "MULTIPLY")); base = k.mix(k.math("MULTIPLY", k.rng(h1.outputs[0], .54, .68), .30 * slub), base, k.mix(1., base, (.80, .95, 1.15), "MULTIPLY"))
        sh = k.math("ADD", k.math("MULTIPLY", wv, .35), thick)
    def nrm(st_):
        a = k.n("NormalMap", {0: st_, 1: k.img(ph(tex, "nor_gl", res), uv)}, uv_map="UVMap").outputs[0]
        return a if sh is None else k.n("Bump", {"Strength": min(1., .75 * slub), "Distance": .00030, "Height": sh, "Normal": a}).outputs[0]
    nm = nrm(nstr); R = rough
    if wear:
        w = k.math("MULTIPLY", k.attr("wear"), k.rng(k.noise(60, 4, .65), .32, .62, .35, 1.15), clamp=True); d = k.math("MULTIPLY", k.attr("dirt"), k.rng(k.noise(26, 4, .65), .3, .7, .4, 1.2), clamp=True)
        base = k.mix(k.math("MULTIPLY", d, .75), base, k.mix(1., base, tuple(4.2 * x for x in dirt), "MULTIPLY")); wt = worn_tint or tuple(min(1, 1.12 * x + .015) for x in tint)
        base = k.mix(k.math("MULTIPLY", w, .5), base, k.mix(.5, wt, base)); R = k.lerp(w, rough, .47); nm = nrm(k.lerp(w, nstr, nstr * .35))
        sheen = k.lerp(w, sheen, sheen * .15)
    p = k.n("BsdfPrincipled", {"Base Color": base, "Roughness": R, "Normal": nm, "Sheen Weight": sheen, "Sheen Roughness": .45, "Sheen Tint": sheen_tint, "Specular IOR Level": .28})
    if trans:
        tr = k.n("BsdfTranslucent", {0: k.mix(1., base, (1.25, 1.18, 1.05), "MULTIPLY"), 1: nm}); k.surf(k.n("MixShader", {0: trans, 1: p, 2: tr}))
    else: k.surf(p)
    return k.mat
def plain(name, col, rough=.5, metal=0., bump=0., bscale=80, spec=.5, var=.12, coat=0.):
    k = N(name); n1 = k.noise(6, 5, .6); n2 = k.noise(bscale, 4, .6); c = k.mix(1., col, k.n("CombineColor", {0: k.rng(n1, .3, .7, 1 - var, 1 + var), 1: k.rng(n1, .3, .7, 1 - var, 1 + var), 2: k.rng(n1, .3, .7, 1 - var, 1 + var)}).outputs[0], "MULTIPLY")
    inp = {"Base Color": c, "Roughness": k.rng(n1, .25, .75, rough * .8, min(1, rough * 1.25)), "Metallic": metal, "Specular IOR Level": spec, "Coat Weight": coat}
    if bump: inp["Normal"] = k.n("Bump", {"Strength": bump, "Distance": .0004, "Height": n2}).outputs[0]
    k.surf(k.n("BsdfPrincipled", inp)); return k.mat
def attr(o, name, vals): a = o.data.attributes.get(name) or o.data.attributes.new(name, "FLOAT", "POINT"); a.data.foreach_set("value", np.asarray(vals, np.float32))
def coll(name): c = bpy.data.collections.new(name); bpy.context.scene.collection.children.link(c); return c
def curves(name, P, rad, mat, color=None, coll_=None):
    """hair object. P (n, k, 3) points, rad (n,k) or scalar"""
    n, k = P.shape[:2]; cu = bpy.data.hair_curves.new(name); cu.add_curves([k] * n); cu.attributes["position"].data.foreach_set("vector", np.asarray(P, np.float32).ravel())
    r = cu.attributes.get("radius") or cu.attributes.new("radius", "FLOAT", "POINT"); r.data.foreach_set("value", np.broadcast_to(np.asarray(rad, np.float32), (n, k)).ravel().copy())
    if color is not None: a = cu.attributes.new("tint", "FLOAT_COLOR", "CURVE"); a.data.foreach_set("color", np.concatenate([color, np.ones((n, 1))], 1).astype(np.float32).ravel())
    cu.materials.append(mat); o = bpy.data.objects.new(name, cu); (coll_ or bpy.context.scene.collection).objects.link(o); return o
def save(cname, path=None):
    """write only that collection (and what it uses) to parts/NAME.blend"""
    p = path or os.path.join(PARTS, cname.replace("LIVING_", "") + ".blend"); tmp = p + f".{os.getpid()}.tmp.blend"
    bpy.ops.wm.save_as_mainfile(filepath=tmp, relative_remap=True, compress=True); os.replace(tmp, p); log("saved", p, f"{os.path.getsize(p) / 1e6:.1f} MB")
