"""WET: makes anything look soaked. Owner: WET.
IN A SHOT   S.wet(objs_or_collection, density=1, ...)       order does not matter: the work runs after build(S), with the final camera.
STANDALONE  import wet; wet.apply(objects, camera=cam, slow=10, frames=72)      call it after everything is placed and animated.
  density   how many beads (0 = none)            bead_mm=(0.6, 5)  smallest / biggest bead DIAMETER in mm (auto-raised to what the camera can see)
  film      wet shading strength, 0 = off        rivulets  number of water threads (0 = none)      drips  hanging drops on low edges
  splash    fine droplets kicked up where rain hits the surface; OFF by default because S.rain(impact=[a,b]) does this
  flow      None = gravity, or world vector the water runs along (blades)       kind  force one of KINDS for all objects
  seed, max_beads=26000, shelter=True (dry-ish under overhangs), speed=1 (rivulet speed on top of the slow-motion factor)
Material kind is guessed from object["wet"], material["wet"], or the names (lacquer steel iron gold lace cloth leather straw hair wood stone skin none).
Animated water is baked into cache/wet/*.pc2 (pure function of the frame). Beads are merged meshes parented to what they sit on."""
import bpy, os, math, time, struct
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
#            contact angle, bead density, porosity, film, rivulets
KINDS = dict(lacquer=(82, 1.0, .05, 1.0, 1.0), steel=(58, .08, 0.0, .15, .2), iron=(66, .85, .12, 1.0, 1.2), gold=(76, .8, 0.0, .7, .8),
             leather=(60, .35, .55, .9, .5), lace=(75, .16, .85, .9, .25), cloth=(70, .05, .95, .85, .12), straw=(65, .12, .8, .8, .2),
             wood=(55, .2, .6, 1.0, .5), stone=(45, .05, .5, 1.0, .3), skin=(60, .5, .1, .9, .6), hair=(60, 0, .7, .0, 0), none=(60, 0, 0, 0, 0))
WORDS = [("none", "water glass eye emit lantern flame wet_"), ("hair", "hair mane moustache whisker beard yak"), ("steel", "blade steel hamon polish habaki"),
         ("gold", "gold gilt brass crest maedate tooth teeth tusk copper"), ("lace", "lace lacing odoshi cord silk rope himo sageo ito braid tassel"),
         ("cloth", "cloth under thread lining seam stitch _asa kikko hakama fabric cotton linen sash obi sleeve_under tabi hemp brocade"), ("leather", "leather glove suede hide strap"),
         ("straw", "straw waraji sandal"), ("lacquer", "lacquer urushi laq saya scabbard horn plate lame sode"), ("iron", "iron mail kusari rivet chain tsuba metal mask"),
         ("wood", "wood timber"), ("stone", "stone rock"), ("skin", "skin body")]

SOFT = np.array([k in ("lace", "cloth", "straw", "hair", "leather", "skin", "none") for k in KINDS])
def say(*a): print("WET", *a, flush=True)
def guess(o, m):
    if o.get("wet_force") in KINDS: return o["wet_force"]
    if o.get("wet") == "none": return "none"
    if m is not None and m.get("wet") in KINDS: return m["wet"]
    named = lambda nm: next((k for k, ws in WORDS if any(w in nm.lower() for w in ws.split())), None)
    k = (m and named(m.name)) or (o.get("wet") if o.get("wet") in KINDS else None) or named(o.name)          # material name, then object tag, then object name
    if k: return k
    if m and m.node_tree:
        for n in m.node_tree.nodes:
            if n.type == 'BSDF_PRINCIPLED' and not n.inputs['Metallic'].is_linked and n.inputs['Metallic'].default_value > .5: return "steel"
    return "lacquer"

# ------------------------------------------------------------------ noise, small maths
def unit(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
def _h(i, s): x = np.sin(i @ np.array([127.1, 311.7, 74.7]) + s * 17.31) * 43758.5453; return x - np.floor(x)
def vnoise(p, s=0):
    i = np.floor(p); f = p - i; f = f * f * (3 - 2 * f); r = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = (f[:, 0] if a else 1 - f[:, 0]) * (f[:, 1] if b else 1 - f[:, 1]) * (f[:, 2] if c else 1 - f[:, 2]); r = r + w * _h(i + np.array([a, b, c]), s)
    return r
def sstep(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# ------------------------------------------------------------------ materials
def water_mat():
    m = bpy.data.materials.get("WET_water")
    if m: return m
    m = bpy.data.materials.new("WET_water"); m["wet"] = "none"; m.use_nodes = True; t = m.node_tree; t.nodes.clear(); N = t.nodes.new
    out = N('ShaderNodeOutputMaterial'); g = N('ShaderNodeBsdfGlass'); g.inputs['IOR'].default_value = 1.333; g.inputs['Roughness'].default_value = 0; g.inputs['Color'].default_value = (.985, .993, 1, 1)
    tr = N('ShaderNodeBsdfTransparent'); lp = N('ShaderNodeLightPath'); mx = N('ShaderNodeMixShader'); mm = N('ShaderNodeMath'); mm.operation = 'MAXIMUM'
    t.links.new(lp.outputs['Is Shadow Ray'], mm.inputs[0]); t.links.new(lp.outputs['Is Diffuse Ray'], mm.inputs[1]); t.links.new(mm.outputs[0], mx.inputs[0])
    t.links.new(g.outputs[0], mx.inputs[1]); t.links.new(tr.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], out.inputs[0]); return m

class G:
    """tiny node-graph writer"""
    def __init__(S, t): S.t = t
    def n(S, typ, _o=0, **k):
        n = S.t.nodes.new(typ); ins = k.pop("ins", {})
        for a, v in k.items(): setattr(n, a, v)
        for a, v in ins.items(): S.put(n.inputs[a], v)
        return n
    def put(S, s, v):
        if isinstance(v, bpy.types.NodeSocket): S.t.links.new(v, s)
        elif hasattr(s.default_value, "__len__") and not hasattr(v, "__len__"): s.default_value = [v] * len(s.default_value)
        else: s.default_value = v
    def m(S, op, *a, clamp=False):
        n = S.t.nodes.new('ShaderNodeMath'); n.operation = op; n.use_clamp = clamp
        for i, v in enumerate(a): S.put(n.inputs[i], v)
        return n.outputs[0]
    def v(S, op, *a, scale=None):
        n = S.t.nodes.new('ShaderNodeVectorMath'); n.operation = op
        for i, x in enumerate(a): S.put(n.inputs[i], x)
        if scale is not None: S.put(n.inputs['Scale'], scale)
        return n.outputs['Value' if op in ('DOT_PRODUCT', 'LENGTH') else 'Vector']
    def noise(S, vec, scale, detail=2, rough=.5): return S.n('ShaderNodeTexNoise', ins={"Vector": vec, "Scale": scale, "Detail": detail, "Roughness": rough}).outputs[0]
    def ramp(S, x, a, b, lo=0., hi=1.):
        n = S.n('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP'); 
        for i, q in enumerate((x, a, b, lo, hi)): S.put(n.inputs[i], q)
        return n.outputs[0]

def film_group():
    g = bpy.data.node_groups.get("WET_film")
    if g: return g
    g = bpy.data.node_groups.new("WET_film", 'ShaderNodeTree'); I = g.interface
    for nm, ty, d in (("Base Color", 'Color', (.2, .2, .2, 1)), ("Roughness", 'Float', .5), ("Normal", 'Vector', None), ("Porosity", 'Float', 0.), ("Film", 'Float', 1.), ("Micro", 'Float', 0.),
                      ("Coat", 'Float', 0.), ("Coat Rough", 'Float', .03)):
        s = I.new_socket(nm, in_out='INPUT', socket_type='NodeSocket' + ty)
        if d is not None: s.default_value = d
        else: s.hide_value = True
    for nm, ty in (("Base Color", 'Color'), ("Roughness", 'Float'), ("Coat Weight", 'Float'), ("Coat Roughness", 'Float'), ("Coat Normal", 'Vector')): I.new_socket(nm, in_out='OUTPUT', socket_type='NodeSocket' + ty)
    w = G(g); i = w.n('NodeGroupInput').outputs; o = w.n('NodeGroupOutput').inputs
    co = w.n('ShaderNodeTexCoord').outputs['Object']; dn = w.n('ShaderNodeAttribute', attribute_type='OBJECT', attribute_name='wet_dn').outputs['Vector']; geo = w.n('ShaderNodeNewGeometry').outputs
    up = w.n('ShaderNodeSeparateXYZ', ins={0: geo['Normal']}).outputs[2]
    h = w.v('DOT_PRODUCT', co, dn); warp = w.v('SCALE', w.v('SUBTRACT', w.n('ShaderNodeTexNoise', ins={"Vector": co, "Scale": 60, "Detail": 1}).outputs[1], (.5, .5, .5)), scale=.006)
    along = lambda k: w.v('ADD', w.v('ADD', w.v('SUBTRACT', co, w.v('SCALE', dn, scale=h)), w.v('SCALE', dn, scale=w.m('MULTIPLY', h, k))), warp)
    st = along(.10); streak = w.noise(st, 210, 2); fine = w.noise(along(.25), 900, 2); patch = w.noise(co, 32, 3); rip = w.noise(co, 420, 2)
    # wetness: sheets on up-facing faces, streaks everywhere, dry islands
    wet = w.m('ADD', w.m('MULTIPLY', up, .32), .42); wet = w.m('ADD', wet, w.m('MULTIPLY', w.m('SUBTRACT', patch, .5), 1.5)); wet = w.m('ADD', wet, w.m('MULTIPLY', w.m('SUBTRACT', streak, .5), 1.3))
    sheet = w.ramp(wet, .25, .62); damp = w.m('MULTIPLY', w.m('ADD', .55, w.m('MULTIPLY', sheet, .45)), i['Film'], clamp=True)
    gam = w.n('ShaderNodeGamma', ins={0: i['Base Color'], 1: w.m('ADD', 1, w.m('MULTIPLY', i['Porosity'], .55))}).outputs[0]
    dk = w.v('SCALE', gam, scale=w.m('SUBTRACT', 1, w.m('MULTIPLY', i['Porosity'], .42)))
    mix = w.n('ShaderNodeMix', data_type='RGBA'); w.put(mix.inputs[0], damp); w.put(mix.inputs[6], i['Base Color']); w.put(mix.inputs[7], dk); w.put(o['Base Color'], mix.outputs[2])
    w.put(o['Roughness'], w.m('MULTIPLY', i['Roughness'], w.m('SUBTRACT', 1, w.m('MULTIPLY', damp, .38))))
    cov = w.m('MULTIPLY', w.m('MULTIPLY', sheet, i['Film']), w.m('SUBTRACT', 1, w.m('MULTIPLY', i['Porosity'], .55)), clamp=True)
    w.put(o['Coat Weight'], w.m('MAXIMUM', cov, i['Coat'])); 
    cr = w.m('ADD', .025, w.m('MULTIPLY', i['Porosity'], .16)); mr = w.n('ShaderNodeMix', data_type='FLOAT'); w.put(mr.inputs[0], cov); w.put(mr.inputs[2], i['Coat Rough']); w.put(mr.inputs[3], cr); w.put(o['Coat Roughness'], mr.outputs[0])
    # film relief in metres: the edge of each sheet is a step, streaks and ripples on top, bead-sized pimples when the camera is far
    vor = w.n('ShaderNodeTexVoronoi', feature='SMOOTH_F1', ins={"Vector": along(.6), "Scale": 330, "Smoothness": .25}).outputs[0]
    pim = w.m('MULTIPLY', w.ramp(vor, .42, .12), w.m('MULTIPLY', i['Micro'], .0007))
    hh = w.m('ADD', w.m('MULTIPLY', sheet, .00012), w.m('ADD', w.m('MULTIPLY', streak, .0009), w.m('ADD', w.m('MULTIPLY', fine, .00010), w.m('MULTIPLY', rip, .00022))))
    b = w.n('ShaderNodeBump', ins={"Strength": .8, "Distance": 1.0, "Height": w.m('ADD', hh, pim)})
    nm = w.n('ShaderNodeMix', data_type='VECTOR'); w.put(nm.inputs[0], w.m('ADD', .25, w.m('MULTIPLY', i['Porosity'], .55))); w.put(nm.inputs[4], geo['Normal']); w.put(nm.inputs[5], i['Normal'])
    w.put(b.inputs['Normal'], w.v('NORMALIZE', nm.outputs[1])); w.put(o['Coat Normal'], b.outputs[0]); return g

def film_mat(m, kind, film=1., micro=0.):
    """Insert the wet film into every Principled node of a material (also inside its node groups). Once per material."""
    if m is None or m.library or m.get("wet_film") or not m.node_tree or KINDS[kind][3] <= 0: return
    m["wet_film"] = 1; seen = set()
    def tree(t, depth=0):
        if t.name in seen or depth > 3 or t.name.startswith("WET_"): return
        seen.add(t.name)
        for n in list(t.nodes):
            if n.type == 'GROUP' and n.node_tree and n.node_tree.library: n.node_tree = n.node_tree.copy()
            if n.type == 'GROUP' and n.node_tree: tree(n.node_tree, depth + 1)
            if n.type != 'BSDF_PRINCIPLED' or (n.inputs['Emission Strength'].default_value > .5 and max(n.inputs['Emission Color'].default_value[:3]) > .3) or n.inputs['Transmission Weight'].default_value > .5: continue
            f = t.nodes.new('ShaderNodeGroup'); f.node_tree = film_group(); f.name = "WET"; f.location = (n.location.x - 240, n.location.y)
            def move(src, dst):
                a = n.inputs[src]
                if a.is_linked: t.links.new(a.links[0].from_socket, f.inputs[dst])
                elif dst != "Normal": f.inputs[dst].default_value = a.default_value
            for a, b in (("Base Color",) * 2, ("Roughness",) * 2, ("Normal",) * 2, ("Coat Weight", "Coat"), ("Coat Roughness", "Coat Rough")): move(a, b)
            if not n.inputs['Normal'].is_linked: t.links.new(t.nodes.new('ShaderNodeNewGeometry').outputs['Normal'], f.inputs['Normal'])
            f.inputs['Porosity'].default_value = KINDS[kind][2]; f.inputs['Film'].default_value = KINDS[kind][3] * film; f.inputs['Micro'].default_value = 0 if kind == 'steel' else micro          # polished steel mirrors every pimple: reads as corrosion
            if not n.inputs['Coat Weight'].is_linked and n.inputs['Coat Weight'].default_value < .01: n.inputs['Coat IOR'].default_value = 1.36
            for a in ("Base Color", "Roughness", "Coat Weight", "Coat Roughness", "Coat Normal"): t.links.new(f.outputs[a], n.inputs[a])
    tree(m.node_tree)

# ------------------------------------------------------------------ bead prototypes: unit base radius, +Z out, -Y downhill
def proto(kind, rng, rings, segs, theta):
    ph = np.arange(segs) / segs * 2 * np.pi; r = np.ones(segs)
    amp = dict(round=.035, wob=.13, merge=.09, pear=.08, tail=.08)[kind]
    for k in (2, 3, 4, 5): r = r * (1 + amp / (k - 1) * rng.normal() * np.cos(k * ph + rng.uniform(0, 6.28)))
    ox, oy = np.cos(ph) * r, np.sin(ph) * r
    if kind == "merge":      # union of 2..3 discs seen from the middle, softened necks
        cs = [(rng.uniform(.30, .55) * np.array([math.cos(a), math.sin(a)]), rng.uniform(.5, .72)) for a in rng.uniform(0, 6.28) + np.arange(rng.integers(2, 4)) * rng.uniform(1.7, 2.7)]
        d = np.stack([np.cos(ph), np.sin(ph)], 1); q = np.zeros(segs) + .35
        for c, R in cs:
            b = d @ c; disc = b * b - (c @ c - R * R); q = np.maximum(q, np.where(disc > 0, b + np.sqrt(np.maximum(disc, 0)), 0))
        for _ in range(max(1, segs // 16)): q = (np.roll(q, 1) + 2 * q + np.roll(q, -1)) / 4
        ox, oy = np.cos(ph) * q * r, np.sin(ph) * q * r
    upy = np.maximum(oy, 0)
    if kind == "pear": oy = oy + upy * .32; ox = ox * (1 - .16 * sstep(0, 1.3, upy))
    if kind == "tail": oy = oy + upy ** 1.4 * rng.uniform(.9, 2.4); ox = ox * (1 - .55 * sstep(0, .95, upy)) + .12 * np.sin(oy * 2.3) * (upy > .3) * upy
    s = math.sin(math.radians(theta)); c = math.cos(math.radians(theta)); sag = dict(round=0, wob=.1, merge=.15, pear=.32, tail=.38)[kind]
    t = np.sin(np.linspace(0, 1, rings + 1)[1:] * np.pi / 2)              # rings crowd towards the steep rim
    V = [np.array([[0, -.12 * sag, (1 - c) / s]])]
    for q in t:
        z = (np.sqrt(np.maximum(1 - (q * s) ** 2, 0)) - c) / s; x, y = ox * q, oy * q - sag * .35 * (1 - q * q)
        ny = y / np.where(y > 0, max(1, oy.max()), 1); V.append(np.stack([x, y, z * (1 - sag * ny * .9)], 1) if q < 1 else np.stack([x, y, 0 * x], 1))
    V.append(np.stack([ox * .97, oy * .97, 0 * ox - .22], 1)); V = np.concatenate(V); F = []; j = np.arange(segs); k = (j + 1) % segs
    F.append(np.stack([0 * j, 1 + j, 1 + k], 1))
    for a in range(rings):
        A = 1 + a * segs; B = A + segs; F += [np.stack([A + j, B + j, B + k], 1), np.stack([A + j, B + k, A + k], 1)]
    return V.astype(np.float32), np.concatenate(F).astype(np.int32)

class Soup:
    """collects vertices and triangles of many small parts"""
    def __init__(S): S.v = []; S.f = []; S.n = 0
    def many(S, V, F, X, Y, Z, P, sx, sz):
        W = P[:, None] + (V[None, :, 0:1] * X[:, None] + V[None, :, 1:2] * Y[:, None]) * sx[:, None, None] + V[None, :, 2:3] * Z[:, None] * sz[:, None, None]
        k = len(P); S.f.append((F[None] + (S.n + np.arange(k) * len(V))[:, None, None]).reshape(-1, 3)); S.v.append(W.reshape(-1, 3)); S.n += k * len(V)
    def obj(S, name, coll, co=None):
        v = np.concatenate(S.v) if co is None else co; f = np.concatenate(S.f); me = bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set("co", v.astype(np.float32).ravel())
        me.loops.add(len(f) * 3); me.loops.foreach_set("vertex_index", f.ravel().astype(np.int32)); me.polygons.add(len(f)); me.polygons.foreach_set("loop_start", np.arange(0, len(f) * 3, 3, dtype=np.int32))
        me.update(calc_edges=True); me.polygons.foreach_set("use_smooth", np.ones(len(f), bool)); me.materials.append(water_mat()); o = bpy.data.objects.new(name, me); coll.objects.link(o)
        o.visible_shadow = False; o["wet"] = "none"; return o

def pc2(path, frames):
    """frames: list of (frame, Nx3) with even spacing"""
    os.makedirs(os.path.dirname(path), exist_ok=True); f0 = frames[0][0]; rate = frames[1][0] - f0 if len(frames) > 1 else 1; tmp = path + f".{os.getpid()}"
    with open(tmp, "wb") as f:
        f.write(struct.pack("<12siiffi", b"POINTCACHE2\0", 1, len(frames[0][1]), f0, rate, len(frames)))
        for _, v in frames: f.write(np.asarray(v, "<f4").tobytes())
    os.replace(tmp, path)

# ------------------------------------------------------------------ geometry in view
class View:
    def __init__(S, cam, scene, dg):
        c = cam.data; S.M = np.array(cam.evaluated_get(dg).matrix_world.inverted()); S.pos = np.array(cam.evaluated_get(dg).matrix_world.translation); lens = c.evaluated_get(dg).lens if hasattr(c, "evaluated_get") else c.lens
        S.k = lens / c.sensor_width * 1920; S.sx, S.sy = c.shift_x * 1920, c.shift_y * 1920
    def px(S, p, pad=0.):
        """pixel coords, depth, metres per pixel, inside mask (pad in metres)"""
        q = p @ S.M[:3, :3].T + S.M[:3, 3]; d = np.maximum(-q[:, 2], 1e-5); x = q[:, 0] / d * S.k - S.sx; y = q[:, 1] / d * S.k - S.sy; m = d / S.k
        return x, y, d, m, (q[:, 2] < -1e-3) & (abs(x) < 990 + pad / m) & (abs(y) < 570 + pad / m)

def gather(objs, scene, views, f0, maxd):
    """Triangles of the objects (also instanced) that any view can see. World space at frame f0."""
    dg = bpy.context.evaluated_depsgraph_get(); want = {o.original.name for o in objs}; out = []; cache = {}; used = set(); small = set()
    for it in dg.object_instances:
        o = it.object; own = (it.parent or o).original if it.is_instance else o.original
        if own.name not in want or o.type != 'MESH' or own.hide_render: continue
        key = o.original.name
        if not it.is_instance or key not in cache:          # cheap test on the bounding box before touching the mesh
            bb = np.array([c[:] for c in o.bound_box]); M = np.array(it.matrix_world); mid = M[:3, :3] @ bb.mean(0) + M[:3, 3]; rad = np.linalg.norm(M[:3, :3] @ ((bb.max(0) - bb.min(0)) / 2)) * 1.01 + 1e-4
            if (rad > .006 or not it.is_instance) and not any(v.px(mid[None], rad)[4][0] or np.linalg.norm(v.pos - mid) < rad for v in views): continue
        if key not in cache:
            me = o.data; n = len(me.vertices)
            if n == 0: cache[key] = None; continue
            me.calc_loop_triangles(); co = np.empty(n * 3, np.float32); me.vertices.foreach_get("co", co); tr = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get("vertices", tr)
            mi = np.empty(len(me.loop_triangles), np.int32); me.loop_triangles.foreach_get("material_index", mi); no = np.empty(n * 3, np.float32); me.vertex_normals.foreach_get("vector", no)
            cache[key] = (co.reshape(-1, 3), tr.reshape(-1, 3), mi, no.reshape(-1, 3), [sl.material or q for sl, q in zip(o.original.material_slots, me.materials)] + list(me.materials)[len(o.original.material_slots):])
        c = cache[key] if it.is_instance else cache.pop(key)
        if c is None: continue
        co, tr, mi, no, mats = c; M = np.array(it.matrix_world); lo, hi = co.min(0), co.max(0); mid = M[:3, :3] @ ((lo + hi) / 2) + M[:3, 3]; rad = np.linalg.norm(M[:3, :3] @ ((hi - lo) / 2)) * 1.01 + 1e-4
        if it.is_instance and rad < .006:          # mail rings, stitches: shading only
            if key not in small: small.add(key); used.update((m.original, guess(own, m.original)) for m in mats if m)
            continue
        vs = [v for v in views if v.px(mid[None], rad)[4][0] or np.linalg.norm(v.pos - mid) < rad]
        if not vs: continue
        mo = min(max(np.linalg.norm(v.pos - mid) - rad, .02) / v.k for v in vs); e1 = co[tr[:, 1]] - co[tr[:, 0]]; e2 = co[tr[:, 2]] - co[tr[:, 0]]; cr = np.cross(e1, e2); flip = -1. if float(((co[tr[:, 0]] - (lo + hi) / 2) * cr).sum()) * np.linalg.det(M[:3, :3]) < 0 else 1.          # some meshes are wound inside out
        a0 = np.linalg.norm(cr, axis=1) / 2 * abs(np.linalg.det(M[:3, :3])) ** (2 / 3); del e1, e2, cr
        kinds = [guess(own, (m.original if m else None)) for m in mats] or [guess(own, None)]; kid = np.array([list(KINDS).index(k) for k in kinds]); ki = kid[np.minimum(mi, len(kid) - 1)]
        pk = np.clip(a0 / (mo * mo) / np.where(SOFT[ki], 6, 1.5), np.where(SOFT[ki], .02, .06), 1); q = np.random.default_rng(len(tr)).random(len(tr)) < pk; tr, ki, pk = tr[q], ki[q], pk[q].astype(np.float32)
        if not len(tr): continue
        p = (co @ M[:3, :3].T + M[:3, 3]).astype(np.float32); nn = unit(no @ np.linalg.inv(M[:3, :3])); a, b, c3 = p[tr[:, 0]], p[tr[:, 1]], p[tr[:, 2]]; cen = (a + b + c3) / 3; r = np.sqrt(np.maximum(((a - cen) ** 2).sum(1), ((b - cen) ** 2).sum(1)))
        fn = unit(np.cross(b - a, c3 - a)) * flip; keep = np.zeros(len(tr), bool)
        for v in vs:
            x, y, d, m, ins = v.px(cen, r + .02); now = ins & (((v.pos - cen) * fn).sum(1) > -.35 * d) & (d < maxd); keep |= now
        if not keep.any(): continue
        ki = ki[keep]; wt = 1 / pk[keep]
        out.append((np.stack([a[keep], b[keep], c3[keep]], 1).astype(np.float32), (lambda q, f: np.where((q * f[:, None]).sum(2, keepdims=True) < 0, -q, q))(nn[tr[keep]], fn[keep]).astype(np.float32), ki, own.name, wt)); used.update((m.original, k) for m, k in zip(mats, kinds) if m)
    k = sum(len(x[0]) for x in out); cap = 1.3e6
    if k > cap:          # hard limit on memory: thin everything evenly
        g = np.random.default_rng(3); q = cap / k; out = [(T[w], N[w], K[w], nm, W[w] / q) for T, N, K, nm, W in out for w in (g.random(len(T)) < q,)]; out = [x for x in out if len(x[0])]
    return out, used

def split_big(T, N, K, O, views):
    for _ in range(9):
        cen = T.mean(1); r = np.linalg.norm(T - cen[:, None], axis=2).max(1); big = np.zeros(len(T), bool); vis = np.zeros(len(T), bool)
        for v in views: x, y, d, m, ins = v.px(cen, r + .01); vis |= ins; big |= ins & (r / m > 220)
        T, N, K, O, big = T[vis], N[vis], K[vis], O[vis], big[vis]
        if not big.any() or len(T) > 2.5e6: break
        t, n = T[big], N[big]; ab, bc, ca = (t[:, 0] + t[:, 1]) / 2, (t[:, 1] + t[:, 2]) / 2, (t[:, 2] + t[:, 0]) / 2; nab, nbc, nca = (n[:, 0] + n[:, 1]) / 2, (n[:, 1] + n[:, 2]) / 2, (n[:, 2] + n[:, 0]) / 2
        s = lambda *q: np.stack(q, 1)
        T = np.concatenate([T[~big], s(t[:, 0], ab, ca), s(ab, t[:, 1], bc), s(ca, bc, t[:, 2]), s(ab, bc, ca)]); N = np.concatenate([N[~big], s(n[:, 0], nab, nca), s(nab, n[:, 1], nbc), s(nca, nbc, n[:, 2]), s(nab, nbc, nca)])
        K = np.concatenate([K[~big]] + [K[big]] * 4); O = np.concatenate([O[~big]] + [O[big]] * 4)
    return T, N, K, O

class Grid:
    """accepted beads, for overlap tests"""
    def __init__(S): S.lv = []
    def free(S, p, r, gap, own=False):
        """own: p are the beads in the grid themselves; of two that overlap the earlier one stays"""
        ok = np.ones(len(p), bool); me = np.arange(len(p))
        for cell, keys, idx, P, R in S.lv:
            u = p / cell; c = np.floor(u).astype(np.int64); side = np.where(u - c < .5, -1, 1); live = np.nonzero(ok)[0]
            for dx in (0, 1):
                for dy in (0, 1):
                    for dz in (0, 1):
                        k = S.key(c[live] + side[live] * (dx, dy, dz)); a = np.searchsorted(keys, k); w = np.arange(len(live))
                        for e in range(9):
                            j = a[w] + e; w = w[j < len(keys)]; j = a[w] + e; w = w[keys[j] == k[w]]
                            if not len(w): break
                            i = live[w]; q = idx[a[w] + e]; hit = ((p[i] - P[q]) ** 2).sum(1) < ((r[i] + R[q]) * gap) ** 2
                            if own: hit &= q < me[i]
                            ok[i[hit]] = False
        return ok
    @staticmethod
    def key(c): return (c[:, 0] * 73856093) ^ (c[:, 1] * 19349663) ^ (c[:, 2] * 83492791)
    def add(S, p, r):
        if len(p) == 0: return
        cell = float(r.max()) * 4.05; k = S.key(np.floor(p / cell).astype(np.int64)); o = np.argsort(k); S.lv.append((cell, k[o], o, p, r))

def _clock(S):
    """real seconds since frame 1, from CAM's time curve (None = use slow)"""
    try:
        import sys; sys.path.insert(0, os.path.join(ROOT, "core")); import cam
        t1 = float(cam.time(S.id, 1)[0]); return lambda f: float(cam.time(S.id, f)[0]) - t1
    except Exception as e: say("no time curve:", repr(e)); return None

def pendant(R, q, TS=15, SG=18):
    """hanging drop, q 0..1 = dimple .. full pendant with a neck; origin at the attachment, hangs along -Z. (vertices, length)"""
    tt = np.linspace(0, 1, TS); ph = np.arange(SG) / SG * 2 * np.pi; L = R * (.7 + 1.75 * q); k = .35 + 1.5 * q; pr = np.sin(np.pi * tt ** (1 / (1 + .55 * q))) ** .85 * tt ** (k * .45); pr = pr / pr.max(); r = R * (.62 + .38 * q) * pr + R * .75 * (1 - .55 * q) * (1 - tt) ** 2.2; r[-1] = 0
    return np.stack([np.outer(r, np.cos(ph)), np.outer(r, np.sin(ph)), np.outer(-L * tt + R * .3, np.ones(SG))], 2).reshape(-1, 3), L
def rev_faces(TS=15, SG=18):
    i, j = [q.ravel() for q in np.meshgrid(np.arange(TS - 1), np.arange(SG), indexing='ij')]; a, b = i * SG + j, i * SG + (j + 1) % SG; return np.concatenate([np.stack([a, b, b + SG], 1), np.stack([a, b + SG, a + SG], 1)])

def hero(S, objs, start, f0, f1, mm=3., drop=None, tail_mm=25, parent=None, way_mm=None):
    """One directed drop: S = shot, start = world point on (or near) the surface at frame f0, or a LIST of points to follow (e.g. the front line of a fang, last = where it hangs). It runs down the steepest way, reaches the lowest edge at f1, swells and hangs;
    drop = frame where it lets go (None = keeps hanging). way_mm = stop after this many mm even if it could run further. parent = object it rides on (default: first mesh). Call at the end of build() or it is deferred like wet()."""
    def go():
        sc = S.scene; sc.frame_set(int(f0)); dg = bpy.context.evaluated_depsgraph_get(); V, Fc, k = [], [], 0; ob = [o for o in (S.objs(objs)) if o.type == 'MESH' and not o.name.startswith("WET_")]
        for o in ob:
            e = o.evaluated_get(dg); me = e.data; me.calc_loop_triangles(); co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", co); t = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get("vertices", t); M = np.array(e.matrix_world)
            V.append(co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]); Fc.append(t.reshape(-1, 3) + k); k += len(me.vertices)
        T = np.concatenate(V)[np.concatenate(Fc)]; way = [Vector(q[:3]) for q in start] if hasattr(start[0], '__len__') else None; first = way[0] if way else Vector(start); T = T[np.linalg.norm(T.mean(1) - np.array(first), axis=1) < .15]; eye = S.scene.camera.evaluated_get(dg).matrix_world.translation; bvh = BVHTree.FromPolygons(T.reshape(-1, 3).tolist(), np.arange(len(T) * 3).reshape(-1, 3).tolist(), all_triangles=True)
        def snap(q):          # the skin in front of q as the camera sees it
            to = (eye - q).normalized(); h = bvh.ray_cast(q + to * .012, -to, .03); h = h if h[0] is not None else bvh.find_nearest(q); return h[0], (h[1] if h[1].dot(eye - h[0]) >= 0 else -h[1]).normalized()
        p, nr = snap(first); st = mm * .00012; pts, ns = [p.copy()], [nr.copy()]; dv = Vector((0, 0, -1)); vel = None
        if way:
            for u, v in zip(way[:-1], way[1:]):
                for k in range(1, 13): p, nr = snap(u.lerp(v, k / 12)); pts.append(p.copy()); ns.append(nr.copy())
        else:
            for _ in range(900 if way_mm is None else int(way_mm / 1000 / st)):
                d = dv - nr * dv.dot(nr)
                if d.length < .05: break
                d.normalize(); vel = d if vel is None else (vel * .7 + d * .3).normalized(); a = p + vel * st; h = bvh.find_nearest(a, st * 3)
                if h[0] is None or (h[0] - p).length < st * .15 or h[0].z > p.z + st * .3: break
                nn = h[1] if h[1].dot(nr) > 0 else -h[1]; p = h[0]; nr = (nr * .7 + nn * .3).normalized(); pts.append(p.copy()); ns.append(nr.copy())
        if len(pts) < 5: say("hero: no way down from", tuple(first)); return
        pts, ns = np.array(pts), np.array(ns); s, ns, B = smooth_path(pts, ns); L = s[-1]; F = list(range(0, S.n + 2)); x = np.clip((np.array(F) - f0) / max(1, f1 - f0), 0, 1); x = x + .06 * np.sin(x * 4 * np.pi) * (x < 1); H = L * (.02 + .979 * np.clip(x, 0, 1)); w = mm * .0005; R = mm * .00055
        on = sstep(f1 - 3, f1 + 5, np.array(F, float)); V = runner((pts, ns, B, s), H, w, w * .85, min(L, tail_mm / 1000), 80, 1.45, 3.3, 1 - .75 * on); clock = _clock(S) or (lambda f: f / 24 / S.slow); hang = []; ball = []; at = pts[-1] - ns[-1] * R * .35
        tt = np.linspace(0, np.pi, 15); ph = np.arange(18) / 18 * 2 * np.pi
        for i, f in enumerate(F):
            q = float(sstep(f1, f1 + 26, f)); gone = drop is not None and f >= drop; v, l = pendant(R * (float(on[i]) if not gone else .5), q if not gone else 0); hang.append(v + at + (0 if on[i] > 0 else ns[-1] * -.004))
            t = clock(f) - clock(drop) if gone else 0; r = R * .95 if gone else 0; ball.append(np.stack([np.outer(np.sin(tt), np.cos(ph)) * r, np.outer(np.sin(tt), np.sin(ph)) * r, np.outer(np.cos(tt), np.ones(18)) * r], 2).reshape(-1, 3) + at + np.array([0, 0, -R * 1.7 - 4.905 * t * t]))
        so = Soup(); fr = []
        for v, fc in ((V, runner_faces(80)), (hang, rev_faces()), (ball, rev_faces())): so.f.append(fc + so.n); so.n += len(v[0])
        fr = [np.concatenate([V[i], hang[i], ball[i]]) for i in range(len(F))]; c = bpy.data.collections.new("WET_hero"); sc.collection.children.link(c); o = so.obj("WET_hero", c, fr[int(f1)]); path = os.path.join(ROOT, "cache", "wet", f"{S.id}_hero{len(bpy.data.collections)}_{os.getpid()}.pc2")
        pc2(path, list(zip(F, fr))); md = o.modifiers.new("bake", 'MESH_CACHE'); md.cache_format = 'PC2'; md.filepath = path; par = parent or ob[0]; o.parent = par; o.matrix_parent_inverse = par.evaluated_get(dg).matrix_world.inverted(); say(f"hero drop: {L*1000:.0f} mm way, ends at", np.round(pts[-1], 4).tolist())
    old = getattr(S, "finish", None)
    def fin():
        if old: old()
        f = S.scene.frame_current; go(); S.scene.frame_set(f)
    S.finish = fin

def wet(S, objs, **k):
    """entry for core/shot.py: S.wet(objs, ...). Deferred until the shot is fully built."""
    q = getattr(S, "_wet", None)
    if q is None:
        q = S._wet = []; old = getattr(S, "finish", None)
        def fin():
            if old: old()
            for i, (o, kw) in enumerate(q): kw.setdefault("seed", i); kw.setdefault("tag", f"{S.id}_{i}"); apply(o, camera=S.scene.camera, slow=kw.pop("slow", S.slow), clock=kw.pop("clock", _clock(S)), frames=S.n, scene=S.scene, **kw)
            q.clear()
        S.finish = fin
    q.append(([o for o in objs if o], k))

def frames_(n, clock, slow):
    """bake every 2nd frame when time is slow"""
    k = (n + 1) / 24 / max(1e-9, clock(n + 1) - clock(0)) if clock else slow
    return list(range(0, n + 2)) if k < 5 else list(range(0, n + 3, 2))

KX = 13
def runner_faces(M):
    i, j = [q.ravel() for q in np.meshgrid(np.arange(M - 1), np.arange(KX - 1), indexing='ij')]; a = i * KX + j
    return np.concatenate([np.stack([a, a + 1, a + KX + 1], 1), np.stack([a, a + KX + 1, a + KX], 1)])
def smooth_path(pts, ns):
    for _ in range(2): pts[1:-1] = (pts[:-2] + 2 * pts[1:-1] + pts[2:]) / 4; ns[1:-1] = (ns[:-2] + 2 * ns[1:-1] + ns[2:]) / 4
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]); ns = unit(ns); return s, ns, unit(np.cross(unit(np.gradient(pts, axis=0)), ns))
def runner(path, H, w, hh, Lt, M, hw, seedn, gain=None, pinch=1.):
    """vertices of one running thread per frame; H = how far the head has come (metres along the path); gain = size per frame"""
    pts, ns, B, s = path; X = np.sin(np.linspace(-1, 1, KX) * np.pi / 2); H = np.asarray(H, float)[:, None]; e = np.linspace(0, 1, M)[None] ** 1.7; g = np.ones_like(H) if gain is None else np.asarray(gain, float)[:, None]
    lt = np.minimum(Lt, H + 1e-6); u = e * lt; q = H - u; ip = lambda A: np.stack([np.interp(q, s, A[:, a]) for a in range(3)], -1); C, Nn, Bb = ip(pts), unit(ip(ns)), unit(ip(B)); w = w * g; hh = hh * g; w0 = float(np.max(w)) if w.size else 1e-3
    a = w * hw; fr = np.sqrt(np.clip(1 - ((np.minimum(u, a) - a) / a) ** 2, 0, 1)); nz = .5 + .5 * np.sin(q / w0 * .55 + seedn) * np.sin(q / w0 * .23 + 2 * seedn); bulb = np.exp(-((u - a) / (2.4 * a)) ** 2 * (u > a)); f = u / lt
    pin = np.sqrt(1 - pinch * sstep(.25, .8, f) * sstep(.45, .8, .5 + .5 * np.sin(q / w0 * 1.15 + 5 * seedn + 1.5 * np.sin(q / w0 * .31)))); body = (.5 + .45 * nz) * pin          # the tail breaks into beads
    ww = w * fr * (body + (hw - body) * bulb) * sstep(1, .75, f) + 1e-7; zz = hh * fr * (.5 + .3 * nz + 1.0 * bulb) * pin * sstep(1, .7, f); sk = w * .12
    V = (C - Nn * sk[..., None])[:, :, None] + Bb[:, :, None] * (X[None, None, :, None] * ww[..., None, None]) + Nn[:, :, None] * ((1 - X ** 2)[None, None, :, None] ** .75 * (zz + sk)[..., None, None])
    return V.reshape(len(H), -1, 3)

def apply(objects, density=1., bead_mm=(.6, 5.), film=1., rivulets=1., drips=1., splash=0., seed=0, camera=None, flow=None, kind=None, slow=1., frames=None, scene=None,
          max_beads=26000, shelter=True, speed=1., tag=None, maxd=14., clock=None):
    t0 = time.time(); sc = scene or bpy.context.scene; cam = camera or sc.camera; n = frames or sc.frame_end; rng = np.random.default_rng(1000 + seed)
    if isinstance(objects, bpy.types.Collection): objects = list(objects.all_objects)
    objs = [o for o in objects if o.type in ('MESH', 'EMPTY', 'CURVE', 'CURVES') and not o.name.startswith("WET_") and not o.hide_render]
    if not objs: return None
    if kind:
        for o in objs: o["wet_force"] = kind
    coll = bpy.data.collections.new("WET_" + (tag or str(seed))); sc.collection.children.link(coll)
    copies = {}          # linked materials cannot be edited: swap in local copies on the object slots
    for o in objs:
        for sl in getattr(o, "material_slots", []):
            if sl.material and sl.material.library:
                q = sl.material; c = copies.get(q) or q.copy(); copies[q] = c
                try: sl.link = 'OBJECT'; sl.material = c
                except Exception as e: say("cannot localise", q.name, repr(e))
    # views and rigid motion over the shot
    f0 = sc.frame_current; fs = sorted({1 + round((n - 1) * i / 6) for i in range(7)}); mid = fs[len(fs) // 2]; views = []; mats = {}; objs = [o for o in objs]
    for f in [x for x in fs if x != mid] + [mid]:
        sc.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); views.append(View(cam, sc, dg))
        for o in objs: mats.setdefault(o.name, []).append(np.array(o.evaluated_get(dg).matrix_world))
    # move earlier/later cameras into the mid-frame space of a moving object: use the first object's motion as the reference
    ref = [m for m in mats.values()][0]
    for v, M in zip(views, ref):
        if not np.allclose(M, ref[-1], atol=1e-6): D = M @ np.linalg.inv(ref[-1]); v.M = v.M @ D; v.pos = (np.linalg.inv(D) @ np.append(v.pos, 1))[:3]
    down = unit(np.array(flow, float)) if flow is not None else np.array([0, 0, -1.])
    for o in objs:
        R = mats[o.name][-1][:3, :3]; d = unit(R.T @ down); o["wet_dn"] = [float(x) for x in d]
    parts, seenmats = gather(objs, sc, views, mid, maxd); sc.frame_set(mid)
    near = 1.
    if parts:
        names = [p[3] for p in parts]; T = np.concatenate([p[0] for p in parts]); N = np.concatenate([p[1] for p in parts]); K = np.concatenate([p[2] for p in parts]); part = np.concatenate([np.full(len(p[0]), i) for i, p in enumerate(parts)]); O = np.arange(len(T))
        near = float(np.percentile(views[-1].px(T.mean(1))[3], 20))
    if film > 0:
        for m, k in seenmats: film_mat(m, k, film, float(sstep(.0004, .0012, near)))      # also materials of instanced meshes
        for o in objs:
            for s in (o.material_slots if hasattr(o, "material_slots") else []):
                if s.material: film_mat(s.material, guess(o, s.material), film, float(sstep(.0004, .0012, near)))
    if not parts or (density <= 0 and rivulets <= 0 and drips <= 0): sc.frame_set(f0); say("film only", len(objs), "objects"); return coll
    # group owners that move together
    gid = {}; reps = []; G_of = []; wgt = np.concatenate([p[4] for p in parts])
    for nm in names:
        D = tuple(np.round(np.concatenate([(M @ np.linalg.inv(mats[nm][-1])).ravel() for M in mats[nm]]), 5))
        if D not in gid: gid[D] = len(reps); reps.append(nm)
        G_of.append(gid[D])
    G_of = np.array(G_of)[part]
    for i, nm in enumerate(names):          # skinned meshes: follow the nearest bone they are weighted to
        o = bpy.data.objects[nm]; md = next((m for m in getattr(o, "modifiers", []) if m.type == 'ARMATURE' and m.object), None)
        if not md: continue
        rig = md.object; bs = [b for b in rig.pose.bones if b.name in o.vertex_groups]; j = np.nonzero(part == i)[0]
        if not bs: continue
        W = rig.matrix_world; c = T[j].mean(1); q = np.zeros(len(j), int); bd = np.full(len(j), 1e9, np.float32)
        for x, b in enumerate(bs):
            a = np.array(W @ b.head, np.float32); e = np.array(W @ b.tail, np.float32) - a; w = c - a; u = np.clip(w @ e / max(float(e @ e), 1e-9), 0, 1); w -= u[:, None] * e; d2 = (w * w).sum(1); m = d2 < bd; q[m] = x; bd[m] = d2[m]
        for x in np.unique(q):
            D = (rig.name, bs[x].name)
            if D not in gid: gid[D] = len(reps); reps.append(D)
            G_of[j[q == x]] = gid[D]
    bi = np.arange(len(T))
    if len(T) > 1.4e6:          # thin out laces and cloth in the ray-test tree
        soft = np.isin(K, [list(KINDS).index(k) for k in ("lace", "cloth", "straw", "hair", "leather")]); pk = max(.2, min(1, (1.4e6 - (~soft).sum()) / max(1, soft.sum()))); bi = np.nonzero(~soft | (rng.random(len(T)) < pk))[0]
    tl = T[bi].reshape(-1, 3); bvh = BVHTree.FromPolygons(tl.tolist(), np.arange(len(tl)).reshape(-1, 3).tolist(), all_triangles=True); say(f"{len(T)} tris in view, {len(reps)} rigid groups, {near*1000:.2f} mm/px, {time.time()-t0:.1f}s")
    Ko, Oo = K[bi], O[bi]; T, N, K, O = split_big(T, N, K, O, views); area = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1) / 2 * wgt[O]
    tab = np.array(list(KINDS.values()), float); vis = [v for v in views]
    def sample(k, wt):
        w = area * wt; s = w.sum()
        if s <= 0 or k <= 0: return None
        i = np.searchsorted(np.cumsum(w), rng.random(int(k)) * s).clip(0, len(T) - 1); a, b = rng.random(len(i)), rng.random(len(i)); fl = a + b > 1; a[fl], b[fl] = 1 - a[fl], 1 - b[fl]; c = 1 - a - b
        P = T[i, 0] * c[:, None] + T[i, 1] * a[:, None] + T[i, 2] * b[:, None]; Q = unit(N[i, 0] * c[:, None] + N[i, 1] * a[:, None] + N[i, 2] * b[:, None]); return P, Q, K[i], O[i]
    def seen(P, Q):
        """not hidden for at least one view; returns mask and metres per pixel"""
        ok = np.zeros(len(P), bool); mm = np.full(len(P), 1e3)
        for v in vis:
            x, y, d, m, ins = v.px(P, .002); ins &= ((v.pos - P) * Q).sum(1) > -.12 * d; j = np.nonzero(ins & ~ok)[0]; org = Vector(v.pos)
            for q in j:
                p = Vector(P[q] + Q[q] * .0008); r = p - org; L = r.length; h = bvh.ray_cast(org, r / L, L - .0006)
                if h[0] is None: ok[q] = True; mm[q] = m[q]
        return ok, mm
    # ---- rivulets and drip points
    dv = Vector(down); paths = []; tips = []
    def trace(p, q, own, step, nmax):
        p = Vector(p); nr = Vector(q); g = G_of[own]; pts = [p.copy()]; ns = [nr.copy()]; vel = None; wa = rng.uniform(0, 6.28); end = "len"
        for _ in range(nmax):
            d = dv - nr * dv.dot(nr); sl = d.length
            if sl < .06: end = "flat"; break
            d /= sl; side = nr.cross(d); wa += rng.normal() * .35; d = (d + side * .20 * math.sin(wa)).normalized(); vel = d if vel is None else (vel * .55 + d * .45).normalized()
            a = p + vel * step; h = bvh.ray_cast(a + nr * step * 1.6, -nr, step * 3.6)
            if h[0] is None: h = bvh.find_nearest(a, step * .9)
            if h[0] is None: end = "edge"; break
            if (h[0] - p).length > step * 1.9: end = "edge"; break          # would jump across a gap: it drips instead
            i = h[2]; nn = h[1] if h[1].dot(nr) > 0 else -h[1]
            if nn.dot(nr) < .25: end = "edge" if nn.dot(dv) > -.2 else "stop"; break
            if G_of[Oo[i]] != g or tab[Ko[i], 4] < .1: end = "stop"; break
            p = h[0]; nr = (nr * .5 + nn * .5).normalized(); pts.append(p.copy()); ns.append(nr.copy())
        return np.array(pts), np.array(ns), end
    slope = 1 - np.abs(N.mean(1) @ down); vw = (area * tab[K, 4]).sum(); wmm = float(np.clip(near * 1000 * 9, 1.5, 4.0)) * 1e-3; step = wmm * .55
    nr = int(np.clip(vw / (.035 * max(.03, wmm * 14)) * rivulets, 0, 260) + (rivulets > 0) * 4); nd = int(np.clip(vw / .0011, 20, 400) * (drips > 0)); s = sample((nr + nd) * 3, tab[K, 4] * (slope > .1))
    if s:
        P, Q, k, o = s; ok, mm = seen(P, Q); j = np.nonzero(ok)[0][:nr + nd]
        for c, q in enumerate(j):
            pts, ns, end = trace(P[q], Q[q], o[q], step, 110)
            if end == "edge" and drips > 0: tips.append((pts[-1], ns[-1], G_of[o[q]]))
            if c < nr and len(pts) > 6: paths.append((pts, ns, end, G_of[o[q]], k[q]))
    axes = {}; rs_ = np.random.default_rng(seed + 77)
    def blade_axis(nm):          # longest direction of the object, world space at the middle frame
        if nm not in axes: o_ = bpy.data.objects[nm]; bb = np.array([c[:] for c in o_.bound_box]); e_ = np.eye(3)[int(np.argmax(np.ptp(bb, axis=0)))]; axes[nm] = unit(np.array(o_.matrix_world)[:3, :3] @ e_)
        return axes[nm]
    dyn = {}      # group -> (Soup for faces, [per frame vertex arrays])
    F = frames_(n, clock, slow); tr = clock or (lambda f: f / 24 / max(slow, 1e-3)); slow = max(1e-3, (F[-1] - F[0]) / 24 / max(1e-9, tr(F[-1]) - tr(F[0])))
    def put(g, V, Fc): s = dyn.setdefault(g, (Soup(), [[] for _ in F])); s[0].f.append(Fc + s[0].n); s[0].n += len(V[0]); [s[1][i].append(v) for i, v in enumerate(V)]
    tracks = []
    T_ = np.array([tr(f) for f in F]); steel = list(KINDS).index("steel")
    for pts, ns, end, g, kd in paths:
        s, ns, B = smooth_path(pts, ns); L = s[-1]; th = tab[kd, 0]; w = wmm * rng.lognormal(0, .3) * .5; hh = w * math.tan(math.radians(th) / 2); run = rng.random() < (.85 if kd == steel else .6)
        per = max(.35 * slow, 1.1) / max(slow, 1e-3); v0 = rng.uniform(.03, .14) * speed * run; H0 = L * rng.uniform(.15 if kd == steel else .25, .95 if run else 1.0); phs = rng.uniform(0, 1)
        fine = np.linspace(T_[0], T_[-1], 400); go = sstep(.25, .6, .5 + .5 * np.sin(2 * np.pi * (fine / per + phs))); go = np.maximum(go, .06); way = np.concatenate([[0], np.cumsum(v0 * go[1:] * np.diff(fine))]); way *= min(1, .85 * L / max(way[-1], 1e-9))
        H0 = float(np.clip(L * .985 - way[-1], w, H0)); H = np.interp(T_, fine, H0 + way).clip(0, L * .999)          # still running when the shot ends
        Lt = min(L, rng.uniform(.015, .07) * (wmm / .002)); hw = rng.uniform(1.25, 1.75)
        if kd == steel and rng.random() < .6: Lt = min(L, w * rng.uniform(5, 12)); hw *= 1.15          # crawling bead with a short tail
        M = int(np.clip(Lt / (w * .5), 24, 90)); put(g, runner((pts, ns, B, s), H, w, hh, Lt, M, hw, rng.uniform(0, 99)), runner_faces(M)); keep = (s >= H[0] - Lt) & (s <= H[-1] + w); tracks.append((pts[keep], w * 1.5))
    # hanging drops: swell, stretch, let go, fall
    TS, SG = 15, 18; tt = np.linspace(0, 1, TS); ph = np.arange(SG) / SG * 2 * np.pi; ii, jj = [q.ravel() for q in np.meshgrid(np.arange(TS - 1), np.arange(SG), indexing='ij')]; a_, b_ = ii * SG + jj, ii * SG + (jj + 1) % SG; revF = np.concatenate([np.stack([a_, b_, b_ + SG], 1), np.stack([a_, b_ + SG, a_ + SG], 1)])
    def pend(R, q):      # q 0..1: dimple -> full pendant with a neck
        L = R * (.7 + 1.75 * q); k = .35 + 1.5 * q; pr = np.sin(np.pi * tt ** (1 / (1 + .55 * q))) ** .85 * tt ** (k * .45); pr = pr / pr.max(); r = R * (.62 + .38 * q) * pr + R * .75 * (1 - .55 * q) * (1 - tt) ** 2.2; r[-1] = 0; return np.stack([np.outer(r, np.cos(ph)), np.outer(r, np.sin(ph)), np.outer(-L * tt + R * .3, np.ones(SG))], 2).reshape(-1, 3), L
    used = []; nt = 0
    for p, q, g in tips:
        if any(((p - u) ** 2).sum() < .006 ** 2 for u in used) or nt > 70 * drips: continue
        if rng.random() > .75 * min(1, drips): used.append(p); continue
        used.append(p); nt += 1; R = rng.uniform(.0011, .0021); per = rng.uniform(.35, 1.6); ph0 = rng.random(); lat = q - down * (q @ down); at = p - q * R * .5; V = []; D = [], []
        for f in F:
            c = tr(f) / per + ph0; k, a = divmod(c, 1); size = .55 + .45 * sstep(0, .9, a); Q_ = float(sstep(.25, 1, a)); v, L = pend(R * size, Q_)
            v = v + at; V.append(v); zz = np.cos(np.pi * tt); rr = np.sin(np.pi * tt)
            for m in (0, 1):          # two falling drops take turns: each goes back to the tip only while it has no size, so motion blur never draws the way back
                km = k - (int(k) - m) % 2; tf = (c - km) * per; back = tf > 1.7 * per; tf = 0 if back else tf; z = .5 * 9.81 * tf * tf; r = 0 if back or tf > min(1.4 * per, .78) or km < 0 or (km == 0 and ph0 <= .5) else R * .92; wob = 1 + .16 * math.exp(-tf * 9) * math.cos(tf * 260)
                D[m].append(np.stack([np.outer(rr, np.cos(ph)) * r / math.sqrt(wob), np.outer(rr, np.sin(ph)) * r / math.sqrt(wob), np.outer(zz, np.ones(SG)) * r * wob], 2).reshape(-1, 3) + at + np.array([0, 0, -R * 1.7 - z]))
        put(g, V, revF); put(g, D[0], revF); put(g, D[1], revF)
    say(f"{len(paths)} rivulets, {nt} hanging drops, {time.time()-t0:.1f}s")
    # ---- beads, big to small
    got = []; grid = Grid()
    tp = [(p[::2], np.full(len(p[::2]), r)) for p, r in tracks if len(p)]
    if tp: grid.add(np.concatenate([p for p, _ in tp]), np.concatenate([r for _, r in tp]))
    lo, hi = bead_mm[0] / 2000, bead_mm[1] / 2000; lo = max(lo, near * 1.5); hi = max(hi, lo * 1.8); tot = 0
    if density > 0:
        edges = np.geomspace(hi, lo, 8); cover = [.05, .09, .11, .10, .08, .065, .055]
        for a, b, cv in zip(np.repeat(edges[:-1], 2), np.repeat(edges[1:], 2), np.repeat(cover, 2)):
            rm = (a + b) / 2; wt = tab[K, 1]; A = (area * wt).sum(); k = min(A * cv * density / (np.pi * rm * rm) * 2.0, 40000, (max_beads - tot) * 4)
            s = sample(k, wt)
            if s is None: break
            P, Q, kk, o = s; r = rng.uniform(b, a, len(P)); cl = vnoise(P * 38, seed) * .6 + vnoise(P * 140, seed + 3) * .4; up = -(Q @ down); steep = 1 - np.abs(up)
            keep = (rng.random(len(P)) < sstep(.12, .5, cl) * (.6 + .4 * up)) & (r < hi * (1 - .5 * steep) * (.75 + .5 * cl)); P, Q, kk, o, r = P[keep], Q[keep], kk[keep], o[keep], r[keep]
            if not len(P): continue
            f = grid.free(P, r, .97); P, Q, kk, o, r = P[f], Q[f], kk[f], o[f], r[f]
            if not len(P): continue
            own = Grid(); own.add(P, r); f = own.free(P, r, .97, True); P, Q, kk, o, r = P[f], Q[f], kk[f], o[f], r[f]
            ok, mm = seen(P, Q); ok &= r > mm * 1.5; st_ = np.nonzero(ok & (kk == list(KINDS).index("steel")))[0]
            for j in st_:          # blades: a few bigger beads along the back and the edge, the flat stays a clean mirror
                ax = blade_axis(names[part[o[j]]]); sd = np.cross(ax, Q[j]); sd = sd / max(np.linalg.norm(sd), 1e-6) * .004; q = Vector(-Q[j])
                rim = any(bvh.ray_cast(Vector(P[j] + Q[j] * .002 + sg * sd), q, .006)[0] is None for sg in (-1, 1)); ok[j] = r[j] > max(mm[j] * 2.6, .0005) and (rim or rs_.random() < .12)
            if shelter and len(P):
                for j in np.nonzero(ok)[0]:
                    if bvh.ray_cast(Vector(P[j] + Q[j] * .003), Vector((.12, .1, 1)).normalized(), 1.5)[0] is not None and rng.random() > .3: ok[j] = False
            P, Q, kk, o, r, mm = P[ok], Q[ok], kk[ok], o[ok], r[ok], mm[ok]; grid.add(P, r); got.append((P, Q, kk, o, r, mm)); tot += len(P)
            if tot >= max_beads: break
    st = {}
    if got:
        P, Q, kk, o, r, mm = [np.concatenate(q) for q in zip(*got)]; say("beads per kind", {list(KINDS)[i]: int((kk == i).sum()) for i in np.unique(kk)}); g = G_of[o]; dn = down - Q * (Q @ down)[:, None]; sl = np.linalg.norm(dn, axis=1); rd = unit(np.cross(Q, unit(rng.normal(size=Q.shape)))); Y = np.where(sl[:, None] > .12, -dn / np.maximum(sl, 1e-6)[:, None], rd); X_ = np.cross(Y, Q); th = tab[kk, 0]
        sagp = sl * (r / .0013) ** 1.5 + rng.normal(0, .15, len(r)); cls = np.where(sagp > 1.9, 4, np.where(sagp > .85, 3, np.where(rng.random(len(r)) < .3 + .25 * (r > .0009), 2, np.where(rng.random(len(r)) < .55, 1, 0)))); rp = r / mm; lod = np.digitize(rp, [2.6, 9, 40]); var = rng.integers(0, 5, len(r)); tb = np.clip(np.round(th / 12) * 12, 48, 84).astype(int)
        code = cls * 100000 + lod * 10000 + var * 1000 + tb; names5 = ["round", "wob", "merge", "pear", "tail"]; res = [(2, 7), (3, 12), (6, 24), (14, 56)]; flat = np.clip(1.15 - .28 * (r / .0016) ** 1.3, .5, 1)
        for c in np.unique(code):
            m0 = code == c; V, Fc = proto(names5[c // 100000], np.random.default_rng(int(c // 1000 % 10 + c // 100000 * 10)), *res[c // 10000 % 10], c % 1000)
            for gg in np.unique(g[m0]): m = m0 & (g == gg); sz = r[m] * flat[m] * rng.uniform(.85, 1.1, m.sum()); st.setdefault(gg, Soup()).many(V, Fc, X_[m], Y[m], Q[m], P[m], r[m], sz)
    # ---- rain hitting the armour: every impact throws a few tiny droplets up; ballistic in real time, world space
    halo = None; n3 = N.mean(1); wt_up = np.clip(n3[:, 2] - .15, 0, 1); Aup = float((area * wt_up).sum()); s = sample(2500, wt_up) if splash > 0 and Aup > 1e-5 else None
    if s:
        P, Q, kk, o = s; ok, mm = seen(P, Q); P, Q, mm = P[ok], Q[ok], mm[ok]; f = np.array([bvh.ray_cast(Vector(p + q * .004), Vector((.12, .1, 1)).normalized(), 2.)[0] is None for p, q in zip(P, Q)], bool) if len(P) else np.zeros(0, bool); P, Q, mm = P[f], Q[f], mm[f]
        if len(P):
            K9 = 9; life = .17; T0, T1 = tr(F[0]) - life, tr(F[-1]); rate = 900 * Aup * splash; ne = int(np.clip(rate * (T1 - T0), 3, 40000)); t0e = np.sort(rng.uniform(T0, T1, ne)); pool = int(np.clip(math.ceil(rate * life * 1.7), 3, 140)); j = rng.integers(0, len(P), ne); step_t = (T1 - T0) / ne
            if step_t * pool < life: t0e = np.sort(rng.uniform(T0, T1, max(3, int((T1 - T0) / life * pool * .8)))); ne = len(t0e); j = j[:ne] if ne <= len(j) else rng.integers(0, len(P), ne)
            az = rng.uniform(0, 2 * np.pi, (ne, K9)); el = np.radians(rng.uniform(18, 72, (ne, K9))); sp = np.clip(rng.lognormal(-.25, .45, (ne, K9)), .2, 2.6); d = np.stack([np.cos(az) * np.cos(el), np.sin(az) * np.cos(el), np.sin(el)], -1); vel = unit(d + Q[j][:, None] * .5) * sp[..., None]
            rad = np.clip(rng.exponential(.00013, (ne, K9)) + .00009, .00009, .0006); rad = np.maximum(rad, mm[j][:, None] * .42); phi = (1 + 5 ** .5) / 2; ico = unit(np.array([(-1, phi, 0), (1, phi, 0), (-1, -phi, 0), (1, -phi, 0), (0, -1, phi), (0, 1, phi), (0, -1, -phi), (0, 1, -phi), (phi, 0, -1), (phi, 0, 1), (-phi, 0, -1), (-phi, 0, 1)], float))
            icf = np.array([(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]); fr = []; org = P[j]
            for f in F:
                t = tr(f); i = np.searchsorted(t0e, t, side='right') - 1; ev = np.arange(i - pool + 1, i + 1); slot = np.mod(ev, pool); C = np.zeros((pool, K9, 3)); R_ = np.zeros((pool, K9)); g_ = ev >= 0; e = ev[g_]; dt = (t - t0e[e])[:, None]; al = dt < life; z = 4.905 * dt * dt
                q = org[e][:, None] + vel[e] * dt[..., None]; q[..., 2] -= z; C[slot[g_]] = q; R_[slot[g_]] = rad[e] * al; fr.append((C[:, :, None] + ico[None, None] * R_[..., None, None]).reshape(-1, 3))
            halo = Soup(); m = pool * K9; halo.f.append((icf[None] + (np.arange(m) * 12)[:, None, None]).reshape(-1, 3)); halo.n = m * 12
            ob = halo.obj(f"WET_halo_{tag or seed}", coll, fr[len(fr) // 2]); path = os.path.join(ROOT, "cache", "wet", f"{tag or 'x'}_{seed}_halo_{os.getpid()}.pc2"); pc2(path, list(zip(F, fr))); md = ob.modifiers.new("bake", 'MESH_CACHE'); md.cache_format = 'PC2'; md.filepath = path; say(f"splash halo: {ne} impacts, {m} droplets in the pool")
    def adopt(ob, g):
        if isinstance(reps[g], tuple):
            rig = bpy.data.objects[reps[g][0]]; b = rig.pose.bones[reps[g][1]]; ob.parent = rig; ob.parent_type = 'BONE'; ob.parent_bone = b.name
            ob.matrix_parent_inverse = (rig.matrix_world @ b.matrix @ Matrix.Translation((0, b.length, 0))).inverted(); return
        rep = bpy.data.objects[reps[g]]; ob.parent = rep; ob.matrix_parent_inverse = Matrix(mats[reps[g]][-1].tolist()).inverted()
    nv = 0
    for g, s in st.items(): ob = s.obj(f"WET_beads_{tag or seed}_{g}", coll); nv += len(ob.data.polygons); adopt(ob, g)
    for g, (s, fr) in dyn.items():
        fr = [np.concatenate(v) for v in fr]; ob = s.obj(f"WET_run_{tag or seed}_{g}", coll, fr[len(fr) // 2]); path = os.path.join(ROOT, "cache", "wet", f"{tag or 'x'}_{seed}_{g}_{os.getpid()}.pc2"); pc2(path, list(zip(F, fr))); md = ob.modifiers.new("bake", 'MESH_CACHE'); md.cache_format = 'PC2'; md.filepath = path; md.frame_start = 0; adopt(ob, g); nv += len(ob.data.polygons)
    sc.frame_set(f0); say(f"{tot} beads, {nv/1e3:.0f}k tris, {time.time()-t0:.1f}s total"); return coll
