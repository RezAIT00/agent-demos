"""Life in Egypt: camel caravan, tourists on camels, donkeys, riverside market, fishermen, crop sand, blown sand."""
from common import *
from wisps import *
from stagekit import glow, pools
import people as pp
HO = "countries/eg/handoff.json"; ED = "countries/eg/assets/"
_g = {}
def hz(x, y):
    """1 m height grid for x -330..330, y 420..860"""
    if np.min(y) < 422 or np.max(y) > 858: r = L.wide(x, y); return r if np.ndim(r) else float(r)
    if not _g: X, Y = np.meshgrid(np.arange(-330, 331.), np.arange(420, 861.), indexing="ij"); _g.update(cached("fast", L.__file__, lambda: dict(h=L.height(X, Y)), L.H + "/assets"))
    a = _g["h"]; x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float)); u, v = np.clip(x + 330, 0, 659.99), np.clip(y - 420, 0, 439.99); i, j = u.astype(int), v.astype(int); fx, fy = u - i, v - j; r = (a[i, j] * (1 - fy) + a[i, j + 1] * fy) * (1 - fx) + (a[i + 1, j] * (1 - fy) + a[i + 1, j + 1] * fy) * fx; return r if r.ndim else float(r)
def pose_group():
    """object -> pose t of a collection of 16 walk poses, t = frame * rate + phase; the two nearest poses are blended point by point, so it is smooth at any fraction of a frame"""
    ng = bpy.data.node_groups.get("eg_POSE")
    if ng: return ng
    ng = bpy.data.node_groups.new("eg_POSE", "GeometryNodeTree"); I = ng.interface; I.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry"); I.new_socket("Source", in_out="INPUT", socket_type="NodeSocketCollection"); [I.new_socket(n, in_out="INPUT", socket_type="NodeSocketFloat") for n in ("Rate", "Phase")]; I.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry"); N, K = ng.nodes, ng.links; gi, go = N.new("NodeGroupInput"), N.new("NodeGroupOutput")
    def M(op, a, b=0.): m = N.new("ShaderNodeMath"); m.operation = op; [K.new(v, m.inputs[i]) if hasattr(v, "links") else setattr(m.inputs[i], "default_value", v) for i, v in enumerate((a, b))]; return m.outputs[0]
    t = M("FLOORED_MODULO", M("ADD", M("MULTIPLY", N.new("GeometryNodeInputSceneTime").outputs["Frame"], gi.outputs["Rate"]), gi.outputs["Phase"]), 16.); k = M("FLOOR", t); fr = M("SUBTRACT", t, k); k2 = M("FLOORED_MODULO", M("ADD", k, 1.), 16.)
    ci = N.new("GeometryNodeCollectionInfo"); ci.inputs["Separate Children"].default_value = True; ci.inputs["Reset Children"].default_value = True; K.new(gi.outputs["Source"], ci.inputs[0]); p = N.new("GeometryNodePoints"); p.inputs["Count"].default_value = 1
    def pose(k): ip = N.new("GeometryNodeInstanceOnPoints"); ip.inputs["Pick Instance"].default_value = True; K.new(p.outputs[0], ip.inputs["Points"]); K.new(ci.outputs[0], ip.inputs["Instance"]); K.new(k, ip.inputs["Instance Index"]); r = N.new("GeometryNodeRealizeInstances"); K.new(ip.outputs[0], r.inputs[0]); return r.outputs[0]
    A, B_ = pose(k), pose(k2); si = N.new("GeometryNodeSampleIndex"); si.data_type = "FLOAT_VECTOR"; si.domain = "POINT"; po = N.new("GeometryNodeInputPosition"); K.new(B_, si.inputs["Geometry"]); K.new(po.outputs[0], next(i for i in si.inputs if i.name == "Value" and i.enabled)); K.new(N.new("GeometryNodeInputIndex").outputs[0], si.inputs["Index"])
    mx = N.new("ShaderNodeVectorMath"); mx.operation = "SUBTRACT"; K.new(next(o for o in si.outputs if o.enabled), mx.inputs[0]); K.new(po.outputs[0], mx.inputs[1]); sc = N.new("ShaderNodeVectorMath"); sc.operation = "SCALE"; K.new(mx.outputs[0], sc.inputs[0]); K.new(fr, sc.inputs["Scale"]); sp = N.new("GeometryNodeSetPosition"); K.new(A, sp.inputs["Geometry"]); K.new(sc.outputs[0], sp.inputs["Offset"]); K.new(sp.outputs[0], go.inputs[0]); return ng
def animal(name, src, P, v, f0, s0, cyc, ph, scl, coll, lat=0.):
    """walks polyline P (n,2) at v m/s, at arc s0 on frame f0"""
    o = bpy.data.objects.new(name, bpy.data.meshes.new(name)); coll.objects.link(o); md = o.modifiers.new("pose", "NODES"); md.node_group = pose_group()
    for it in md.node_group.interface.items_tree:
        if it.in_out == "INPUT" and it.name in ("Source", "Rate", "Phase"): getattr(md.properties.inputs, it.identifier).value = {"Source": src, "Rate": 16. / cyc, "Phase": ph}[it.name]
    arc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; o.scale = (scl,) * 3; at = lambda s: np.array([np.interp(s, arc, P[:, k]) for k in (0, 1)])
    for f in range(1, 1802, 45):
        s = np.clip(s0 + v * (f - f0) / 30., 1, arc[-1] - 1); c, d = at(s), at(s + .8) - at(s - .8); d /= np.linalg.norm(d); c = c + np.array([-d[1], d[0]]) * lat; pit = math.atan2(hz(*(c + d * 1.2)) - hz(*(c - d * 1.2)), 2.4); o.location = (*c, hz(*c) - .02); yw = math.atan2(d[0], -d[1]); yw += 2 * math.pi * round((o.rotation_euler[2] - yw) / (2 * math.pi)) if f > 1 else 0; o.rotation_euler = (-pit * .8, 0, yw); o.keyframe_insert("location", frame=f); o.keyframe_insert("rotation_euler", frame=f)
    for l in o.animation_data.action.layers:
        for st in l.strips:
            for bg in st.channelbags:
                for fc in bg.fcurves:
                    for kp in fc.keyframe_points: kp.interpolation = "LINEAR"
    return o
def mstripe(name, cols, sc=9., rough=.95):
    """handwoven stripes with a few geometric bands"""
    g = mat("eg_" + name); u = g.uv(); k = (u.x * sc); r = g.white(g.math("FLOOR", k) + g.math("FLOOR", g.attr("rnd") * 97)); c = g.ramp(r, [(i / (len(cols) - 1), c) for i, c in enumerate(cols)], "CONSTANT"); z = g.math("PINGPONG", u.y * sc * 2.2, .5) * 2; c = g.mix(c, cols[-1], ((k.frac() - .5).abs() * 2).lt(z * .7) * r.gt(.6)); n = g.noise(g.pos(), 3., 5, .6); return g.out(g.bsdf(g.hsv(c, .5, 1., g.map(n, .3, .7, .7, 1.1)), rough, g.bump(g.wave(u, 40 * sc / 9, 0), .004, .5)))
def cloth(b, P, mt, uv=None): P = np.asarray(P); b.grid(P, mt, np.stack(np.meshgrid(np.linspace(0, 1, P.shape[0]), np.linspace(0, 1, P.shape[1]), indexing="ij"), -1) if uv is None else uv, smooth=True)
def ball(b, c, r, mt, M): th, fi = np.meshgrid(np.linspace(0, 2 * np.pi, 9), np.linspace(0, np.pi, 6), indexing="ij"); b.grid(np.array(c) + r * np.stack([np.sin(fi) * np.cos(th), np.sin(fi) * np.sin(th), np.cos(fi)], -1), mt, M=M, flip=True)
def beasts(rng):
    D = np.load(L.H + "/assets/animals.npz"); g = mat("eg_camel"); c = g.img(ED + "camel_col.jpg", g.uv()); r = g.rand(); g.out(g.bsdf(g.hsv(c, .5, .95, g.map(r, 0, 1, .75, 1.25)), .9, g.bump(g.noise(g.obj(), 38., 4, .7), .012, .7, g.nmap(g.img(ED + "camel_nor.jpg", g.uv(), True), .8)))); cm = g.m; g = mat("eg_donkey"); c = g.img(ED + "donkey_col.jpg", g.uv()); g.out(g.bsdf(g.hsv(c, .5, 1., g.map(g.rand(), 0, 1, .7, 1.2)), .9, g.bump(g.noise(g.obj(), 40., 4, .7), .01, .7))); dm = g.m
    red = mstripe("weave_red", [(.42, .035, .030), (.55, .30, .06), (.10, .025, .03), (.42, .035, .030), (.62, .50, .32)]); blu = mstripe("weave_blue", [(.05, .10, .24), (.50, .42, .30), (.36, .05, .04), (.05, .10, .24), (.55, .30, .07)]); jute = flat("eg_jute", (.36, .25, .13), .95); wood = flat("eg_saddlewood", (.17, .095, .05), .7); rope = flat("eg_rope", (.42, .33, .20), .9); out = {}
    for kind, key, ms, mt in (("cargo", "camel", [cm], 1), ("rider", "camel", [cm], 1), ("donkey", "donkey", [dm], 1)):
        S_ = bpy.data.collections.new(f"eg_src_{kind}"); out[kind] = S_; co, q, t = D[key + "_co"], D[key + "_q"], D[key + "_t"]; top = co[0]; m = np.abs(top[:, 0]) < .08
        for k in range(16):
            v = co[k]; bob = float(v[(np.abs(v[:, 1] - .05) < .25) & (np.abs(v[:, 0]) < .12), 2].max()); mesh(f"eg_{kind}_{k:02d}_body", v, t, q if len(q) else None, np.r_[D[key + "_uvt"], D[key + "_uvq"]], dict(rnd=np.zeros(len(v))), None, ms, coll=None); body = bpy.data.objects[f"eg_{kind}_{k:02d}_body"]; b = Build()
            r2 = np.random.default_rng(7)
            if key == "camel":
                xs = np.linspace(-1, 1, 15); ys = np.linspace(-.52, .72, 9); hump = np.array([v[(np.abs(v[:, 1] - y) < .14) & (np.abs(v[:, 0]) < .14), 2].max(initial=bob - .5) for y in ys]); wd = .42; P = np.stack([np.stack([np.sin(xs * 1.45) * wd * (1 + .06 * np.sin(xs * 9)), np.full(15, y), h + .035 - (1 - np.cos(xs * 1.45)) * .72 - .20 * np.abs(xs) ** 3], 1) for y, h in zip(ys, hump)], 1); cloth(b, P, 0)                         # blanket draped over the hump
                for s in (-1, 1):
                    for y in (-.33, .42): b.cyl((s * .30, y, bob - .42), (-s * .08, y, bob + .24), .028, .022, 6, 2, M=None)
                    b.cyl((s * .24, -.42, bob - .24), (s * .24, .52, bob - .24), .025, .025, 6, 2)
                    if kind == "cargo": [b.box((s * (.52 + r2.uniform(0, .05)), y, bob - .58 + r2.uniform(-.05, .05)), (.34, .52, .70), [1, 3, 1][j], r2.normal(0, .12), bev=.13) for j, y in enumerate((-.26, .32))]
                if kind == "cargo": [b.cyl((-.30 + .10 * j, -.44, bob + .16 + .11 * (j % 2)), (-.30 + .10 * j, .56, bob + .15 + .11 * (j % 2)), .09, .09, 8, [0, 1, 3][j % 3]) for j in range(7)]
                else: b.box((0, .05, bob + .12), (.50, .72, .16), 0, bev=.07)
                hd = v[v[:, 1] < v[:, 1].min() + .10].mean(0); b.tube(np.linspace(hd + [0, .1, .02], [0, -.40, bob - .1], 8) - np.c_[np.zeros((8, 2)), .35 * np.sin(np.linspace(0, np.pi, 8))], .010, 4, 4)
            else: [b.box((s * .36, .22, bob - .26), (.26, .62, .44), 1, bev=.10) for s in (-1, 1)]; b.box((0, .22, bob + .02), (.62, .55, .08), 0, bev=.03)
            g_ = b.out(f"eg_{kind}_{k:02d}_gear", [red if kind != "rider" else blu, jute, wood, blu, rope], None); c = bpy.data.collections.new(f"eg_{kind}_{k:02d}"); c.objects.link(body); c.objects.link(g_); e = bpy.data.objects.new(f"eg_{kind}_{k:02d}", None); e.instance_type = "COLLECTION"; e.instance_collection = c; S_.objects.link(e)
    return out
def market(C, rng):
    """landing stage and small market on the far bank below the Sphinx"""
    b = Build(); red = bpy.data.materials["eg_weave_red"]; blu = bpy.data.materials["eg_weave_blue"]; g = mat("eg_spice"); r = g.attr("rnd"); c = g.ramp(r, [(0, (.55, .10, .015)), (.18, (.70, .36, .02)), (.36, (.38, .035, .02)), (.54, (.42, .24, .07)), (.70, (.62, .50, .12)), (.85, (.16, .20, .05))], "CONSTANT"); g.out(g.bsdf(c, .95, g.bump(g.noise(g.pos(), 30., 4, .6), .006, .6)))
    mats = [red, blu, bpy.data.materials["eg_jute"], bpy.data.materials["eg_saddlewood"], g.m, flat("eg_brasslamp", (.62, .38, .11), .28, Metallic=1.), flat("eg_awn_sand", (.60, .48, .30), .9), flat("eg_awn_blue", (.09, .19, .30), .9), flat("eg_clay", (.40, .19, .095), .85), flat("eg_orange", (.62, .22, .02), .6), flat("eg_greenveg", (.09, .19, .035), .7), glow("eg_bulb", (1., .66, .32), 1.2, 90.)]; spots = []
    for i in range(17):
        x = -34 + 6.4 * (i % 9) + rng.normal(0, .5); y0 = L.RIVER[np.argmin(np.abs(L.RIVER[:, 0] - x)), 1] + 45. + 8.5 * (i // 9) + .06 * x; y = y0 + rng.normal(0, .5); sx, sy, sa = L.SPHINX; dx, dy = x - sx, y - sy; u, v = dx * math.sin(sa) + dy * math.cos(sa), dx * math.cos(sa) - dy * math.sin(sa)
        if abs(v) < 26 and abs(u - 15) < 50: continue
        z = hz(x, y); a = rng.normal(.06, .08) + (0 if i < 9 else math.pi); M = rotz(a, (x, y, z)); w, d, h = rng.uniform(3.4, 4.6), rng.uniform(2.4, 3.), rng.uniform(2.2, 2.6); [b.cyl((sx_ * w / 2, sy_ * d / 2, -.3), (sx_ * w / 2 + rng.normal(0, .06), sy_ * d / 2, h + (.35 if sy_ > 0 else 0)), .045, .035, 6, 3, M=M) for sx_ in (-1, 1) for sy_ in (-1, 1)]; s, t = np.meshgrid(np.linspace(-1, 1, 13), np.linspace(-1, 1, 9), indexing="ij"); P = np.stack([s * (w / 2 + .25), t * (d / 2 + .35), h + .175 * (t + 1) - .22 * (1 - s ** 2) * (1 - t ** 2) + .05 * np.sin(s * 4 + i) * np.abs(t)], -1); cloth(b, P, int(rng.choice([0, 1, 6, 6, 7]))) if False else b.grid(P, int(rng.choice([0, 1, 6, 6, 7])), np.stack([s * .5, t * .5], -1), M=M); b.box((0, -d * .28, .42), (w * .92, .95, .84), 2, bev=.05, M=M); kind = i % 5
        if kind in (0, 3): [(b.cyl((qx, qy, .84), (qx, qy, .98), .20, .22, 12, 2, M=M), b.cyl((qx, qy, .97), (qx, qy, 1.30), .20, .01, 14, 4, M=M, rnd=rng.random())) for qx in np.arange(-w * .42, w * .43, .46) for qy in (-d * .28 - .24, -d * .28 + .22)]
        elif kind == 1: [b.grid(np.stack([np.stack([np.full(6, qx + e), np.full(6, d / 2 * .9 + .03 * e), np.linspace(h + .2, .5, 6)], 1) for e in np.linspace(-.48, .48, 5)], 0), int(rng.integers(0, 2)), np.stack(np.meshgrid(np.linspace(0, 1, 5), np.linspace(0, 2, 6), indexing="ij"), -1), M=M, rnd=rng.random()) for qx in np.arange(-w * .38, w * .40, 1.08)]; [b.cyl((-w * .4 + .32 * j, -d * .28 - .4, 1.0 + .0 * j), (-w * .4 + .32 * j, -d * .28 + .4, 1.0), .14, .14, 10, j % 2, M=M, rnd=rng.random()) for j in range(10)]
        elif kind == 2:
            for qx in np.arange(-w * .42, w * .43, .42): zz = h - rng.uniform(.25, .7); b.cyl((qx, -d * .4, zz), (qx, -d * .4, h + .05), .006, .006, 4, 3, M=M); b.cyl((qx, -d * .4, zz - .12), (qx, -d * .4, zz), .11, .05, 10, 5, M=M); b.cyl((qx, -d * .4, zz - .24), (qx, -d * .4, zz - .12), .04, .11, 10, 5, M=M)
            for qx in np.arange(-w * .4, w * .42, .34): s_ = rng.uniform(.7, 1.2); b.cyl((qx, -d * .28, .84), (qx, -d * .28, .84 + .22 * s_), .05 * s_, .13 * s_, 10, 5, M=M); b.cyl((qx, -d * .28, .84 + .22 * s_), (qx, -d * .28, .84 + .46 * s_), .13 * s_, .03 * s_, 10, 5, M=M)
        else: [b.box((qx, qy, .94), (.52, .40, .2), 3, bev=.02, M=M) for qx in np.arange(-w * .38, w * .4, .60) for qy in (-d * .28 - .22, -d * .28 + .22)]; [ball(b, (rng.uniform(-w * .42, w * .42), -d * .28 + rng.uniform(-.38, .38), 1.06 + rng.uniform(0, .07)), rng.uniform(.045, .07), int(rng.choice([9, 10, 9])), M) for _ in range(150)]
        for _ in range(3): qx = rng.uniform(-w * .7, w * .7); qy = -d * .75 - rng.uniform(0, .5); s_ = rng.uniform(.6, 1.1); b.cyl((qx, qy, 0), (qx, qy, .35 * s_), .14 * s_, .27 * s_, 12, 8, M=M); b.cyl((qx, qy, .35 * s_), (qx, qy, .72 * s_), .27 * s_, .10 * s_, 12, 8, M=M)
        spots.append((x, y, a))
    for x, y, a in spots:                                                                                       # bulbs under the front edge of every awning
        Mb = rotz(a, (x, y, hz(x, y))); q = np.linspace(-1.9, 1.9, 5); b.tube(np.c_[q, 0 * q - 1.5, 2.16 - .10 * np.cos(q / 1.9 * 1.57)], .008, 4, 3, M=Mb); [ball(b, (v, -1.5, 2.08 - .10 * math.cos(v / 1.9 * 1.57)), .075, 11, Mb) for v in q[::2]]
    b.out("eg_market", mats, C["MAIN"]); pools("eg_marketpools", C["MAIN"], np.array([p[:2] for p in spots]), 4.5, hz, (1., .60, .30), .7); return spots
def build(C):
    rng = np.random.default_rng(12); M_, NR = C["MAIN"], C["NEAR"]; src = beasts(rng); H = lambda x, y: hz(x, y) + .02
    # ---- caravan along the dunes, crossing the view after the climb out of the tomb
    R_ = spline([(-292, 800), (-262, 752), (-228, 712), (-190, 684), (-150, 672), (-112, 668), (-78, 676), (-50, 700)], 400); n = 19; lead = 205.; F, A = [], []
    for i in range(n):
        s = lead - 5.1 * i - .6 * rng.random(); k = "rider" if i in (0, 6, 7, 13) else "cargo"; animal(f"eg_caravan_{i:02d}", src[k], R_, 1.02, 340, s, 42., rng.random() * 16, rng.uniform(1.0, 1.12), NR, rng.normal(0, .25))
    arc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(R_, axis=0), axis=1))]; W_ = lambda a, b, o: [tuple(np.array([np.interp(s, arc, R_[:, k]) for k in (0, 1)]) + [o * .3, o]) for s in np.arange(a, b, 5.)]
    pp.walkers([W_(lead - 45, lead + 50, 1.5), W_(lead - 80, lead + 10, -1.6), W_(lead - 95, lead - 5, 1.7), W_(lead - 20, lead + 70, -1.5)], kind="eg", seed=4, coll=NR, camera=HO, at_frame=340, ground=H, many=2, both_ways=False)
    # ---- second caravan coming up from the south past the monastery, oxen (donkeys) harnessed to the water wheels
    R2 = spline([(128, 385), (118, 330), (102, 287), (84, 262), (56, 255), (30, 247), (4, 238)], 300)
    for i in range(14): k = "rider" if i in (0, 5, 9) else "cargo"; animal(f"eg_caravan2_{i:02d}", src[k], R2, 1.0, 375, 150. - 5.3 * i - .6 * rng.random(), 42., rng.random() * 16, rng.uniform(1.0, 1.12), M_, rng.normal(0, .25))
    a2 = np.r_[0, np.cumsum(np.linalg.norm(np.diff(R2, axis=0), axis=1))]; pp.walkers([[tuple(np.array([np.interp(q, a2, R2[:, k]) for k in (0, 1)]) + [.4, o]) for q in np.arange(u, u + 60, 6.)] for u, o in ((70, 1.7), (100, -1.8), (40, 1.6))], kind="eg", seed=5, coll=M_, lod=2, at_frame=375, ground=H, many=2, both_ways=False, name="eg_crowd_caravan2")
    import fill_fields as ff
    for i, (x, y, a) in enumerate(ff.SAQ):                                                                    # the donkey walks the circle with the beam
        r = bpy.data.objects.new(f"eg_saqia_rig{i}", None); r.location = (x, y, ff.SQZ); M_.objects.link(r); ff.spin(r, 2, ff.SQW, i * 1.3); o = animal(f"eg_saqia_ox{i}", src["donkey"], np.array([(x - 3., y), (x + 3., y)]), 0., 375, 3., 36., i * 5., 1.15, M_); o.animation_data_clear(); o.parent = r; o.location = (ff.SQR, 0, .55); o.rotation_euler = (0, 0, math.pi)
    # ---- tourists on camels on the plateau and donkeys on the bank
    T1 = spline([(70, 742), (110, 760), (160, 768), (215, 762), (262, 748)], 200); [animal(f"eg_tourcamel_{i}", src["rider"], T1, .95, 420, 92 - 5.5 * i, 43., i * 5, 1.05, M_) for i in range(6)]; rb = lambda x: L.RIVER[np.argmin(np.abs(L.RIVER[:, 0] - x)), 1]
    T2 = np.array([(x, rb(x) + 39.5 + 1.2 * math.sin(x / 9)) for x in np.linspace(-150, 60, 120)]); T2[:, 1] = np.convolve(np.pad(T2[:, 1], 6, "edge"), np.ones(13) / 13, "valid"); [animal(f"eg_donkey_{i}", src["donkey"], T2, .9, 372, 60 + 17 * i + rng.uniform(-3, 3), 34., rng.random() * 16, rng.uniform(.95, 1.1), NR) for i in range(6)]
    pp.walkers([[tuple(p + [0, o]) for p in T2[a:b:6]] for a, b, o in ((20, 70, 1.2), (40, 100, -1.1), (30, 80, 1.6), (60, 118, 1.3))], kind="eg", seed=9, coll=NR, camera=HO, at_frame=375, ground=H, many=4)
    # ---- market
    sp = market(C, rng); P, A = [], []
    for x, y, a in sp:
        c, s = math.cos(a), math.sin(a)
        for _ in range(rng.integers(2, 6)): u, v = rng.uniform(-2.6, 2.6), -rng.uniform(2.0, 3.6); q = (x + c * u - s * v, y + s * u + c * v); P.append((*q, H(*q))); A.append(math.degrees(math.atan2(-s, c)) + rng.normal(0, 40))
        q = (x - s * .5, y + c * .5); P.append((*q, H(*q))); A.append(math.degrees(math.atan2(s, -c)) + rng.normal(0, 20))
    pp.crowd(P, A, kind="eg", seed=3, action={"stand": 4, "talk": 3, "wave": .4}, coll=NR, camera=HO); print("[eg] market people", len(P))
    P, A = [], []                                                                                              # visitors by the Sphinx
    sx, sy, sa = L.SPHINX
    for _ in range(46): u, v = rng.uniform(-46, -30), rng.uniform(-20, 20); q = (sx + u * math.sin(sa) + v * math.cos(sa), sy + u * math.cos(sa) - v * math.sin(sa)); P.append((*q, H(*q))); A.append(math.degrees(sa) + rng.normal(0, 35))
    pp.crowd(P, A, kind="us", seed=8, action={"photo": 3, "stand": 2, "talk": 2}, coll=NR, camera=HO)
    # village streets
    vx, vy, vr, vs = L.VILLAGE; P, A = [], []
    for _ in range(90): t = rng.uniform(-.85, .85); q = (vx + t * vr, vy + .12 * t * vr + 3 + rng.normal(0, 1.2)) if rng.random() < .65 else (vx - 14 - .2 * t * vs + rng.normal(0, 1.1), vy + t * vs); P.append((*q, H(*q))); A.append(rng.uniform(0, 360))
    pp.crowd(P, A, kind="eg", seed=10, action={"stand": 3, "talk": 3, "sit": 0.01}, coll=M_, lod=2)
    # ---- fishermen: skiffs with a thrown net in the air
    g = mat("eg_net"); u = g.uv(); q_ = g.xyz(u.x + u.y, u.x - u.y, 0.); ln = ((q_.x.frac() - .5).abs()).gt(.476).max(((q_.y.frac() - .5).abs()).gt(.476)); g.out(g.mixs(g.shader("BsdfTransparent", Color=(1, 1, 1, 1)), g.bsdf((.27, .24, .17), .55, Specular_IOR_Level=.3), ln * .34 + .05 + (u.y / 124.).gt(.988) * .22)); w1, w2 = flat("eg_skiffwood", (.20, .12, .065), .7), flat("eg_skiffblue", (.06, .20, .30), .6); b = Build(); F, A = [], []
    for i, (x, off, a) in enumerate(((-66, 17, .5), (6, 20, -.35), (44, 15, .2), (-120, 14, .9))):
        y = rb(x) + off; M = rotz(a, (x, y, L.RIV_Z)); t = np.linspace(-1, 1, 23); s = np.linspace(-1, 1, 13); wd = .72 * np.clip(1 - np.abs(t) ** 2.6, 0, 1) ** .7 + .02; sh = .42 + .42 * np.abs(t) ** 2.4; Pn = np.stack([np.stack([wd[j] * np.sin(s * 1.5), np.full(13, 2.9 * t[j]), sh[j] - (sh[j] + .16 * (1 - t[j] ** 4)) * np.cos(s * 1.5) ** .7], 1) for j in range(23)], 0); b.grid(Pn, 1 if i % 2 else 0, M=M); b.grid(Pn * [.94, .97, 1] + [0, 0, .03], 0, M=M, flip=True); [b.box((0, q, .30), (1.2, .22, .04), 0, M=M) for q in (-1.3, 0, 1.4)]
        for e_ in (0, -1): b.tube(Pn[:, e_] + [0, 0, .015], .032, 6, 1 - i % 2, M=M); b.tube(Pn[:, 1 if e_ == 0 else -2] * [1.03, 1., 1.] - [0, 0, .02], .020, 5, 0 if i % 2 else 1, M=M)                     # gunwale and rubbing strake
        for q in np.linspace(-2.2, 2.2, 9): j_ = int(round((q / 2.9 + 1) * 11)); b.tube(Pn[j_] * [.90, 1., 1.] + [0, 0, .045], .018, 5, 0, M=M)                                                                    # ribs
        for sd in (-1, 1): b.tube(np.array([(sd * .30, -1.9, .36), (sd * .36, .2, .40), (sd * .42, 1.9, .52)]), .022, 6, 0, M=M); b.box((sd * .43, 2.15, .54), (.14, .62, .018), 0, M=M)                          # oars laid along the thwarts
        for q in range(5): a_ = np.linspace(0, 12.6, 40); b.tube(np.c_[(.10 + .035 * q) * np.cos(a_ + q), -.62 + (.10 + .035 * q) * np.sin(a_ + q), .10 + .03 * q + .01 * np.sin(a_ * 3)], .011, 4, 0, M=M)          # a coil of line
        th, rr = np.meshgrid(np.linspace(0, 2 * np.pi, 49), np.linspace(.04, 1, 14), indexing="ij"); R = 2.5 * rr * (1 + .07 * np.sin(th * 5 + i)); N_ = np.stack([3.7 + R * np.cos(th) * .9, -.4 + R * np.sin(th), 1.75 - .62 * rr ** 2 + .30 * R * np.sin(th + .9) + .20 * np.sin(th * 3 + 1) * rr + .12 * np.sin(th * 9) * rr ** 2], -1); b.grid(N_, 2, np.stack([th * 46., rr * 124.], -1), M=M); b.tube(np.linspace((3.7, -.4, 1.8), (.35, .9, 1.45), 7) - np.c_[np.zeros((7, 2)), .25 * np.sin(np.linspace(0, np.pi, 7))], .008, 4, 0, M=M); q = M @ np.array([.1, 1.0, .16, 1]); F.append(tuple(q[:3])); A.append(90 - math.degrees(a)); q = M @ np.array([0, -1.5, .1, 1]); F.append(tuple(q[:3])); A.append(-math.degrees(a))
    b.out("eg_skiffs", [w1, w2, g.m], M_); pp.crowd(F, A, kind="eg", seed=11, action={"wave": 1, "stand": 1}, coll=NR, camera=HO)
    # ---- from 150 m on nobody sees the legs move: walkers of MAIN go to NEAR, a still twin that only moves along goes to FAR (a posed mesh is new in every frame)
    for o in [o for o in M_.objects if any(m.name.startswith("pose") for m in o.modifiers)]:
        md = next(m for m in o.modifiers if m.name.startswith("pose")); v = {i.name: getattr(md.properties.inputs, i.identifier).value for i in md.node_group.interface.items_tree if i.in_out == "INPUT" and i.name in ("Source", "Phase")}
        e = bpy.data.objects.new(o.name + "_far", None); e.instance_type = "COLLECTION"; e.instance_collection = bpy.data.collections[f"eg_{v['Source'].name[7:]}_{int(v['Phase']) % 16:02d}"]; C["FAR"].objects.link(e); e.parent = o.parent; e.rotation_mode = o.rotation_mode; e.location, e.rotation_euler, e.scale = o.location, o.rotation_euler, o.scale
        if o.animation_data and o.animation_data.action: e.animation_data_create(); e.animation_data.action = o.animation_data.action; e.animation_data.action_slot = o.animation_data.action_slot
        M_.objects.unlink(o); NR.objects.link(o)
    # ---- blown sand: burst at the lip where the camera breaks out, plumes on the crests, saltation streamers
    sm = material("eg_blownsand", (.80, .58, .36), .85, .42, .9, rise=False, cut=(.40, .72)); yaw = math.radians(28); bm = material('eg_burstsand', (.82, .60, .37), .42, .55, 1.9, rise=False, cut=(.46, .80)); n = 4; rr = 700 + rng.normal(0, 9, n); d = np.linspace(2.5, 34, n) + rng.uniform(-1.2, 1.2, n); X, Y = -rr * math.sin(HALF) + d * math.cos(HALF), rr * math.cos(HALF) + d * math.sin(HALF); cards("eg_burst", NR, np.c_[X, Y, hz(X, Y) + rng.uniform(-.8, .6, n)], rng.uniform(30, 46, n), rng.uniform(6, 12, n), yaw + math.radians(72) + rng.normal(0, .22, n), bm, rng, curl=.35, lean=.3)
    X, Y = np.meshgrid(np.arange(-300, -60, 2.), np.arange(560, 850, 2.)); Z = hz(X, Y); ok = (edge(X, Y) > 12) & (Z > 7.5) & (Z >= np.maximum.reduce([np.roll(Z, k, 1) for k in (-3, -2, -1, 1, 2, 3)]) - .02); i = rng.permutation(np.flatnonzero(ok.ravel()))[:44]; P = np.c_[X.ravel()[i], Y.ravel()[i], Z.ravel()[i] - .4]; k = np.hypot(P[:, 0] + 225, P[:, 1] - 640) > 26; P = P[k]; n = len(P); cards("eg_crestplumes", M_, P + [5, 2.6, 0], rng.uniform(12, 24, n), rng.uniform(1.6, 4.2, n), yaw + rng.uniform(.3, 1.0, n), sm, rng, curl=.2, lean=.8); print("[eg] plumes", n)
    gm = flat("eg_grain", (.78, .57, .36), .8); n = 16000; rr = 700 + rng.normal(0, 14, n); d = rng.uniform(-1., 16, n); X, Y = -rr * math.sin(HALF) + d * math.cos(HALF), rr * math.cos(HALF) + d * math.sin(HALF); grains("eg_grains", NR, np.c_[X, Y, hz(X, Y) + rng.random(n) ** 2 * 5.], None, (24, 12.7, 1.5, 4.), n, .011, gm, rng, (28, 60))
