"""Stand-in world for previews: flight/work/blockout.blend. Rough landmarks, trees and houses so scale and up/down read. Uses countries/<cc>/<cc>.blend instead when real=1."""
import sys, os, math
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "lib"))
import bpy, numpy as np, wscommon as ws, wedge as wd
ws.fresh(); sc = bpy.context.scene; bpy.context.preferences.filepaths.save_version = 0
COL = dict(jp=(.10, .22, .07), eg=(.55, .40, .22), **{"is": (.10, .13, .10)}, br=(.04, .17, .07), us=(.42, .17, .08), **{"in": (.24, .26, .10)}, au=(.42, .13, .05), ke=(.42, .30, .10))
rng = np.random.default_rng(1)
def mat(n, c, rough=.9, emit=0):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (*c, 1); b.inputs["Roughness"].default_value = rough
    if emit: b.inputs["Emission Color"].default_value = (*c, 1); b.inputs["Emission Strength"].default_value = emit
    return m
class Soup:
    def __init__(s): s.v, s.f, s.n = [], [], 0
    def add(s, v, f): s.v.append(np.asarray(v, float)); s.f += [tuple(i + s.n for i in q) for q in f]; s.n += len(v)
    def box(s, x, y, z, a, b, h, r=0.):
        c, q = math.cos(r), math.sin(r); s.add([(x + c * i * a / 2 - q * j * b / 2, y + q * i * a / 2 + c * j * b / 2, z + k * h) for k in (0, 1) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)])
    def lathe(s, x, y, z, prof, n=10):
        a = np.linspace(0, 2 * np.pi, n, endpoint=False); s.add([(x + r * math.cos(t), y + r * math.sin(t), z + h) for r, h in prof for t in a], [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(prof) - 1) for j in range(n)])
    def obj(s, name, m, c, smooth=False):
        if not s.v: return
        me = bpy.data.meshes.new(name); me.from_pydata(np.concatenate(s.v).tolist(), [], s.f); me.materials.append(m); o = bpy.data.objects.new(name, me); c.objects.link(o)
        if smooth: me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool))
def height(cc):
    k = ws.CODES.index(cc)
    def h(x, y):
        w = np.clip((ws.HALF - np.abs(np.arctan2(x, y))) * y / 60, 0, 1); z = 3 + 14 * w * wd.fbm(x / 160, y / 160, 6, k)
        if cc == "jp": z = z + w * 330 * np.clip(1 - np.hypot(x, y - 960) / 250, 0, 1) ** 1.6
        if cc == "is": z = z + w * 120 * wd.smooth(700, 1000, y) * (.6 + .5 * wd.fbm(x / 90, y / 90, 5, 9, ridged=True))
        if cc == "br":
            for cx, cy, r, H in ((120, 1010, 70, 150), (-130, 960, 110, 210), (30, 1080, 45, 90)): z = np.maximum(z, 3 + H * np.clip(1 - (np.hypot(x - cx, y - cy) / r) ** 2.2, 0, 1) ** .7)
            z = np.where((y > 780) & (np.abs(x - 20) < 90) & (y < 1000), np.minimum(z, 1), z)
        if cc == "us": z = z - w * 115 * wd.smooth(75, 25, np.abs(x - 45 * np.sin(y / 90)))
        if cc == "au": z = np.where((y > 800), np.minimum(z, 0.5), z); z = np.maximum(z, 45 * np.clip(1 - np.hypot(x / 90, (y - 520) / 45) ** 3, 0, 1) ** .4)
        return z
    return h
HM = {}
for cc in ws.CODES:
    c = bpy.data.collections.new("W_" + cc); h = height(cc); gx, gy = np.meshgrid(np.arange(-480, 481, 4.), np.arange(40, 1221, 4.), indexing="ij"); HM[cc] = h(gx, gy).astype(np.float32)
    parts = wd.build_wedge(cc, h, r=wd.axis(60, 1200, 6), u=wd.axis(-1, 1, 1 / 100), coll=c, mats=dict(terrain=mat("t_" + cc, COL[cc])), seed=ws.CODES.index(cc), face_rows=40)
    T, B, L, W = Soup(), Soup(), Soup(), Soup()
    n = dict(eg=250, us=500, au=500, ke=260, **{"is": 150}).get(cc, 1800)
    r = np.sqrt(rng.uniform(150 ** 2, 1180 ** 2, n)); a = rng.uniform(-.92, .92, n) * ws.HALF; x, y = r * np.sin(a), r * np.cos(a); z = h(x, y)
    for i in range(n):
        if z[i] < 1.2 and cc in ("au", "br"): continue
        s = rng.uniform(.6, 1.3)
        if cc == "ke": T.lathe(x[i], y[i], z[i], [(.3, 0), (.3, 5 * s), (6 * s, 6 * s), (5 * s, 7.5 * s), (0, 8 * s)], 6)
        else: T.lathe(x[i], y[i], z[i], [(.4, 0), (.4, 2 * s), (3.4 * s, 4 * s), (2.6 * s, 8 * s), (0, 10 * s)], 6)
    tz = lambda x, y: float(h(np.array([x]), np.array([y]))[0])
    def town(cx, cy, n, sp, hh, ww):
        for i in range(-n, n + 1):
            for j in range(-n, n + 1):
                if rng.random() < .8: X, Y = cx + i * sp + rng.normal(0, 1.5), cy + j * sp + rng.normal(0, 1.5); B.box(X, Y, tz(X, Y) - 1, ww * rng.uniform(.7, 1.1), ww * rng.uniform(.7, 1.1), hh * rng.uniform(.6, 1.6) + 1, rng.uniform(-.1, .1))
    if cc == "jp":
        town(90, 640, 5, 14, 6, 10); [L.box(-60, 800, tz(-60, 800) + i * 6, 12 - i, 12 - i, 1.2) or L.box(-60, 800, tz(-60, 800) + i * 6, 6, 6, 6) for i in range(5)]; [B.box(-300 + i * 25, 760, 3, 3, 3, 12) for i in range(25)]; B.box(0, 760, 15, 620, 10, 1.5)
    if cc == "eg":
        for cx, cy, b, H in ((-60, 930, 230, 139), (150, 860, 215, 136), (-240, 1010, 105, 65)): L.add([(cx - b / 2, cy - b / 2, 0), (cx + b / 2, cy - b / 2, 0), (cx + b / 2, cy + b / 2, 0), (cx - b / 2, cy + b / 2, 0), (cx, cy, H)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)])
        town(-80, 640, 5, 13, 5, 10); W.box(20, 735, 2.5, 560, 46, 1.6, -.1)
    if cc == "is": W.box(-60, 720, 0, 90, 60, 6); B.box(120, 700, tz(120, 700), 8, 14, 7); B.box(120, 709, tz(120, 700), 4, 4, 14)
    if cc == "br":
        town(-60, 740, 4, 26, 30, 18); W.box(20, 890, .8, 180, 220, .8); L.box(-130, 960, tz(-130, 960), 6, 6, 8); L.box(-130, 960, tz(-130, 960) + 8, 5, 5, 30); L.box(-130, 960, tz(-130, 960) + 28, 28, 4, 4)
    if cc == "in":
        L.box(0, 960, 3, 95, 95, 7); L.box(0, 960, 10, 57, 57, 30); L.lathe(0, 960, 40, [(9, 0), (9, 6), (12, 12), (10, 20), (4, 28), (.4, 34)], 20)
        for sx in (-1, 1):
            for sy in (-1, 1): L.lathe(sx * 44, 960 + sy * 44, 8, [(3, 0), (2.4, 35), (3, 36), (2, 41), (0, 44)], 10)
            B.box(sx * 130, 960, 3, 40, 40, 26)
        W.box(0, 830, 3.4, 12, 200, .6); town(-60, 640, 6, 13, 6, 10)
    if cc == "au":
        W.box(0, 1000, 1, 780, 380, .6)
        for i, (cx, H) in enumerate(((-60, 67), (-35, 55), (-10, 40))): L.lathe(cx, 960, 6, [(22, 0), (20, H * .4), (12, H * .75), (0, H)], 9)
        for i in range(41):
            t = i / 40; X = 60 + 250 * t; Z = 4 * 78 * t * (1 - t) + 8; B.box(X, 1020, Z, 9, 14, 5); B.box(X, 1020, 48, 9, 24, 2)
        for i in range(16): B.box(-260 + i * 14, 900 + rng.uniform(-40, 40), 1, 12, 12, rng.uniform(60, 190)) if -260 + i * 14 < -110 else None
    if cc == "ke": W.box(0, 780, 1.6, 640, 34, 1.4, .12); [B.lathe(-90 + 9 * math.cos(q), 660 + 9 * math.sin(q), tz(-90, 660), [(2.4, 0), (2.4, 1.6), (0, 2.6)], 8) for q in np.linspace(0, 6, 10)]; L.lathe(110, 850, 70, [(1.2, 0), (1.2, 1.4), (2, 6), (9, 17), (10, 23), (6, 29), (0, 31)], 14)
    T.obj(cc + "_trees", mat("tr_" + cc, {"ke": (.10, .14, .03), "is": (.06, .10, .03)}.get(cc, (.03, .10, .02))), c); B.obj(cc + "_bld", mat("b_" + cc, {"au": (.35, .4, .45), "eg": (.5, .38, .25), "jp": (.2, .2, .23)}.get(cc, (.6, .5, .42))), c)
    L.obj(cc + "_land", mat("l_" + cc, {"eg": (.62, .5, .33), "jp": (.5, .06, .03), "us": (.4, .2, .1), "ke": (.8, .15, .05)}.get(cc, (.8, .78, .72)), .6), c, cc in ("in", "au")); W.obj(cc + "_wat", mat("w_" + cc, (.02, .10, .13), .08), c)
    for ob in c.objects:
        if ob.name.endswith("_terrain") and cc == "jp":            # snow cap
            nt = ob.data.materials[0].node_tree; g = nt.nodes.new("ShaderNodeNewGeometry"); tc = nt.nodes.new("ShaderNodeTexCoord"); sp = nt.nodes.new("ShaderNodeSeparateXYZ"); m = nt.nodes.new("ShaderNodeMapRange"); m.inputs[1].default_value, m.inputs[2].default_value = 170, 210; mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"
            nt.links.new(tc.outputs["Object"], sp.inputs[0]); nt.links.new(sp.outputs[2], m.inputs[0]); nt.links.new(m.outputs[0], mx.inputs[0]); mx.inputs[6].default_value = (*COL["jp"], 1); mx.inputs[7].default_value = (.85, .87, .9, 1); nt.links.new(mx.outputs[2], nt.nodes["Principled BSDF"].inputs["Base Color"])
    e = bpy.data.objects.new("RIG_" + cc, None); e.instance_type = "COLLECTION"; e.instance_collection = c; e.rotation_mode = "QUATERNION"; sc.collection.objects.link(e)
ws.look(sc)
cl = bpy.data.objects["WS_CLOUD_STUB"]; me = cl.data                      # puffy cloud sea so speed and height read
g = 161; X, Y = np.meshgrid(np.sinh(np.linspace(-4.2, 4.2, g)) * 1500, np.sinh(np.linspace(-4.2, 4.2, g)) * 1500, indexing="ij"); Z = -900 + 170 * wd.fbm(X / 900, Y / 900, 5, 4) ; me2 = bpy.data.meshes.new("cl"); me2.from_pydata(np.stack([X, Y, Z], -1).reshape(-1, 3).tolist(), [], [(i * g + j, (i + 1) * g + j, (i + 1) * g + j + 1, i * g + j + 1) for i in range(g - 1) for j in range(g - 1)]); me2.polygons.foreach_set("use_smooth", np.ones(len(me2.polygons), bool)); me2.materials.append(me.materials[0]); cl.data = me2
cm = bpy.data.meshes.new("CORE"); import bmesh; bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=20, radius=45); bm.to_mesh(cm); bm.free(); cm.materials.append(mat("core", (1, .42, .10), 1, 14)); co = bpy.data.objects.new("CORE", cm); sc.collection.objects.link(co); co.visible_shadow = False
p = bpy.data.lights.new("CORE_L", "POINT"); p.energy = 6e7; p.color = (1, .55, .25); p.shadow_soft_size = 45; lo = bpy.data.objects.new("CORE_L", p); lo.parent = co; sc.collection.objects.link(lo)
ws.camera("FLY", (0, -2000, 900), (0, 0, 0), 24); sc.camera = bpy.data.objects["FLY"]; bpy.data.objects["FLY"].rotation_mode = "QUATERNION"; ws.save("flight/work/blockout.blend"); np.savez_compressed(os.path.join(ROOT, "flight", "work", "heights.npz"), **HM); print("BLOCKOUT", len(bpy.data.objects))
