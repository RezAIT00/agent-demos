"""builds work/LIFE/proto.blend: all animals and small things at real size, +Y = forward, +Z = up, metres. Nothing animated here.
finch  : LIFE_finch_rig (bones legs, body, head) + LIFE_finch (perched), LIFE_finch_fly_rig + LIFE_finch_fly (legs tucked) + wing pieces.   crow: body + wing pieces
wing pieces: *_arm_R/_L origin = shoulder, *_hand_R/_L origin = wrist (offset from the shoulder stored in object["wrist"])"""
import bpy, bmesh, sys, os, math, numpy as np
from mathutils import Matrix, Vector
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); D = R + "/assets/other/LIFE"; rng = np.random.default_rng(7)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; COL = bpy.data.collections.new("PROTO"); sc.collection.children.link(COL)
def add(n, me): o = bpy.data.objects.new(n, me); COL.objects.link(o); return o
# ---------- materials
def mat(n, base=None, img=None, rough=.6, spec=.35, trans=0.0, tint=(1, 1, 1), attr=None, hsv=None, trans_tint=None):
    m = bpy.data.materials.new("LIFE_" + n); m.use_nodes = True; N, K = m.node_tree.nodes, m.node_tree.links; b = N.get("Principled BSDF"); out = N.get("Material Output"); b.inputs["Roughness"].default_value = rough; b.inputs["Specular IOR Level"].default_value = spec; src = None
    if img:
        t = N.new("ShaderNodeTexImage"); t.image = img; src = t.outputs[0]
        if hsv: h = N.new("ShaderNodeHueSaturation"); h.inputs["Hue"].default_value, h.inputs["Saturation"].default_value, h.inputs["Value"].default_value = hsv; K.new(src, h.inputs["Color"]); src = h.outputs[0]
        g = N.new("ShaderNodeMix"); g.data_type = "RGBA"; g.blend_type = "MULTIPLY"; g.inputs["Factor"].default_value = 1; K.new(src, g.inputs["A"]); g.inputs["B"].default_value = (*tint, 1); src = g.outputs["Result"]
    if attr: t = N.new("ShaderNodeAttribute"); t.attribute_name = attr; src = t.outputs["Color"]
    if src: K.new(src, b.inputs["Base Color"])
    elif base: b.inputs["Base Color"].default_value = (*base, 1)
    if trans:
        tr = N.new("ShaderNodeBsdfTranslucent"); mx = N.new("ShaderNodeMixShader"); mx.inputs[0].default_value = trans; K.new(b.outputs[0], mx.inputs[1]); K.new(tr.outputs[0], mx.inputs[2]); K.new(mx.outputs[0], out.inputs["Surface"])
        if src and not trans_tint: K.new(src, tr.inputs["Color"])
        else: tr.inputs["Color"].default_value = (*(trans_tint or base), 1)
    return m
def image(folder, key=""):
    f = sorted(x for x in os.listdir(f"{D}/{folder}") if x.endswith(".png") and key in x)[0]; i = bpy.data.images.load(f"{D}/{folder}/{f}"); i.name = "LIFE_" + folder; return i
# ---------- scan -> mesh
def scan(n, name, keep, tris, X, m, smooth=True):
    """X = 4x4 numpy, applied to scan coords. keep = function of scan coords -> bool mask per vertex"""
    d = np.load(f"{R}/work/LIFE/{n}.npz"); v, f, uv = d["v"], d["f"], d["uv"]; k = keep(v); f = f[k[f].all(1)]; me = bpy.data.meshes.new("LIFE_" + name); w = v @ X[:3, :3].T + X[:3, 3]
    used = np.unique(f); mp = np.full(len(v), -1); mp[used] = np.arange(len(used)); f = mp[f]; w = w[used]; uv = uv[used]; me.from_pydata(w.tolist(), [], f.tolist()); L = me.uv_layers.new(name="UV"); L.data.foreach_set("uv", uv[f.ravel()].ravel())
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7 + abs(X[:3, :3]).max() * 1e-4)
    # drop loose crumbs
    seen = set(); groups = []
    for q in bm.verts:
        if q in seen: continue
        st, g = [q], []; seen.add(q)
        while st:
            a = st.pop(); g.append(a)
            for e in a.link_edges:
                b = e.other_vert(a)
                if b not in seen: seen.add(b); st.append(b)
        groups.append(g)
    big = max(len(g) for g in groups); bmesh.ops.delete(bm, geom=[q for g in groups if len(g) < big * .02 for q in g], context="VERTS"); bm.to_mesh(me); bm.free()
    o = add("LIFE_" + name, me); me.materials.append(m); md = o.modifiers.new("d", "DECIMATE"); md.ratio = min(1, tris / max(1, len(me.polygons))); e = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); old = o.data; o.data = e; bpy.data.meshes.remove(old); e.name = "LIFE_" + name
    e.polygons.foreach_set("use_smooth", [smooth] * len(e.polygons)); print("SCAN", name, len(e.polygons), "tris, crumbs", len(groups) - 1, "size", np.round(np.array(o.dimensions), 4)); return o
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
# ---------- finch (scan of a corn bunting, scaled to a 14.5 cm house finch)
S = .0553; perch = np.array([.215, 4.53, .175])          # branch top between the feet, scan coords
X = np.eye(4); X[:3, :3] = S * np.diag([-1, -1, 1]); X[:3, 3] = -X[:3, :3] @ perch        # turned so it faces +Y, feet at the origin
ax0, ax1 = np.array([-.33, 4.53, -.03]), np.array([.80, 4.53, .10])                        # branch axis
def bird_only(v, r=.150):
    u = ax1 - ax0; t = np.clip(((v - ax0) @ u) / (u @ u), -1, 2)[:, None]; q = np.linalg.norm(v - (ax0 + t * u), axis=1); return (q > r) & ~((v[:, 0] < -.02) & (v[:, 2] < .12) & (v[:, 1] < 4.95)) & ~((v[:, 2] < .02) & (v[:, 1] < 4.95))
im = image("emberiza_calandra"); MF = mat("finch", img=im, rough=.78, spec=.2, tint=(.80, .74, .68), hsv=(.5, 1.05, .92))
def rig(name, ob, neck, hip):
    ar = bpy.data.armatures.new("LIFE_" + name); ao = add("LIFE_" + name, ar); bpy.context.view_layer.objects.active = ao; bpy.ops.object.mode_set(mode="EDIT"); bs = {}
    for n, h, pa in (("legs", (0, 0, 0), None), ("body", hip, "legs"), ("head", neck, "body")): b = ar.edit_bones.new(n); b.head = h; b.tail = Vector(h) + Vector((0, 0, .02)); b.roll = 0; b.parent = bs.get(pa); bs[n] = b
    bpy.ops.object.mode_set(mode="OBJECT"); v = np.array([q.co[:] for q in ob.data.vertices]); a = np.array([0, .435, .90]); s = (v - np.array(neck)) @ a; wh = ss(-.012, .008, s) * (v[:, 2] > neck[2] - .03); wl = (1 - ss(.012, .024, v[:, 2])) * (abs(v[:, 1]) < .02) * (np.hypot(v[:, 0], v[:, 1]) < .035)
    for n, w in (("legs", wl * (1 - wh)), ("body", (1 - wl) * (1 - wh)), ("head", wh)):
        g = ob.vertex_groups.new(name=n)
        for i in np.nonzero(w > 1e-3)[0]: g.add([int(i)], float(w[i]), "REPLACE")
    ob.parent = ao; ob.modifiers.new("rig", "ARMATURE").object = ao; return ao
NECK = X[:3, :3] @ np.array([.255, 4.33, 1.16]) + X[:3, 3]; HIP = X[:3, :3] @ np.array([.22, 4.75, .32]) + X[:3, 3]; print("neck", NECK, "hip", HIP)
f1 = scan("emberiza_calandra", "finch", lambda v: bird_only(v) & (((v[:, 2] - perch[2]) * S > .0012) | (v[:, 1] > 4.93)), 14000, X, MF)
# toes: 3 forward, 1 back, on a flat rim
vv = np.array([q.co[:] for q in f1.data.vertices]); low = vv[(vv[:, 2] < .0045) & (abs(vv[:, 1]) < .02)]; feet = [np.median(low[low[:, 0] * sg > 0], 0) for sg in (1, -1) if (low[:, 0] * sg > 0).sum() > 3]; print("feet", np.round(feet, 4))
uvl = f1.data.uv_layers[0].data; legs = [l.index for l in f1.data.loops if vv[l.vertex_index][2] < .008 and abs(vv[l.vertex_index][1]) < .02]; UVL = np.median([uvl[i].uv[:] for i in legs[:1]], 0) if legs else (0, 0); bm = bmesh.new(); bm.from_mesh(f1.data); n0 = len(bm.faces)
for c in feet:
    for a, l in ((-25, .011), (0, .013), (25, .011), (180, .009)):
        d = Vector((math.sin(math.radians(a)), math.cos(math.radians(a)), 0)); r = bmesh.ops.create_cone(bm, segments=5, radius1=.0008, radius2=.0004, depth=l, cap_ends=True); M = Matrix.Translation(Vector((c[0], c[1], .0008)) + d * l / 2) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4(); bmesh.ops.transform(bm, matrix=M, verts=r["verts"])
lay = bm.loops.layers.uv.active; bm.faces.ensure_lookup_table(); [setattr(l[lay], "uv", UVL) for q in bm.faces[n0:] for l in q.loops]; bm.to_mesh(f1.data); bm.free(); rig("finch_rig", f1, NECK, HIP)
f2 = scan("emberiza_calandra", "finch_fly", lambda v: bird_only(v) & (v[:, 2] > .30) | (bird_only(v) & (v[:, 1] > 4.95)), 6000, X, MF)
# flight attitude: body axis level. pitch forward 47 deg about X, centred on the shoulders
sh = X[:3, :3] @ np.array([.22, 4.62, .80]) + X[:3, 3]; P = Matrix.Rotation(math.radians(-47), 4, "X") @ Matrix.Translation(-Vector(sh)); f2.data.transform(P); neck2 = P @ Vector(NECK)
rf = rig("finch_fly_rig", f2, tuple(neck2), (0, 0, 0))
for g in f2.vertex_groups:
    if g.name == "legs": g.remove(range(len(f2.data.vertices)))
bd = f2.vertex_groups["body"]; hd = f2.vertex_groups["head"]; v = np.array([q.co[:] for q in f2.data.vertices]); wh = ss(-.010, .010, v[:, 1] - neck2[1])
for i in range(len(v)): bd.add([i], float(1 - wh[i]), "REPLACE"); hd.add([i], float(wh[i]), "REPLACE")
# ---------- feathered wings
def feathers(bm, cl, items, col, seg=6):
    """items: (root xyz, angle deg back from the span axis, length, width, z lift, shade)"""
    for (r, ang, L, W, lift, sh) in items:
        a = math.radians(ang); d = np.array([math.cos(a), -math.sin(a), 0]); n = np.array([math.sin(a), math.cos(a), 0]); row = []
        for i in range(seg + 1):
            t = i / seg; w = W * (.55 + .45 * min(1, t * 3)) * (1 if t < .72 else max(.12, math.sqrt(max(0, 1 - ((t - .72) / .29) ** 2)))); c = np.array(r) + d * L * t + np.array([0, 0, lift - .035 * L * t * t]); row.append([bm.verts.new(c + n * w * s + np.array([0, 0, -.12 * w * abs(s)])) for s in (-.62, 0, .38)])
        for i in range(seg):
            for j in range(2):
                q = bm.faces.new((row[i][j], row[i][j + 1], row[i + 1][j + 1], row[i + 1][j])); e = 1.55 if j == 1 else 1.0
                for l in q.loops: l[cl] = (*[min(1, c * sh * e) for c in col], 1)
def slab(bm, cl, x0, x1, lead, chord, thick, col, nx=6, ny=7, z=0, sweep=0):
    g = []
    for i in range(nx + 1):
        t = i / nx; x = x0 + (x1 - x0) * t; ch = chord[0] + (chord[1] - chord[0]) * t; th = thick[0] + (thick[1] - thick[0]) * t; ly = lead[0] + (lead[1] - lead[0]) * t; ring = []
        for k in range(2 * ny): u = k / ny * math.pi; c = (1 - math.cos(u)) / 2; ring.append(bm.verts.new((x, ly - ch * c, z + (th if k <= ny else -th * .35) * abs(math.sin(u)) ** .7 * (1 - .6 * c))))
        g.append(ring)
    for i in range(nx):
        for k in range(2 * ny):
            q = bm.faces.new((g[i][k], g[i + 1][k], g[i + 1][(k + 1) % (2 * ny)], g[i][(k + 1) % (2 * ny)])); s = .8 + .4 * rng.random()
            for l in q.loops: l[cl] = (*[c * s for c in col], 1)
def wing(name, arm, prim, sec, tert, cov, col, colc, m, wrist):
    """right wing, mirrored for the left. arm: slab args"""
    out = {}
    for part in ("arm", "hand"):
        for side in (1, -1):
            me = bpy.data.meshes.new(f"LIFE_{name}_{part}_{'R' if side > 0 else 'L'}"); bm = bmesh.new(); cl = bm.loops.layers.float_color.new("col")
            if part == "arm": feathers(bm, cl, sec + tert, col); slab(bm, cl, *arm, colc)
            else: feathers(bm, cl, prim, col); slab(bm, cl, *cov, colc)
            if side < 0: bmesh.ops.scale(bm, vec=(-1, 1, 1), verts=bm.verts); bmesh.ops.reverse_faces(bm, faces=bm.faces)
            for q in bm.faces: q.smooth = True
            bm.to_mesh(me); bm.free(); me.materials.append(m); o = add(me.name, me); o["wrist"] = (wrist[0] * side, wrist[1], wrist[2]); out[part + ("R" if side > 0 else "L")] = o
    return out
MW = mat("finch_wing", attr="col", rough=.6, spec=.3, trans=.30)
r_ = lambda a=.12: 1 + a * (2 * rng.random() - 1); wr = (.034, .006, 0)
prim = [((.0 + .0012 * i, -.0005 * i, 0), 78 - 8.6 * i, (.052 + .0135 * math.sin(i / 8 * 2.1)) * r_(.03), .0128 - .0004 * i, .0006 * i, r_()) for i in range(9)]
sec = [((.034 - .0052 * i, .002, 0), 82 + 2.2 * i, .049 * r_(.04), .0125, -.0004 * i, r_()) for i in range(6)]; tert = [((.004 - .003 * i, 0, .001), 96 + 5 * i, .040 - .004 * i, .011, .0012, 1.2 * r_()) for i in range(3)]
wing("finch", (-.004, .036, (.007, .010), (.026, .024), (.0055, .0032)), prim, sec, tert, (-.002, .026, (.004, -.001), (.018, .008), (.003, .001)), (.085, .058, .038), (.13, .090, .058), MW, wr)
# ---------- American crow: 0.46 m long, 0.93 m span
MC = mat("crow", attr="col", rough=.42, spec=.55, trans=.06); K = (.012, .012, .015); bm = bmesh.new(); cl = bm.loops.layers.float_color.new("col"); prof = [(.245, .002, .004), (.225, .008, -.002), (.195, .013, .002), (.180, .024, .008), (.155, .033, .012), (.125, .034, .010), (.095, .038, .004), (.05, .053, -.004), (0, .058, -.010), (-.06, .052, -.010), (-.12, .034, -.004), (-.17, .018, .002), (-.20, .006, .004)]; g = []
for y, r, z in prof: g.append([bm.verts.new((r * math.cos(a), y, z + r * .92 * math.sin(a))) for a in np.linspace(0, 2 * math.pi, 16, endpoint=False)])
for i in range(len(g) - 1):
    for k in range(16): bm.faces.new((g[i][k], g[i][(k + 1) % 16], g[i + 1][(k + 1) % 16], g[i + 1][k]))
for q in bm.faces:
    for l in q.loops: l[cl] = (*K, 1)
def tail(n, L, W, spread, y, z): return [((0 + .004 * (i - n / 2), y, z), 90 - (i - (n - 1) / 2) * spread, L * (1 - .10 * abs((i - (n - 1) / 2) / (n / 2)) ** 2), W, .001 * (n / 2 - abs(i - n / 2)), r_()) for i in range(n)]
feathers(bm, cl, tail(11, .175, .034, 4.2, -.135, .002), K)
for q in bm.faces: q.smooth = True
me = bpy.data.meshes.new("LIFE_crow"); bm.to_mesh(me); bm.free(); me.materials.append(MC); add("LIFE_crow", me); wr = (.165, .030, 0)
prim = [((.0 + .007 * i, -.002 * i, 0), 74 - 8.2 * i, (.205 + .070 * math.sin(i / 9 * 2.2)) * r_(.02), .046 - .0018 * i, .002 * i, r_()) for i in range(10)]
sec = [((.165 - .0175 * i, .012, 0), 80 + 1.8 * i, .170 * r_(.03), .042, -.001 * i, r_()) for i in range(9)]; tert = [((.01 - .012 * i, 0, .003), 95 + 6 * i, .14 - .015 * i, .045, .004, r_()) for i in range(3)]
wing("crow", (-.02, .175, (.030, .046), (.11, .10), (.022, .012)), prim, sec, tert, (-.01, .13, (.018, -.006), (.075, .03), (.011, .004)), K, K, MC, wr)
# ---------- small white butterfly, 47 mm span
MB = mat("white", img=image("pieris_small"), rough=.65, spec=.2, trans=.45, tint=(1, 1, .97), hsv=(.5, .42, 1.12)); sB = .047 / 8.159; XB = np.eye(4) * sB; XB[3, 3] = 1
d = np.load(f"{R}/work/LIFE/pieris_small.npz")["v"]; print("butterfly wing verts", (abs(d[:, 2]) < .02).sum(), "head at y", d[abs(d[:, 0]) > 0][:, 1].max())
flat = lambda v: (abs(v[:, 2] + .04) < .035)
for s, t in ((1, "R"), (-1, "L")): scan("pieris_small", "white_wing_" + t, lambda v, s=s: flat(v) & (v[:, 0] * s > .12), 3000, XB, MB)
scan("pieris_small", "white_body", lambda v: (abs(v[:, 0]) < .75) & ~(flat(v) & (abs(v[:, 0]) > .30)) | ((v[:, 1] > .9) & (v[:, 2] > .02)), 900, XB, MB)
# ---------- hoverfly 11 mm, bee 13 mm, fly 7 mm. wings beat 120-200 Hz: seen as a faint fan
imh = image("syrphus_ribesii"); MH = mat("hoverfly", img=imh, rough=.45, spec=.5, tint=(1, .82, .5)); MBee = mat("bee", img=imh, rough=.7, spec=.3, tint=(.50, .27, .10)); MFl = mat("fly", base=(.018, .018, .020), rough=.35, spec=.6)
MG = bpy.data.materials.new("LIFE_wingblur"); MG.use_nodes = True; N, Kk = MG.node_tree.nodes, MG.node_tree.links; N.remove(N["Principled BSDF"]); tr, tl, mx = N.new("ShaderNodeBsdfTransparent"), N.new("ShaderNodeBsdfTranslucent"), N.new("ShaderNodeMixShader"); mx.inputs[0].default_value = .16; tl.inputs[0].default_value = (.75, .72, .65, 1); Kk.new(tr.outputs[0], mx.inputs[1]); Kk.new(tl.outputs[0], mx.inputs[2]); Kk.new(mx.outputs[0], N["Material Output"].inputs["Surface"])
sH = .011 / 13.5; XH = np.zeros((4, 4)); XH[3, 3] = 1; XH[:3, :3] = sH * np.array([[0, -1, 0], [1, 0, 0], [0, 0, 1]]); XH[:3, 3] = -XH[:3, :3] @ np.array([-.3, .1, 1.2])     # head was +X
def fan(o, L, c, up=.35):
    bm = bmesh.new(); bm.from_mesh(o.data)
    for s in (1, -1):
        for a0 in (-50, 35):                        # two stroke-reversal sheets, that is where the blur is densest
            r0 = [bm.verts.new((s * L * .12, L * .10, L * up * .5)), bm.verts.new((s * L * .12, L * .02, L * up * .5))]; e = math.radians(a0)
            for t in (.4, .75, 1.0): w = (.13, .17, .06)[int(t * 2.6) - 1 if t < 1 else 2] * L; r1 = [bm.verts.new((s * L * t * math.cos(e) + s * L * .1, L * .08 + w, L * up * .5 + L * t * math.sin(e))), bm.verts.new((s * L * t * math.cos(e) + s * L * .1, L * .08 - w * 1.3, L * up * .5 + L * t * math.sin(e)))]; q = bm.faces.new((r0[0], r0[1], r1[1], r1[0])); q.material_index = 1; r0 = r1
    bm.to_mesh(o.data); bm.free(); o.data.materials.append(MG)
body = lambda v: abs(v[:, 1] - .1) < 3.0
h = scan("syrphus_ribesii", "hoverfly", lambda v: body(v) & (v[:, 2] > -.9), 2500, XH, MH); fan(h, .0095, 1)
b = scan("syrphus_ribesii", "bee", lambda v: body(v) & (v[:, 2] > -.9), 2500, XH * np.array([[1.25] * 4, [1.12] * 4, [1.2] * 4, [1] * 4]), MBee); fan(b, .0092, 1)
b = scan("syrphus_ribesii", "fly", lambda v: body(v), 2500, XH * np.array([[.92] * 4] * 3 + [[1] * 4]), MFl); fan(b, .0092, 1)
# ---------- gnat 2.2 mm (body + blurred wings), and a thistle seed 22 mm
MGn = mat("gnat", base=(.10, .08, .06), rough=.5, spec=.5, trans=.5, trans_tint=(.55, .45, .30)); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1); bmesh.ops.scale(bm, vec=(.00026, .0011, .00030), verts=bm.verts); me = bpy.data.meshes.new("LIFE_gnat"); bm.to_mesh(me); bm.free(); me.materials.append(MGn); o = add("LIFE_gnat", me); fan(o, .0018, 1)
MS = mat("seed_hair", base=(.85, .83, .78), rough=.35, spec=.5, trans=.55, trans_tint=(.9, .88, .82)); bm = bmesh.new()
for i in range(75):
    z = 1 - 1.35 * (i + .5) / 75; a = i * 2.39996; r = math.sqrt(max(0, 1 - z * z)); d = Vector((r * math.cos(a), r * math.sin(a), z)); L = .0105 * r_(.18); c = bmesh.ops.create_cone(bm, segments=3, radius1=.000032, radius2=.000015, depth=L, cap_ends=False); bmesh.ops.transform(bm, matrix=Matrix.Translation(d * L / 2) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4(), verts=c["verts"])
c = bmesh.ops.create_cone(bm, segments=5, radius1=.0004, radius2=.0002, depth=.0032, cap_ends=True); bmesh.ops.translate(bm, vec=(0, 0, -.0022), verts=c["verts"]); me = bpy.data.meshes.new("LIFE_seed"); bm.to_mesh(me); bm.free(); me.materials.append(MS); add("LIFE_seed", me)
for o in COL.objects: print("PROTO", o.name, o.type, len(o.data.polygons) if o.type == "MESH" else "", np.round(np.array(o.dimensions) * 100, 2), "cm")
bpy.ops.wm.save_as_mainfile(filepath=R + "/work/LIFE/proto.blend"); bpy.ops.file.make_paths_relative(); bpy.ops.wm.save_mainfile()
