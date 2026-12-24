"""S01 THE DROP. Owner: RAIN.   Two passes, same file:
  1) PLATE  --set mode="plate" --exr   the real scene through CAM's camera with real depth of field (bokeh, then the rack to the wide). -> render/plates/S01/S01_plate_####.exr
  2) DROP   (default)  the hero drop, no DOF, sharp on both its skin and the picture inside. It refracts a tighter staging of the same scene;
            the camera sees the plate behind it (window-mapped card, camera rays only). Once the drop is gone (f>78) the frame IS the plate.
  Without plates the background is a plain dark card.   opt: mode, plates=<folder>, stage_y, stage_x"""
import sys, os, glob; sys.path.insert(0, 'core')
from common import *
import numpy as np
from mathutils import Matrix
GONE = 78

def card(S, cam, folder):
    """Plate on a card that fills the frame exactly; only camera rays see it."""
    m = bpy.data.materials.new("RAIN_plate"); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N, L = nt.nodes.new, nt.links.new
    e = N("ShaderNodeEmission"); o = N("ShaderNodeOutputMaterial"); L(e.outputs[0], o.inputs[0]); fs = sorted(glob.glob(os.path.join(folder, "S01_plate_*.exr")) or glob.glob(os.path.join(folder, "[0-9][0-9][0-9][0-9].exr")))
    final = os.path.normpath(folder) == os.path.normpath(P("render", "frames", "S01P"))
    if final and not fs: fs = sorted(glob.glob(P("render", "plates", "S01", "full", "S01_plate_*.exr")))[:1]       # stand-in so the scene can be saved before the farm has made the plates
    if fs:
        tc = N("ShaderNodeTexCoord"); im = N("ShaderNodeTexImage"); L(tc.outputs["Window"], im.inputs[0]); im.extension = 'EXTEND'; im.interpolation = 'Linear'
        img = bpy.data.images.load(fs[0]); img.source = 'SEQUENCE'
        try: img.colorspace_settings.name = 'Linear Rec.709'
        except Exception: pass
        im.image = img; u = im.image_user; first = int(fs[0][-8:-4]); u.frame_start = first; u.frame_duration = int(fs[-1][-8:-4]) - first + 1; u.frame_offset = first - 1; u.use_auto_refresh = True
        if final: img.filepath = P("render", "frames", "S01P", "0001.exr"); u.frame_start = 1; u.frame_offset = 0; u.frame_duration = S.n
        L(im.outputs[0], e.inputs[0])
        S.plate_em = e
    else: e.inputs[0].default_value = (.004, .006, .010, 1); S.warn("S01: no plates in " + folder)
    d = .5; o_ = S.mesh("RAIN_plate", [(-d, -d, -.9), (d, -d, -.9), (d, d, -.9), (-d, d, -.9)], [(0, 1, 2, 3)], m); o_.parent = cam
    for k in ("diffuse", "glossy", "transmission", "volume_scatter", "shadow"): setattr(o_, "visible_" + k, False)
    return o_

def glow(S, name, loc, w, h, color, k, power=1.6):
    """Lit rain haze behind the fighters: additive soft oval, seen only through the drop and in the wet floor."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N, L = nt.nodes.new, nt.links.new
    tc = N("ShaderNodeTexCoord"); g = N("ShaderNodeTexGradient"); g.gradient_type = 'SPHERICAL'; L(tc.outputs["Object"], g.inputs[0]); ns = N("ShaderNodeTexNoise"); ns.inputs["Scale"].default_value = 2.2; ns.inputs["Detail"].default_value = 4; L(tc.outputs["Object"], ns.inputs["Vector"])
    pw = N("ShaderNodeMath"); pw.operation = 'POWER'; L(g.outputs[1], pw.inputs[0]); pw.inputs[1].default_value = power; mr = N("ShaderNodeMapRange"); L(ns.outputs[0], mr.inputs[0]); mr.inputs[1].default_value = .3; mr.inputs[2].default_value = .7; mr.inputs[3].default_value = .55 * k; mr.inputs[4].default_value = 1.25 * k
    mu = N("ShaderNodeMath"); mu.operation = 'MULTIPLY'; L(pw.outputs[0], mu.inputs[0]); L(mr.outputs[0], mu.inputs[1]); e = N("ShaderNodeEmission"); e.inputs[0].default_value = (*color, 1); L(mu.outputs[0], e.inputs[1])
    t = N("ShaderNodeBsdfTransparent"); ad = N("ShaderNodeAddShader"); L(e.outputs[0], ad.inputs[0]); L(t.outputs[0], ad.inputs[1]); o = N("ShaderNodeOutputMaterial"); L(ad.outputs[0], o.inputs[0])
    ob = S.mesh(name, [(-1, 0, -1), (1, 0, -1), (1, 0, 1), (-1, 0, 1)], [(0, 1, 2, 3)], m); ob.location = loc; ob.scale = (w, 1, h)
    ob.visible_camera = ob.visible_diffuse = ob.visible_shadow = False; return ob

def hero(S, R, n=150):
    """Sphere (from a cube grid, no poles) with real drop oscillation: modes 2 and 3, tiny capillary ripple. Shape keys driven by real time."""
    a = np.linspace(-1, 1, n + 1); a = np.tan(a * np.pi / 4); u, v = np.meshgrid(a, a, indexing='ij'); one = np.ones_like(u); V = []; F = []; idx = np.arange((n + 1) ** 2).reshape(n + 1, n + 1)
    for k, (x, y, z) in enumerate([(one, u, v), (-one, v, u), (v, one, u), (u, -one, v), (u, v, one), (v, u, -one)]):
        V.append(np.stack([x, y, z], -1).reshape(-1, 3)); q = idx + k * (n + 1) ** 2; F.append(np.stack([q[:-1, :-1], q[1:, :-1], q[1:, 1:], q[:-1, 1:]], -1).reshape(-1, 4))
    V = np.concatenate(V); F = np.concatenate(F); V /= np.linalg.norm(V, axis=1)[:, None]; _, i, inv = np.unique(V.round(6), axis=0, return_index=True, return_inverse=True); V = V[i]; F = inv.reshape(-1)[F]
    x, y, z = V.T; me = bpy.data.meshes.new("RAIN_hero"); P2 = 1.5 * z * z - .5; base = V * (1 - .070 * P2 - .016 * (2.5 * z ** 3 - 1.5 * z))[:, None]      # slightly flattened, a touch flatter below
    me.from_pydata((base * R).tolist(), [], F.tolist()); me.validate(); me.shade_smooth(); o = bpy.data.objects.new("RAIN_hero", me); S.scene.collection.objects.link(o)
    o.shape_key_add(name="Basis"); w0 = (8 * .072 / (1000 * R ** 3)) ** .5
    r3 = 2.5 * z ** 3 - 1.5 * z; modes = {"m20": (P2, .060, 1, .4), "m22": (x * x - y * y, .026, 1, 1.9), "m21": (x * z, .026, 1, 3.3), "m30": (r3, .009, (30 / 8) ** .5, .8), "m33": (x ** 3 - 3 * x * y * y, .008, (30 / 8) ** .5, 2.2), "m4": (x * x * y * y - z * z * x * x, .010, (72 / 8) ** .5, 5.)}
    for nm, (sh, am, k, ph) in modes.items():
        kb = o.shape_key_add(name=nm); kb.slider_min = -2; kb.slider_max = 2; kb.data.foreach_set("co", ((base + V * (sh * am)[:, None]) * R).astype('f4').ravel())
        S.key(o.data.shape_keys, f'key_blocks["{nm}"].value', {f: math.cos(w0 * k * S.time(f)[0] + ph) for f in range(0, GONE + 3)})
    return o

def company(S, C):
    """A handful of real drops 1-6 cm behind the hero, half out of focus: they fall a little slower, so they drift up past it."""
    import rain; out_ = []
    W = Matrix.LocRotScale(Vector(C.loc("S01", 1)), Quaternion(C.data("S01")["f"][1]["quat"]), None); h0 = Vector(C.track("S01", "drop", 1)); d0 = (Vector(C.loc("S01", 1)) - h0).length; t0 = S.time(1)[0]
    lens = C.data("S01")["f"][1]["lens"]
    # frame x, y (0..1), cm behind the hero, radius mm, upward drift m/s
    m = rain.water_glass("RAIN_Company", 0); nt = m.node_tree; g = next(n for n in nt.nodes if n.type == 'BSDF_GLASS'); [nt.links.remove(l) for l in list(g.inputs['Roughness'].links)]; g.inputs['Roughness'].default_value = .3; out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
    t = nt.nodes.new("ShaderNodeBsdfTransparent"); mx = nt.nodes.new("ShaderNodeMixShader"); mx.inputs[0].default_value = .16; nt.links.new(t.outputs[0], mx.inputs[1]); nt.links.new(g.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs[0])   # faint: the hero is the only bright sharp thing
    for i, (x, y, b, r, v) in enumerate(((.965, .16, 4.0, 1.1, .022), (.035, .90, 3.0, .80, .034), (.13, .03, 6.5, 1.5, .045), (.86, 1.18, 3.5, .7, .05))):
        z = d0 + b * .01; k = 36 / lens * z; off = W @ Vector(((x - .5) * k, (.5 - y) * k * 9 / 16, -z)) - h0; o = rain.drop_mesh(f"RAIN_co{i}", 31 + i, 48, .84, m); S.scene.collection.objects.link(o); o.scale = (r * .001,) * 3; o.rotation_euler = (.1 * (i % 3), .12 * (i % 2), i)
        S.key(o, "location", {f: Vector(C.track("S01", "drop", f)) + off + Vector((0, 0, v * (S.time(f)[0] - t0))) for f in range(0, 84)}); S.key(o, "hide_render", {1: False, 82: True}, interp='CONSTANT'); out_.append(o)
    return out_

def build(S):
    mode = S.opt.get("mode", "drop"); import rain
    S.env(); a = S.samurai('A', 'STANCE'); b = S.samurai('B', 'STANCE'); S.opt.get("wet", 1) and S.wet([a, b]); cam = S.camera(); C = S._lib.get("cam") or __import__("cam")
    if mode == "plate":
        ra = S.rain(size=1.6, density=1.0, clear={0: .10, 70: .10, 80: 1.3, 109: 1.3}, impact=[a, b], hits=3500, impact_kw=dict(size=2.2, spread=1.25), splash=(-6, 6, -6.6, 7), splash_density=.38,
               far=dict(streak=.0065, size=1.9, box=(13, 13, 7), count=36000), mid=dict(size=1.7, density=1.3), near=dict(density=1.6, size=1.2, kind="far"))     # the curtain, 3-13 m
        co = company(S, C); S.look(glint=.25)
        for k, f in (("impact", 74), ("splash", 64)):                            # fine spray only costs time and sparks while it is a blur
            for o in S.objs(ra.get(k)): S.key(o, "hide_render", {1: True, f: False}, interp='CONSTANT')
        for q in {o.light_linking.receiver_collection for o in S.scene.objects if o.type == 'LIGHT' and o.name.startswith("LOOK_KEY") or o.name.startswith("LOOK_KICK")}:
            if not q or "WATER" in q.name and "NOT" not in q.name: continue            # no key light in the soft companions: only the hero sparkles
            for o in co:
                if o.name not in q.objects: q.objects.link(o)
            names = {o.name for o in co}
            for ob, x in zip(q.objects, q.collection_objects):
                if ob.name in names: x.light_linking.link_state = 'EXCLUDE'
        for o in list(S.scene.objects):                                          # back light held down while everything is bokeh, up during the rack
            if o.type == 'LIGHT' and o.name.startswith(("LOOK_KEY", "LOOK_KICK", "LOOK_TOP", "LOOK_SILK", "LOOK_BOUNCE", "LOOK_FILL")):
                e = o.data.energy; lo = .07 if "KEY" in o.name else .04; S.key(o.data, "energy", {1: e * lo, 72: e * lo, 80: e * (lo * .75 + .25), 98: e})
        return
    # ---------------------------------------------------------------- DROP pass
    sx = float(S.opt.get("stage_x", 1.12)); sy = float(S.opt.get("stage_y", -2.22)); tz = float(S.opt.get("aim", .90)); gy = float(S.opt.get("gate", -7.0))
    for c, d in ((a, sx), (b, -sx)):                                         # bring the fighters closer together
        for o in S.objs(c):
            if o.parent is None: o.location.x += d
    gate = bpy.data.collections.get("COURT_GATE")                             # and the gate too, so its light stands right behind them
    for o in list(gate.all_objects) if gate else []:
        if o.parent is None: o.location.y += gy
    for o in list(S.scene.objects):
        if o.get("lantern") and o.matrix_world.translation.y > 14 and o.parent is None and not (gate and o.name in gate.all_objects): o.location.y += gy
    glow(S, "RAIN_glowW", (0, 7.0, 1.7), 8.5, 4.4, (1, .42, .12), float(S.opt.get("glow", .95)), 1.25); glow(S, "RAIN_glowC", (.8, 7.6, 4.6), 9, 5.5, (.42, .62, 1), .28)
    pose = {}
    for f in range(0, S.n + 2):
        l = Vector(C.loc("S01", f)); q = Quaternion(C._lerp([e["quat"] for e in C.data("S01")["f"]], f)); W = Matrix.LocRotScale(l, q, None); dw = Vector(C.track("S01", "drop", f))
        u = min(1, max(0, (f - 1) / 70)); p = Vector((.12 - .10 * u, sy, 1.02 - .24 * u)); q2 = (Vector((0, 0, tz - .05 * u)) - p).to_track_quat('-Z', 'Y'); W2 = Matrix.LocRotScale(p, q2, None); pose[f] = (p, q2, W2 @ (W.inverted() @ dw))
    cam.animation_data_clear(); prev = None
    S.key(cam, "location", {f: v[0] for f, v in pose.items()}); S.key(cam, "rotation_quaternion", {f: v[1] for f, v in pose.items()})
    S.rain(size=1.3, density=.8, layers=("mid", "far"), clear=.7, impact=[a, b], hits=3000, impact_kw=dict(size=2.6, spread=1.2), splash=(-4, 4, -3.4, 7)); cam.data.dof.use_dof = False
    # rev 2 (DIRECTOR 12:46, done by MASK): two drops 25 and 40 cm from the lens showed as grey pills over B in f87-94. Deleted by their rest position, not re-seeded: every other drop stays put
    import bmesh
    me = bpy.data.objects["RAIN_mid"].data; bm = bmesh.new(); bm.from_mesh(me); pill = [v for v in bm.verts if any((v.co - Vector(p)).length < 1e-4 for p in ((1.152175, 3.948272, .794694), (.848739, 3.843748, .799713)))]
    if len(pill) != 2: S.warn(f"S01 pills: {len(pill)} of 2 points found")
    bmesh.ops.delete(bm, geom=pill, context='VERTS'); bm.to_mesh(me); bm.free()
    R = .004; h = hero(S, R); m = rain.water_glass("RAIN_Hero", ior=float(S.opt.get("ior", 1.333)))
    for n in m.node_tree.nodes:
        if n.type == 'BSDF_GLASS':
            for l in list(n.inputs["Roughness"].links): m.node_tree.links.remove(l)
            n.inputs["Roughness"].default_value = 0; n.inputs["Color"].default_value = (1, 1, 1, 1)
    h.data.materials.append(m); S.key(h, "location", {f: v[2] for f, v in pose.items()}); S.key(h, "rotation_euler", {0: (0, 0, 0), GONE: (.10, .06, .9)}); S.key(h, "hide_render", {1: False, GONE: True}, interp='CONSTANT'); h.visible_shadow = False
    folder = S.opt.get("plates", P("render", "frames", "S01P")); card(S, cam, folder if os.path.isabs(folder) else P(folder))
    cfg = S.look(key=2.2, kick_l=1.8, kick_r=1.8, top=1.6, warm=2.2, haze=0)
    for i, (x, tx) in enumerate(((-2.7, -.45), (2.9, .6))):                  # cold edge on both fighters against the warm haze
        S.area(f"RAIN_edge{i}", (x, 1.7, 2.3), (tx, 0, 1.05), .6, 1900, (.60, .775, 1), size_y=1.6).visible_camera = False
    fc = bpy.data.collections.new("RAIN_fighters")                            # big soft panels only the fighters receive: each reads as one shape
    for c in (a, b):
        for o in S.objs(c):
            if o.name not in fc.objects: fc.objects.link(o)
    for nm, loc, tg, w, h_, pw, co in (("FILL_L", (-3.6, -2.6, 1.9), (-.3, 0, .8), 2.6, 2.6, 230, (.62, .78, 1)), ("FILL_R", (3.8, -2.4, 1.7), (.5, 0, .9), 2.4, 2.6, 230, (.66, .80, 1)), ("FILL_TOP", (.2, -1.2, 4.2), (.1, 0, 1), 3, 1.6, 300, (.7, .82, 1))):
        l = S.area("RAIN_" + nm, loc, tg, w, pw, co, size_y=h_); l.light_linking.receiver_collection = fc; l.visible_camera = False
    S.area("RAIN_key", (.9, 5.6, 5.0), (0, 0, 1.0), .9, 3600, (.62, .79, 1)).visible_camera = False      # the moved gate blocks LOOK's key: this one stands in front of it
    for o in S.scene.objects:                                                # soft boxes would be white rectangles inside the drop
        if o.type == 'LIGHT' and o.data.type == 'AREA': o.visible_transmission = False
    ex = S.scene.cycles.film_exposure
    if hasattr(S, "plate_em"): S.plate_em.inputs[1].default_value = 1 / ex
    S.opt.setdefault("bounces", {"transmission_bounces": 10, "max_bounces": 12})
