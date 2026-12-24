"""S09 THE ORBIT. Owner: BACKDROP."""
import sys, os; sys.path.insert(0, 'core'); sys.path.insert(0, 'work/BACKDROP')
from common import *
import numpy as np, json, importlib
import drops as D
def fcurves(i): return [fc for l in i.animation_data.action.layers for st in l.strips for cb in st.channelbags for fc in cb.fcurves]

def watermat(S, name="S09_WATER", rmax=.28, slope=.12):
    """clear water; far out of focus it turns very slightly soft, so bokeh is discs and not sparkle noise"""
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True; g = m.node_tree; g.nodes.clear(); q = D.N(g)
    fv = q('ShaderNodeValue'); dr = fv.outputs[0].driver_add("default_value").driver; dr.type = 'SUM'; v = dr.variables.new(); v.targets[0].id_type = 'CAMERA'; v.targets[0].id = S.cam.data; v.targets[0].data_path = "dof.focus_distance"
    z = q('ShaderNodeCameraData').outputs["View Z Depth"]; e = q.m('ABSOLUTE', q.m('SUBTRACT', q.m('DIVIDE', fv.outputs[0], z), 1)); r = q.m('MINIMUM', q.m('MULTIPLY', q.m('MAXIMUM', q.m('SUBTRACT', e, .25), 0), slope), rmax)
    gl = q('ShaderNodeBsdfGlass', {'Color': (.985, .995, 1, 1), 'Roughness': r, 'IOR': 1.333}); o = q('ShaderNodeOutputMaterial'); g.links.new(gl.outputs[0], o.inputs[0]); return m
def hanging(S, c):
    rg = np.random.default_rng(909); wm = D.lens(S, gain=.55); cam = D.Cam(S); an = json.load(open(P("core", "anchors.json"))); CT = np.array(json.load(open(P("core", "clash.json")))["contact"])
    hm = D.lens(S, 'S09_LENS_BIG', 1., 1.5, ('', 'a')); hero = D.protos(S, "S09_dh", 12, 6, 5, hm, .8, .009); mid = D.protos(S, "S09_dm", 26, 4, 6, wm); 
    fall = lambda n, r: np.stack([.55 + rg.normal(0, .25, n), rg.normal(0, .25, n), -(5.2 + 2.6 * (1 - np.exp(-r / .0025))) + rg.normal(0, .4, n)], -1)
    # ---- the field: drops hang at every depth; sizes like heavy rain, a little generous
    n = int(S.opt.get("drops", 34000)); R = 8.5; rr = R * np.sqrt(rg.random(n)); a = rg.uniform(0, 6.2832, n); p = np.stack([rr * np.cos(a), rr * np.sin(a), rg.uniform(.02, 5.2, n)], -1)
    dens = .5 + .5 * np.sin(p[:, 0] * 1.7 + 1.1 * np.sin(p[:, 1] * 1.3)) * np.sin(p[:, 1] * 1.9 + p[:, 2] * 1.1); keep = rg.random(n) < .35 + .65 * dens; p = p[keep]; n = len(p)
    rad = np.clip(np.exp(rg.normal(np.log(.0033), .52, n)), .0012, .0115); vel = fall(n, rad)
    pt = p[None] + vel[None] * cam.t[:, None, None]; x, y, z = cam.proj(pt); inside = (z > .02) & (np.abs(x) < .56) & (np.abs(y) < .34); size = rad * 2 * (cam.lens / 36)[:, None] / np.maximum(z, .02) + cam.blur(z)
    bad = ((z > 0) & (np.linalg.norm(pt - cam.loc[:, None], axis=2) < .55)).any(0)                       # close ones are chosen by hand below
    A, B = np.array(an["A_CLASH"]["face"]), np.array(an["B_CLASH"]["face"])
    for tgt, rw, when in ((A, .16, slice(None)), (B, .16, slice(None)), (CT, .10, slice(None))):
        tx, ty, tz = cam.proj(tgt[None]); lim = rw * (cam.lens / 36)[:, None] / tz; d = np.hypot(x - tx, y - ty)
        hit = inside & (z < tz - .10) & (d < lim + size * .5) & (size > .0042); bad |= hit.any(0)
    p, vel, rad = p[~bad], vel[~bad], rad[~bad]; n = len(p); print("S09 field drops", n)
    D.field(S, "S09_field", p, vel, rad, rg.integers(0, 26, n), mid, c, rg=rg)
    # ---- foreground: bigger drops between lens and fighters, all round the path
    n = 1400; az = np.radians(rg.uniform(-185, 5, n)); rr = rg.uniform(1.5, 3.7, n); p = np.stack([rr * np.cos(az), rr * np.sin(az), rg.uniform(.05, 2.4, n)], -1); rad = np.clip(np.exp(rg.normal(np.log(.0050), .38, n)), .002, .0105); vel = fall(n, rad)
    pt = p[None] + vel[None] * cam.t[:, None, None]; x, y, z = cam.proj(pt); inside = (z > .02) & (np.abs(x) < .56) & (np.abs(y) < .34); size = rad * 2 * (cam.lens / 36)[:, None] / np.maximum(z, .02) + cam.blur(z); bad = (np.linalg.norm(pt - cam.loc[:, None], axis=2) < .42).any(0)
    for tgt, rw in ((A, .20), (B, .20), (CT, .16)):
        tx, ty, tz = cam.proj(tgt[None]); lim = rw * (cam.lens / 36)[:, None] / tz; bad |= (inside & (z < tz) & (np.hypot(x - tx, y - ty) < lim + size * .5)).any(0)
    p, vel, rad = p[~bad], vel[~bad], rad[~bad]; n = len(p); print("S09 foreground drops", n); fsrc = D.protos(S, "S09_df", 14, 5, 8, wm, 1., .006)
    D.field(S, "S09_fore", p, vel, rad, rg.integers(0, 14, n), fsrc, c, rg=rg)
    # ---- chosen drops that pass close to the lens: (frame, x, y in picture widths, depth m, radius mm)
    H = [(15, .36, .04, .27, 12), (27, -.38, -.13, .25, 10), (38, .15, -.21, .33, 13), (49, .39, .12, .24, 11), (58, -.25, .20, .34, 12), (76, -.41, .02, .23, 11), (84, .40, .240, .36, 11), (93, -.31, -.16, .26, 15),
         (112, -.14, -.215, .34, 12), (121, -.39, .14, .25, 13), (131, .27, -.18, .32, 11), (141, -.34, -.08, .27, 12), (151, .38, .17, .26, 12)]
    # further off and bigger in proportion: same size in the picture, far less blur, so the upside-down fighters inside can be read
    H = [(f, x, y, z * k, mm * k) for f, x, y, z, mm in H for k in (1.5 if f < 25 or f > 130 else 2.3,)]
    H += [(33, -.10, -.15, .72, 62), (70, .16, -.14, .80, 72), (112, -.20, -.13, .62, 56)]      # DIRECTOR: three that really fill the glass
    q = []; v = []; r = []; H.sort(key=lambda h: -h[4])
    for (f, hx, hy, hz, mm), p0, vv in D.place(S, H, [(np.array(an[k]["face"]) + np.array(an[k]["eyes"])) / 2 for k in ("A_CLASH", "B_CLASH")], lambda r_: np.array([.55, 0, -(5.2 + 2.6 * (1 - np.exp(-r_ / .0025)))])):
        k = int(np.argmin(np.abs(cam.f - f))); q.append(p0); v.append(vv); r.append(mm * 1e-3); w = p0 + vv * cam.t[k]
        for j in range(rg.integers(1, 5)):                                                               # small satellites near each
            d = rg.normal(0, 1, 3); o = w + d / np.linalg.norm(d) * mm * 1e-3 * rg.uniform(1.5, 3); q.append(o - vv * cam.t[k]); v.append(vv + rg.normal(0, .3, 3)); r.append(rg.uniform(.0016, .0045))
    D.field(S, "S09_near", np.array(q), np.array(v), np.array(r), rg.integers(0, 12, len(q)), hero, c, rg=rg)

def thrown(S, c, a, b):
    """water thrown off sleeves, skirts, helmets, knees by the shock: strings of beads. (z range, azimuth, spread, count, length, elevation)"""
    cam = D.Cam(S); an = json.load(open(P("core", "anchors.json"))); fa = [np.array(an[k]["face"]) for k in ("A_CLASH", "B_CLASH")]
    def ok(p):          # no string across a mask, none in the lens
        x, y, z = cam.proj(p)
        if (np.linalg.norm(p[None] - cam.loc[:, None], axis=2) < .45).any(): return False
        for q in fa:
            tx, ty, tz = cam.proj(q[None]); lim = .15 * (cam.lens / 36)[:, None] / tz
            if ((z > 0) & (z < tz) & (np.hypot(x - tx, y - ty) < lim)).any(1).sum() > 4: return False
        return True
    wm = watermat(S); src = bpy.data.collections.get("S09_dm")
    #      z range      az   spread n  length elev
    A = [(1.00, 1.30, -128, 12, 13, .34, 14), (1.05, 1.30, 150, 14, 10, .30, 22), (.62, .82, -118, 16, 14, .34, 4), (.62, .82, 172, 14, 11, .36, 6), (1.36, 1.50, 168, 18, 9, .28, 34), (.35, .55, -100, 18, 7, .24, 14), (1.0, 1.30, 100, 12, 9, .32, 16), (.80, 1.0, -165, 14, 10, .34, 10)]
    B = [(1.00, 1.32, -58, 12, 13, .34, 16), (1.05, 1.32, 24, 14, 10, .32, 20), (.62, .85, -66, 16, 14, .36, 4), (.62, .85, 4, 14, 11, .34, 6), (1.35, 1.75, 8, 22, 26, .36, 24), (1.30, 1.70, -30, 16, 14, .30, 30), (.35, .55, -80, 18, 7, .24, 12), (1.0, 1.32, 84, 12, 9, .32, 16), (.80, 1.0, -18, 14, 10, .34, 10)]
    for nm, col, em, sd in (("S09_thrA", a, A, 21), ("S09_thrB", b, B, 34)): D.strings(S, c, D.cloud_cached(S, nm, col), em, sd, wm, src, 26, nm, ok)

def tryit(S, name, fn):
    try: return fn()
    except Exception as e: import traceback; traceback.print_exc(); S.warn(f"{name}: {e!r}")
def standing(S):
    """SPLASH's four crowns round the feet, creeping with the clock"""
    for o in S.append("publish/SPLASH.blend", "SPLASH_CLASH").all_objects:
        for m in o.modifiers:
            v = m.node_group.nodes.get("SEC") if m.type == 'NODES' else None
            if v:
                for f in range(0, S.n + 2): v.outputs[0].default_value = S.time(f)[0] - S.time(1)[0]; v.outputs[0].keyframe_insert("default_value", frame=f)
                for fc in fcurves(m.node_group):
                    for k in fc.keyframe_points: k.interpolation = 'LINEAR'
def sparkhole(S):
    """keep both masks readable: filaments thin out and vanish where they would cross a face in front of it"""
    o = bpy.data.objects["SPARKS_Filaments"]; me = o.data; n = len(me.vertices); Q = 9; cam = D.Cam(S, 1); an = json.load(open(P("core", "anchors.json")))
    co = np.empty(n * 3, np.float32); me.vertices.foreach_get("co", co); co = co.reshape(-1, Q, 3); fr = np.empty(n, np.float32); me.attributes["frame"].data.foreach_get("value", fr); fi = np.clip(np.rint(fr[::Q]).astype(int), 1, S.n) - 1
    rad = np.empty(n, np.float32); me.attributes["rad"].data.foreach_get("value", rad); rad = rad.reshape(-1, Q); col = np.empty(n * 4, np.float32); me.attributes["glow"].data.foreach_get("color", col); col = col.reshape(-1, Q, 4)
    def pj(p): q = np.einsum('n...j,njk->n...k', p - cam.loc[fi][:, None], cam.R[fi]); z = np.maximum(-q[..., 2], .02); k = (cam.lens / 36)[fi][:, None] / z; return q[..., 0] * k, q[..., 1] * k, z
    x, y, z = pj(co); fade = np.ones(len(co))
    for who in ("A_CLASH", "B_CLASH"):
        f3 = (np.array(an[who]["face"]) + np.array(an[who]["eyes"])) / 2; tx, ty, tz = pj(np.broadcast_to(f3, (len(co), 1, 3))); R = (cam.lens / 36)[fi][:, None] / tz * .135
        d = np.sqrt(((x - tx) / R) ** 2 + ((y - ty) / (R * 1.15)) ** 2).min(1); front = z.min(1) < tz[:, 0] - .02; w = np.clip((d - .85) / .75, 0, 1); w = w * w * (3 - 2 * w); fade = np.where(front, np.minimum(fade, w), fade)
    rad *= np.maximum(fade, 1e-4)[:, None]; col[..., 3] *= fade[:, None]; col[..., :3] *= fade[:, None, None]
    me.attributes["rad"].data.foreach_set("value", rad.ravel()); me.attributes["glow"].data.foreach_set("color", col.ravel()); print("S09 spark hole: hidden", int((fade < .05).sum()), "of", len(fade))
def sparkfill(S, a=None, ka=.65):
    """the spark cloud between lens and blades: a warm glow that stays on the camera side of the contact, so masks, chests and forearms are carved from the front"""
    ct = Vector(json.load(open(P("core", "clash.json")))["contact"]); cam = D.Cam(S, 1); k = float(S.opt.get("fill", .55))
    L = [("S09_SPARKFILL", .48, .10, 34, .10, ''), ("S09_SPARKLOW", .34, -.42, 12, .08, '')]
    if a:       # A stays the black one: he gets less than half; same places, light linking
        only = bpy.data.collections.new("S09_ONLY_A"); only.children.link(a); rest = bpy.data.collections.new("S09_NOT_A"); rest.children.link(a); rest.collection_children[0].light_linking.link_state = 'EXCLUDE'
        L = [(n + s_, o_, u_, w_ * m_, z_, s_) for n, o_, u_, w_, z_, _ in L for s_, m_ in (("_A", ka), ("_B", 1.))]
    for nm, off, up, w, size, side in L:
        l = bpy.data.lights.new(nm, 'POINT'); l.color = (1, .46, .15); l.shadow_soft_size = size; l.energy = w * k; o = bpy.data.objects.new(nm, l); S.scene.collection.objects.link(o); o.visible_camera = False
        if side: o.light_linking.receiver_collection = only if side == '_A' else rest
        for i, f in enumerate(cam.f):
            d = Vector(cam.loc[i]) - ct; d.z = 0; r = d.length; d.normalize(); u = float(np.interp(f, (50, 72), (0, 1))); u = u * u * (3 - 2 * u); o.location = ct + d * min(off, r * .22) * u + Vector((0, 0, up)); o.keyframe_insert("location", frame=int(f)); l.energy = w * k * float(np.interp(f, (55, 78, 90, 112), (1, 1.4, 1.3, .6))); l.keyframe_insert("energy", frame=int(f))
def sashes(S):
    """the streaming sashes caught the key as pale tubes: less shine on the wet cloth, they stay dark with a thin edge"""
    for m in bpy.data.materials:
        if m.name.split(".")[0] in ("CLOTH_A_tail", "CLOTH_B_sash") and m.node_tree:
            for n in m.node_tree.nodes:
                if n.type == 'BSDF_PRINCIPLED':
                    for k, v in (("Coat Weight", .05), ("Specular IOR Level", .14)):
                        for l in list(n.inputs[k].links): m.node_tree.links.remove(l)
                        n.inputs[k].default_value = v
                    print("S09 sash", m.name, "shine down")
def rim_a(S, a):
    """opening only: a thin cool edge on A's helmet and neck guard so the black does not swallow him"""
    h = Vector(json.load(open(P("core", "anchors.json")))["A_CLASH"]["face"]); cam = D.Cam(S, 1); only = bpy.data.collections.new("S09_RIM_A"); only.children.link(a)
    l = bpy.data.lights.new("S09_RIMA", 'POINT'); l.color = (.5, .7, 1); l.shadow_soft_size = .14; o = bpy.data.objects.new("S09_RIMA", l); S.scene.collection.objects.link(o); o.visible_camera = False; o.light_linking.receiver_collection = only
    for i, f in enumerate(cam.f):
        d = h - Vector(cam.loc[i]); d.z = 0; d.normalize(); left = Vector((0, 0, 1)).cross(d); o.location = h + d * .45 + left * .75 + Vector((0, 0, .75)); o.keyframe_insert("location", frame=int(f))
        l.energy = float(S.opt.get("rim", 45)) * float(np.interp(f, (1, 30, 66), (1, .8, 0))); l.keyframe_insert("energy", frame=int(f))
def scale_clock(S):
    """mist and clouds run on the shot's real time"""
    g = bpy.data.node_groups["BD_LEVEL"]; v = g.nodes["Time"].outputs[0]; g.animation_data_clear()
    for f in range(0, S.n + 2, 3): v.default_value = 40 + S.time(f)[0] - S.time(1)[0]; v.keyframe_insert("default_value", frame=f)
    g.nodes["Level"].outputs[0].default_value = float(S.opt.get("bd", 2.6))
def build(S):
    """--set lite=1: no fighters, no court (fast look at the water)   nodrops=1  norain=1  wet=0"""
    lite = S.opt.get("lite"); c = coll("S09_WATERWORKS"); S.camera(); S.shutter = .15
    fc = [k for k in fcurves(S.cam.data) if k.data_path == "dof.aperture_fstop"][0]; st = D.FSTOP
    for k in fc.keyframe_points: k.co.y = float(np.interp(k.co.x, list(st), list(st.values())))
    fc.update(); fl = [k for k in fcurves(S.cam.data) if k.data_path == "lens"][0]
    for k in fl.keyframe_points: k.co.y *= float(D.LENS(k.co.x))
    fl.update(); S.opt.setdefault("pano_exposure", .55); S.opt.setdefault("bounces", dict(max_bounces=7, diffuse_bounces=1, glossy_bounces=3, transmission_bounces=5, transparent_max_bounces=12)); S.env(court=not lite); scale_clock(S)
    a = b = None
    if not lite:
        a = S.samurai('A', 'CLASH'); b = S.samurai('B', 'CLASH')
        import samurai
        for x in (a, b):
            for o in [o for o in x.all_objects if "_hi." in o.name]: bpy.data.objects.remove(o)
            tryit(S, "animate", lambda: samurai.animate(x, 'S09'))
        S.scene.frame_set(1)          # animate() also runs cloth and mane on the shot clock
    if not S.opt.get("nodrops"): hanging(S, c); thrown(S, c, a, b)
    import sparks; tryit(S, "sparks", lambda: sparks.add(S, power=2.0)); tryit(S, "blowoff", lambda: sparks.blowoff(S))
    tryit(S, "hole", lambda: sparkhole(S)); tryit(S, "fill", lambda: sparkfill(S, a))
    if a: tryit(S, "rim", lambda: rim_a(S, a))
    if not lite: tryit(S, "ring", lambda: sparks.ring(S, [a, b]))
    if not S.opt.get("norain"): S.rain(layers=('far',) if not lite else (), size=1.6, splash=None if lite else (-5, 5, -5, 5), impact=None if lite else [a, b])
    if not lite and "SPLASH_CLASH" in S.collections_in("publish/SPLASH.blend"): tryit(S, "splash", lambda: standing(S))
    if S.opt.get("wet", 1) and not lite: S.wet([a, b])
    if not lite: tryit(S, "sashes", lambda: sashes(S))
    for o in c.all_objects: o.visible_shadow = o.visible_diffuse = False
    for o in S.scene.objects:                                   # time stands still: only the camera's own motion blurs (saves a third of the frame time)
        if o.type in ('MESH', 'CURVES'): o.cycles.use_motion_blur = False
    S.look()      # last: it looks for lanterns and the camera
