"""World 6, EYE. Builds everything headless. Options after --: --light (small meshes), --out <file.blend>"""
import os, sys, time
if sys.platform == "win32":
    import ctypes
    k = ctypes.windll.kernel32; k.SetPriorityClass(k.GetCurrentProcess(), 0x4000)
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); sys.path[:0] = [HERE, os.path.join(ROOT, "shared")]
import bpy, numpy as np, math
from mathutils import Matrix
import ramgate; ramgate.enter(heavy=False)
import portal, look
from ey_util import *
import ey_time as TM, ey_iris as IR, ey_city as CT, ey_anat as AN, ey_mats as MT, ey_maps as MP, ey_skin as SK
FR = TM.FR; T0 = time.time(); A = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
LIGHT = "--light" in A
def log(s): print("EYE %5.1fs %s" % (time.time() - T0, s), flush=True)

bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.name = "EY_scene"; sc.frame_start, sc.frame_end = 1471, 1800; sc.render.fps = 30
C = {n: coll(n) for n in ("eye", "city", "face", "tear", "light", "fx")}; lib = bpy.data.collections.new(P + "lib")      # library is not in the scene

# ---------------------------------------------------------------- world 1's own houses (appended, then local)
def world1_houses():
    """collection of the houses of the ball town, [(index, width m)]"""
    want = ["st01", "st04", "st05", "st08", "st12", "st13", "st16", "st17", "st21", "st24", "gable3", "gable4", "hipped3", "turret", "narrow3", "eave2", "lean", "inn"]; lv = "f" if LIGHT else "v"
    with bpy.data.libraries.load(os.path.join(ROOT, "worlds", "insideout", "lib_houses.blend")) as (a, b): b.objects = ["IO_ob_%s_%s" % (lv, w) for w in want if "IO_ob_%s_%s" % (lv, w) in a.objects]
    co = bpy.data.collections.new(P + "lib_houses"); out = []
    for i, o in enumerate(sorted(b.objects, key=lambda o: o.name)):
        o.name = P + "lh_%02d" % i; o.parent = None; o.matrix_world = Matrix.Identity(4); co.objects.link(o); out.append((i, max(3.5, o.dimensions.x)))
    MM = MT.world1_mats()
    for o in co.objects:
        for i, ms in enumerate(o.data.materials): o.data.materials[i] = MM[ms.name.split("IO_mt_")[-1].split("_mat")[0]]
    print("EYE world 1 houses", [round(w, 1) for _, w in out], sum(len(o.data.polygons) for o in co.objects)); return co, out

# ---------------------------------------------------------------- the ball and what turns with it
root = bpy.data.objects.new(P + "root", None); C["eye"].objects.link(root); piv = bpy.data.objects.new(P + "pivot", None); C["eye"].objects.link(piv); piv.location = TM.O_BALL; root.parent = piv; root.location = -TM.O_BALL
piv.rotation_mode = "XYZ"; kf(piv, "rotation_euler", FR, np.radians(-TM.gaze[:, 0]), 0); kf(piv, "rotation_euler", FR, np.radians(TM.gaze[:, 1]), 1)
plan = MT.city_plan(root)
nt, nq = (2048, 320) if LIGHT else (4096, 640)
iris, h2 = IR.build(C["eye"], MT.m_iris(plan), nt, nq); iris.parent = root; st = IR.strands(C["eye"], MT.m_strand(plan), **(dict(seg=26, sides=5) if LIGHT else {})); st.parent = root; visible(st, [(1525, 1801)]); kf(st, "location", FR, -2.6 * (1 - sstep(1526, 1541, FR)), 2); log("iris, %d k strand verts" % (len(st.data.vertices) // 1000))
lake = mesh_np("lake", *(lambda a: (np.concatenate([[[0, 0, 0]], np.stack([np.cos(a), np.sin(a), 0 * a], 1)]), None, np.stack([0 * np.arange(256), 1 + np.arange(256), 1 + (np.arange(256) + 1) % 256], 1)))(np.arange(256) / 256 * 2 * np.pi), smooth=False, mat=MT.m_lake(), col=C["eye"]); lake.parent = root; lake.location.z = -.42
for i in (0, 1): kf(lake, "scale", FR, TM.pupil + .35, i)
kinds = CT.library(MT.m_city(plan), lib); L = CT.layout(kinds); city = CT.scatter("city", L, h2, lib, C["city"]); city.parent = root; visible(city, [(1420, 1541), (1694, 1734)]); libh, hn = world1_houses(); ct = IR.crypt_town(hn, libh, C["city"], h2); ct.parent = root; visible(ct, [(1536, 1701), (1720, 1801)])
for o_ in IR.crypt_street(C["city"], MT.m_street(), MT.m_streetwater()): o_.parent = root; visible(o_, [(1536, 1701), (1720, 1801)])
def crypt_lamps():
    cr = np.load(os.path.join(HERE, "cache", "iris_v7_4096_640.npz"))["cr"]
    for k, (tc, qc, a, b_) in enumerate(cr[:14]):
        for f_ in (np.linspace(-.72, .72, 7) if k == 0 else (-.4, .4)):
            ld = bpy.data.lights.new(P + "crypt_lamp", "POINT"); ld.shadow_soft_size = .05; ld.color = (1, .50, .14); lo = bpy.data.objects.new(P + "crypt_lamp", ld); lo.visible_camera = lo.visible_transmission = lo.visible_glossy = False; C["city"].objects.link(lo); lo.parent = root; q_ = qc + f_ * b_; fr_ = FR[::4]; pr = TM.pupil[::4]; rr = pr + q_ * (60.6 - pr)
            kf(lo, "location", fr_, rr * np.cos(tc), 0); kf(lo, "location", fr_, rr * np.sin(tc), 1); lo.location.z = float(IR.base_z(q_)) - 1.0; kf(ld, "energy", FR, (34 if k == 0 else 22) * sstep(1536, 1556, FR)); visible(lo, [(1536, 1801)])
crypt_lamps(); log("city: %d buildings" % len(L))
# boats on the canals
rb = np.random.default_rng(4); nb = 84; bth = rb.integers(0, 12, nb) * np.pi / 6; bq = rb.uniform(0, 1, nb); bv = rb.uniform(.6, 1.4, nb) * rb.choice([-1, 1], nb); side = np.where(bv > 0, .2, -.2)
bm = mesh_np("boats", np.zeros((nb, 3)), col=C["city"], attrs={"th": bth, "q0": bq, "sp": bv * .0042, "side": side}); bm.parent = root; visible(bm, [(1420, 1540)])
def boats():
    ng = bpy.data.node_groups.new(P + "boats_gn", "GeometryNodeTree"); ng.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry"); ng.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry"); t = T(ng); N = t.nt.nodes
    gi, go = N.new("NodeGroupInput"), N.new("NodeGroupOutput"); at = lambda n: (lambda a: (setattr(a, "data_type", "FLOAT"), a.inputs["Name"].__setattr__("default_value", n), E(t, a.outputs["Attribute"]))[2])(N.new("GeometryNodeInputNamedAttribute"))
    f = E(t, N.new("GeometryNodeInputSceneTime").outputs["Frame"]); pu = t.keyed("pupil", FR, TM.pupil); q = t.frac(at("q0") - (f - 1400.) * at("sp")) * .93 + .03; r = pu + q * (60.6 - pu); th = at("th"); s = at("side")
    pos = t.vec(r * t.cos(th) - s * t.sin(th), r * t.sin(th) + s * t.cos(th), t.ss(0., .27, q) * 5.2 - .42 + t.ss(.33, .5, q) * -1.1 + t.ss(.55, 1., q) * -3.6 + t.sin(f * .2 + th * 5.) * .02)
    sp = N.new("GeometryNodeSetPosition"); ip = N.new("GeometryNodeInstanceOnPoints"); oi = N.new("GeometryNodeObjectInfo"); oi.inputs["Object"].default_value = bpy.data.objects[P + "lib_f_boat_00"]; oi.inputs["As Instance"].default_value = True; er = N.new("FunctionNodeEulerToRotation")
    lk = t.nt.links.new; lk(gi.outputs[0], sp.inputs["Geometry"]); lk(pos.s, sp.inputs["Position"]); lk(sp.outputs[0], ip.inputs["Points"]); lk(oi.outputs["Geometry"], ip.inputs["Instance"]); t.set(er.inputs[0], t.vec(0., 0., th - math.pi / 2)); lk(er.outputs[0], ip.inputs["Rotation"]); lk(ip.outputs[0], go.inputs[0]); return ng
bm.modifiers.new("boats", "NODES").node_group = boats()
# lantern boats on the lake
def lake_boats():
    r = np.random.default_rng(12); V, F, C_, E_ = [], [], [], []
    def put(p, c, e=0.): i = len(V); V.extend(p); C_.extend([c] * len(p)); E_.extend([e] * len(p)); F.extend([(i, i + j, i + j + 1) for j in range(1, len(p) - 1)])
    spots = []
    while len(spots) < 22:
        q_ = (4.5 + 13. * np.sqrt(r.random()), r.uniform(0, 2 * np.pi)); xy = np.array([q_[0] * np.cos(q_[1]), q_[0] * np.sin(q_[1])])
        if all(np.linalg.norm(xy - w_[2]) > 3.1 for w_ in spots): spots.append((*q_, xy))
    for k in range(22):
        rad, a = spots[k][:2]; h = r.uniform(0, 2 * np.pi); s = r.uniform(.95, 1.45); c, d = np.cos(h), np.sin(h); o = np.array([rad * np.cos(a), rad * np.sin(a), 0]); X = lambda u, v, z: tuple(o + s * np.array([u * c - v * d, u * d + v * c, z]))
        t_ = np.linspace(-1, 1, 11); w = .26 * np.sqrt(np.maximum(0, 1 - np.abs(t_) ** 2.5)); z = .16 + .16 * np.abs(t_) ** 3.2; col_ = [(.75, .07, .05), (.05, .40, .36), (.80, .42, .06)][k % 3]
        for i in range(10):
            for g in (-1, 1): put([X(t_[i], g * w[i] * .55, -.05), X(t_[i + 1], g * w[i + 1] * .55, -.05), X(t_[i + 1], g * w[i + 1], z[i + 1]), X(t_[i], g * w[i], z[i])], (.16, .065, .03), .05)
            put([X(t_[i], -w[i] * .9, .09), X(t_[i + 1], -w[i + 1] * .9, .09), X(t_[i + 1], w[i + 1] * .9, .09), X(t_[i], w[i] * .9, .09)], (.22, .10, .045), .25)
            if 2 < i < 8:
                b_ = np.linspace(0, np.pi, 7)
                for j in range(6): put([X(t_[i], .22 * np.cos(b_[j]), .14 + .26 * np.sin(b_[j])), X(t_[i + 1], .22 * np.cos(b_[j]), .14 + .26 * np.sin(b_[j])), X(t_[i + 1], .22 * np.cos(b_[j + 1]), .14 + .26 * np.sin(b_[j + 1])), X(t_[i], .22 * np.cos(b_[j + 1]), .14 + .26 * np.sin(b_[j + 1]))], col_ if i % 2 else (.52, .31, .12), .35)
        for u, R_ in ((.82, .17), (-.82, .13)):
            ta = np.linspace(0, np.pi, 6); fa = np.arange(9) / 8 * 2 * np.pi; Pt = lambda i, j: X(u + R_ * np.sin(ta[i]) * np.cos(fa[j]), R_ * np.sin(ta[i]) * np.sin(fa[j]), .52 + R_ * 1.2 * np.cos(ta[i]))
            for i in range(5):
                for j in range(8): put([Pt(i, j), Pt(i + 1, j), Pt(i + 1, j + 1), Pt(i, j + 1)], (1., .40, .075), 3.6)
    ob = mesh_np("lake_boats", np.array(V), tris=np.array(F), smooth=False, mat=MT.m_lakeboat(), col=C["city"], attrs={"sc": np.concatenate([np.array(C_), np.ones((len(C_), 1))], 1), "se": np.array(E_, float)}); ob.parent = root; ob.location.z = -.40; ob.rotation_mode = "XYZ"
    ga = np.linspace(0, 2 * np.pi, 33)[:-1]; gr = np.linspace(0, 1, 9); gv = np.concatenate([np.stack([x_[2][0] + 2.7 * np.outer(gr, np.cos(ga)).ravel(), x_[2][1] + 2.7 * np.outer(gr, np.sin(ga)).ravel(), np.full(9 * 32, .035 + .002 * n_)], 1) for n_, x_ in enumerate(spots)]); gf = np.concatenate([np.array([(i * 32 + j, i * 32 + 32 + j, i * 32 + 32 + (j + 1) % 32, i * 32 + (j + 1) % 32) for i in range(8) for j in range(32)]) + n_ * 288 for n_ in range(len(spots))])
    gl_ = mesh_np("lake_glow", gv, gf, smooth=False, mat=MT.m_lakeglow(), col=C["city"], attrs={"gw": np.tile(np.repeat(np.exp(-(gr / .42) ** 1.5) * (1 - gr ** 2), 32), len(spots))}); gl_.parent = ob; gl_.visible_shadow = gl_.visible_diffuse = False; visible(gl_, [(1472, 1519)])
    kf(ob, "rotation_euler", FR, (FR - 1471) * .0042, 2); sc_ = TM.pupil / 20 * sstep(1470.5, 1476, FR) * (1 - sstep(1513, 1519, FR)); [kf(ob, "scale", FR, np.maximum(sc_, 1e-4), i) for i in range(3)]; visible(ob, [(1472, 1519)])
lake_boats()
# real lamps along the canals: shadows and shine on the towers
for k in range(12):
    for q, e in ((.05, 1.), (.17, .7), (.30, .9), (.47, .55), (.66, .45)):
        ld = bpy.data.lights.new(P + "canal_lamp", "POINT"); ld.shadow_soft_size = .25; col_ = [(1, .5, .12), (1, .5, .1), (.85, .62, .15), (.3, .8, .25), (.06, .7, .36)][[.05, .17, .30, .47, .66].index(q)]; ld.color = col_
        lo = bpy.data.objects.new(P + "canal_lamp", ld); lo.visible_camera = lo.visible_transmission = lo.visible_glossy = False; C["city"].objects.link(lo); lo.parent = root; th = k * np.pi / 6 + .02; fr_ = FR[::6]; pr = TM.pupil[::6]; rr = pr + q * (60.6 - pr)
        for ax, v in ((0, rr * np.cos(th)), (1, rr * np.sin(th))): kf(lo, "location", fr_, v, ax)
        lo.location.z = float(IR.base_z(q)) + 1.0; kf(ld, "energy", FR, 260 * e * np.maximum(TM.city ** 1.5, TM.rel(q))); visible(lo, [(1420, 1548), (1694, 1734)])
log("boats, lamps")

# ---------------------------------------------------------------- cornea and white
MT.image = image_np("sclera", MP.sclera(1024 if LIGHT else 2048), "Linear Rec.709"); ball = AN.eyeball(C["eye"], MT.m_cornea(portal), *( (360, 220) if LIGHT else (960, 560))); ball.parent = root; visible(ball, [(1478, 1801)]); log("eyeball")

# ---------------------------------------------------------------- lids and lashes
FACE_ON = [(1518, 1801)]
def lid(upper):
    nu, ns, nk = (301, 20, 120) if LIGHT else (901, 40, 420); cu = lambda *seg: np.unique(np.concatenate([np.linspace(a_, b_, k_) for a_, b_, k_ in seg])); xs = cu((-250, -115, 170), (-115, 165, 1270), (165, 250, 110)) if not LIGHT else np.linspace(-250, 250, nu); rw = cu((0, .30, 271), (.30, 1, 150))[1:] if not LIGHT else np.linspace(0, 1, nk + 1)[1:]; ns = 90 if not LIGHT else 20; nu, nk = len(xs), len(rw)
    G = [AN.lid_grid(upper, c, nu, ns, nk, xs, rw, lambda X_, n_: SK.sample(upper, X_, n_)) for c in AN.C_KEYS]; ps = [g[0].reshape(-1, 3) for g in G]; nat = G[1][1]; x = np.broadcast_to(xs[:, None], nat.shape); f = grid_faces(nu, ns + nk); f = f if not upper else f[:, ::-1]
    ob = mesh_np("lid_up" if upper else "lid_low", ps[0], f, mat=MT.m_skin(upper), col=C["face"], uv=np.stack([x / 300, nat / 300], -1).reshape(-1, 2)); AN.key_poses(ob, ps); visible(ob, FACE_ON)
    LS = AN.lash_set(upper, *AN.LASH_N[upper]); r0 = [d["r0"] for d in LS]; seg = 20 if LIGHT else 34; tb = [AN.tubes(AN.lash_points(upper, LS, c, seg), r0, 5 if LIGHT else 9, L=[d["L"] for d in LS], bend=1.55) for c in AN.C_KEYS]
    la = mesh_np("lash_up" if upper else "lash_low", tb[0][0], tb[0][1], mat=bpy.data.materials.get(P + "lash") or MT.m_lash(), col=C["face"]); AN.key_poses(la, [t[0] for t in tb]); visible(la, FACE_ON)
    fz = AN.vellus_set(upper, 1500 if LIGHT else 6500, 31 + upper); tb = [AN.tubes(AN.vellus_points(upper, fz, c), fz["r0"], 3) for c in AN.C_KEYS]; fo = mesh_np("fuzz_up" if upper else "fuzz_low", tb[0][0], tb[0][1], mat=bpy.data.materials.get(P + "fuzz") or MT.m_fuzz(), col=C["face"]); AN.key_poses(fo, [t[0] for t in tb]); visible(fo, FACE_ON); fo.visible_shadow = False
    mx = np.linspace(-118, 118, 1501); mp = [AN.meniscus(upper, c, mx).reshape(-1, 3) for c in AN.C_KEYS]; mo = mesh_np("water_up" if upper else "water_low", mp[0], grid_faces(1501, 9), mat=bpy.data.materials.get(P + "meniscus") or MT.m_meniscus(), col=C["face"]); AN.key_poses(mo, mp); visible(mo, FACE_ON); mo.visible_shadow = False; return ob
lid(True); lid(False); [visible(o_, FACE_ON) for o_ in AN.conjunctiva(C["face"], MT.m_conj())]; log("lids, lashes")

# ---------------------------------------------------------------- the tear with world 1 in it
tr = bpy.data.objects.new(P + "tear_root", None); C["tear"].objects.link(tr); tv, tf = AN.tear_mesh(); td = mesh_np("tear", tv, tf, mat=MT.m_water("tearwater"), col=C["tear"]); td.parent = tr
Rt = TM.TEAR_R * TM.tear; wob = .06 * np.sin((FR - 1604) * .9) * np.exp(-np.maximum(FR - 1690, 0) * .03) * sstep(1606, 1625, FR) * (1 - .6 * sstep(1640, 1670, FR)) + .03 * np.sin(FR * .37)
hang = 1 + .22 * sstep(1640, 1690, FR)
for i, s in enumerate((1 - .5 * wob - .06 * (hang - 1), hang + wob, 1 - .5 * wob)): kf(tr, "scale", FR, np.maximum(Rt, .001) * s, i)
ce = TM.TEAR0[None] + (TM.TEAR - TM.TEAR0)[None] * (TM.tear ** 1.5)[:, None]
kf(tr, "location", FR, ce[:, 0], 0); kf(tr, "location", FR, ce[:, 1] + 1.02 * Rt - TM.tear_fall, 1); kf(tr, "location", FR, ce[:, 2], 2)
visible(td, [(1606, 1700)])
# world 1 in the tear: a town on the inside of a ball, seen through its open front
def tear_town():
    a = np.linspace(0, np.pi, 90); b = np.arange(160) / 160 * 2 * np.pi; RT = MT.TW_R; sv = RT * np.stack(np.broadcast_arrays(np.sin(a)[None] * np.cos(b)[:, None], np.cos(a)[None] + 0 * b[:, None], np.sin(a)[None] * np.sin(b)[:, None]), -1).reshape(-1, 3)
    pi_ = mesh_np("tw_pic", sv, grid_faces(160, 90, True), mat=MT.m_tw_pic(tr), col=C["tear"]); pi_.parent = tr; pi_.location = (0, -1.03, 0); pi_.visible_shadow = pi_.visible_diffuse = False
    spin = bpy.data.objects.new(P + "tw_spin", None); C["tear"].objects.link(spin); spin.parent = tr; spin.location = (0, -1.03, 0); kf(spin, "rotation_euler", FR, (FR - 1600) * .017 + 1.5 * sstep(1630, 1672, FR), 1)
    r = np.random.default_rng(8); nl = 34; d_ = r.normal(size=(nl, 3)); d_ /= np.linalg.norm(d_, axis=1, keepdims=True); c_ = d_ * RT * r.uniform(.25, .75, nl)[:, None]; a_ = np.linspace(0, np.pi, 8); b_ = np.arange(12) / 12 * 2 * np.pi; uv_ = np.stack(np.broadcast_arrays(np.sin(a_)[None] * np.cos(b_)[:, None], np.cos(a_)[None] * 1.35 + 0 * b_[:, None], np.sin(a_)[None] * np.sin(b_)[:, None]), -1).reshape(-1, 3)
    f_ = np.concatenate([np.asarray(grid_faces(12, 8, True)) + i * 96 for i in range(nl)]); la = mesh_np("tw_lantern", (c_[:, None] + uv_[None] * r.uniform(.007, .014, nl)[:, None, None]).reshape(-1, 3), f_, mat=MT.m_lantern(), col=C["tear"]); la.parent = spin; la.visible_shadow = False
    for o in (pi_, la): visible(o, [(1606, 1700)])
tear_town()
gl = bpy.data.lights.new(P + "tear_glow", "POINT"); gl.color = (1, .55, .18); gl.shadow_soft_size = 4; go = bpy.data.objects.new(P + "tear_glow", gl); C["tear"].objects.link(go); go.parent = tr; go.visible_camera = go.visible_transmission = go.visible_glossy = False; go.location = (0, -1.0, 1.4); kf(gl, "energy", FR, 750 * TM.tear ** 2 * (FR < 1700)); log("tear")

# ---------------------------------------------------------------- light
CR = ((-1.1, -.05), (1.05, -.05), (1.05, 2.1), (-1.1, 2.1)); q = [TM.PANE + (a_ - .5) * TM.PW * TM.WU + (b_ - .5) * TM.PH * TM.WV for a_, b_ in CR]
win = mesh_np("window", q, [[0, 3, 2, 1]], smooth=False, mat=MT.m_window(portal), col=C["light"], uv=CR); win.visible_camera = False; win.visible_transmission = False
warm = bpy.data.lights.new(P + "warm", "AREA"); warm.shape = "RECTANGLE"; warm.size, warm.size_y = 160, 260; warm.color = (1, .48, .20); kf(warm, "energy", FR, 190000 * TM.window_l); wo = bpy.data.objects.new(P + "warm", warm); C["light"].objects.link(wo); wo.location = (330, -120, 120); wo.rotation_euler = (np.array([0, 0, 0]) - np.array(wo.location)).tolist() and (Matrix.Identity(3) @ __import__("mathutils").Vector((330, -120, 120)).to_track_quat("Z", "Y").to_matrix()).to_euler(); wo.visible_camera = False
# big soft light for the face only: skin, lashes, tear corner. The iris and the cornea mirror never see it
fcol = bpy.data.collections.new(P + "face_lit"); [fcol.objects.link(o_) for o_ in C["face"].objects]
for nm_, loc_, sz_, rgb_, en_ in (("key", (-230, 330, 300), (300, 220), (.88, .94, 1.), 800000), ("fill", (210, -300, 330), (320, 200), (1., .80, .62), 210000), ("rake", (-340, -170, 170), (90, 90), (1., .94, .88), 900000), ("sheen", (-340, -170, 170), (150, 130), (1., .96, .92), 230000)):          # rake = relief only, sheen = its soft mirror image
    l_ = bpy.data.lights.new(P + "face_" + nm_, "AREA"); l_.shape = "ELLIPSE" if nm_ == "sheen" else "RECTANGLE"; l_.size, l_.size_y = sz_; l_.color = rgb_; kf(l_, "energy", FR, en_ * TM.window_l * (1 - .85 * (sstep(1684, 1698, FR) - sstep(1720, 1736, FR)))); o_ = bpy.data.objects.new(P + "face_" + nm_, l_); C["light"].objects.link(o_); o_.location = loc_; o_.rotation_euler = __import__("mathutils").Vector(loc_).to_track_quat("Z", "Y").to_euler(); o_.visible_camera = o_.visible_transmission = False; o_.visible_glossy = nm_ != "rake"; o_.visible_diffuse = nm_ != "sheen"; o_.light_linking.receiver_collection = fcol
wcol = {k_: bpy.data.collections.new(P + "water_lit_" + k_) for k_ in ("low", "up")}; [wcol[k_].objects.link(o_) for k_ in wcol for o_ in C["face"].objects if o_.name.endswith("water_" + k_)]          # long soft strips that only the water line mirrors
for nm_, loc_, en_ in (("low", (0, 330, 320), 2600000), ("up", (0, -330, 330), 300000)):
    l_ = bpy.data.lights.new(P + "tear_" + nm_, "AREA"); l_.shape = "RECTANGLE"; l_.size, l_.size_y = 760, 55; l_.color = (.92, .97, 1.); kf(l_, "energy", FR, en_ * TM.window_l * (1 - .85 * (sstep(1684, 1698, FR) - sstep(1720, 1736, FR)))); o_ = bpy.data.objects.new(P + "tear_" + nm_, l_); C["light"].objects.link(o_); o_.location = loc_; o_.rotation_euler = __import__("mathutils").Vector(loc_).to_track_quat("Z", "Y").to_euler(); o_.visible_camera = o_.visible_transmission = False; o_.light_linking.receiver_collection = wcol[nm_]
bcol = bpy.data.collections.new(P + "ball_lit"); bcol.objects.link(ball); l_ = bpy.data.lights.new(P + "white_key", "AREA"); l_.shape = "RECTANGLE"; l_.size, l_.size_y = 300, 220; l_.color = (.95, .97, 1.); kf(l_, "energy", FR, 1250000 * TM.window_l * (1 - .85 * (sstep(1684, 1698, FR) - sstep(1720, 1736, FR)))); o_ = bpy.data.objects.new(P + "white_key", l_); C["light"].objects.link(o_); o_.location = (-200, 200, 380); o_.rotation_euler = __import__("mathutils").Vector((-200, 200, 380)).to_track_quat("Z", "Y").to_euler(); o_.visible_camera = o_.visible_transmission = o_.visible_glossy = False; o_.light_linking.receiver_collection = bcol
w_ = bpy.data.worlds.new(P + "world"); sc.world = w_; w_.use_nodes = True; t = T(w_); lv = t.keyed("amb", FR, TM.window_l); n = t.nt.nodes.new("ShaderNodeOutputWorld"); dr = E(t, t.nt.nodes.new("ShaderNodeTexCoord").outputs["Generated"]); lobe = t.ss(-.15, .95, t.dot(dr, (.42, .78, -.46))); soft = t.noise(dr, 2.6, 2.); bg = t.node("ShaderNodeBackground", {"Color": t.mix(lobe * lobe * (.25 + soft * 1.1), (.003, .005, .007), (.024, .060, .085)), "Strength": lv})
def rain(t, dr):
    # night outside the window: crisp rain threads and far town lights, only where the lens sees past the lashes
    x, y, z = t.xyz(dr); az = t.atan2(x, z); fr = t.keyed("clock", [1400, 1801], [1400., 1801.]); tot = 0.
    for k, (nu, nv, sp, wd, a_) in enumerate(((46., 2.6, .085, .030, 1.), (92., 4.2, .060, .045, .5), (170., 6., .045, .07, .25))):
        u = az * nu + y * .9 + k * 7.3; iu = t.floor(u); rn = t.node("ShaderNodeTexWhiteNoise", {"Vector": t.vec(iu, k * 3.7, 0.)}); v = y * nv + fr * sp * (.8 + rn * .5) + rn * 17.; iv = t.floor(v); r2 = t.node("ShaderNodeTexWhiteNoise", {"Vector": t.vec(iu, iv, 1.7 + k)}); fv = t.frac(v); tot = tot + t.ss(wd, wd * .35, t.abs(t.frac(u) - .5)) * t.ss(.0, .5, fv) * t.ss(.56, .54, fv) * t.m("GREATER_THAN", r2, .45) * a_
    vo = t.node("ShaderNodeTexVoronoi", {"Vector": t.vec(az * 26., y * 26., 0.), "Scale": 1.}, out=None); d = E(t, vo.outputs["Distance"]); c = t.xyz(E(t, vo.outputs["Color"])); lamp = t.ss(.10, .06, d) * t.m("GREATER_THAN", c[0], .55)
    return t.vadd(t.scale((.36, .62, .80), tot * .42), t.scale(t.mix(t.m("GREATER_THAN", c[1], .3), (.20, .75, .85), (1., .50, .15)), lamp * (.4 + c[2] * 1.8)))
lp_ = t.node("ShaderNodeLightPath", out=None); see = t.node("ShaderNodeBackground", {"Color": t.vadd(t.mix(lobe * lobe * (.25 + soft * 1.1), (.003, .005, .007), (.012, .030, .046)), rain(t, dr)), "Strength": lv}); t.set(n.inputs[0], t.mixs(E(t, lp_.outputs["Is Camera Ray"]), bg, see))
# light seen by the cornea is computed in its own material near the end, so the mirror image of the real window fades there
an = coll("no_window", C["light"])

# ---------------------------------------------------------------- spray when the lens breaks the skin
def spray():
    r = np.random.default_rng(6); n = 150; a = r.uniform(0, 2 * np.pi, n); d = 2.5 + 15 * r.random(n) ** 1.3; p0 = np.stack([d * np.cos(a), d * np.sin(a) - 4, 28.5 - d * d / 156], 1); sp = r.uniform(1.6, 5.6, n); v0 = np.stack([np.cos(a) * r.uniform(.2, 1.1, n), np.sin(a) * r.uniform(.2, 1.1, n), sp], 1)
    s = .35 + 1.5 * r.random(n) ** 3; ob = mesh_np("spray", p0, col=C["fx"], attrs={"v0": v0, "born": 1518.5 + r.uniform(0, 3.5, n), "s": s, "w": r.uniform(0, 6, n)}); a_ = np.linspace(0, np.pi, 24); b_ = np.arange(40) / 40 * 2 * np.pi
    lib3 = bpy.data.collections.new(P + "lib_fx"); dr = mesh_np("spray_drop", np.stack(np.broadcast_arrays(np.sin(a_)[None] * np.cos(b_)[:, None], np.sin(a_)[None] * np.sin(b_)[:, None], np.cos(a_)[None] + 0 * b_[:, None]), -1).reshape(-1, 3), grid_faces(40, 24, True), mat=MT.m_water("spraywater"), col=lib3)
    ng = bpy.data.node_groups.new(P + "spray_gn", "GeometryNodeTree"); ng.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry"); ng.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry"); t = T(ng); N = t.nt.nodes; lk = t.nt.links.new
    def at(n_, ty_="FLOAT"): q_ = N.new("GeometryNodeInputNamedAttribute"); q_.data_type = ty_; q_.inputs["Name"].default_value = n_; return E(t, q_.outputs["Attribute"])
    f = E(t, N.new("GeometryNodeInputSceneTime").outputs["Frame"]); age = t.max(f - at("born"), 0.); on = t.ss(0., 2., age); off = t.vadd(t.scale(at("v0", "FLOAT_VECTOR"), age), t.vec(0., 0., age * age * -.055))
    gi, go = N.new("NodeGroupInput"), N.new("NodeGroupOutput"); se = N.new("GeometryNodeSetPosition"); ip = N.new("GeometryNodeInstanceOnPoints"); oi = N.new("GeometryNodeObjectInfo"); oi.inputs["Object"].default_value = dr; oi.inputs["As Instance"].default_value = True
    lk(gi.outputs[0], se.inputs["Geometry"]); lk(off.s, se.inputs["Offset"]); lk(se.outputs[0], ip.inputs["Points"]); lk(oi.outputs["Geometry"], ip.inputs["Instance"]); wb = t.sin(age * .9 + at("w")) * .22 * t.exp(age * -.06); s_ = at("s") * on; lk(t.vec(s_ * (1. - wb * .5), s_ * (1. - wb * .5), s_ * (1. + wb)).s, ip.inputs["Scale"]); lk(ip.outputs[0], go.inputs[0]); ob.modifiers.new("spray", "NODES").node_group = ng; visible(ob, [(1518, 1562)])
spray()
# ---------------------------------------------------------------- camera
cd = bpy.data.cameras.new(P + "cam"); cd.sensor_width = 36; cd.sensor_fit = "AUTO"; cd.clip_start = .02; cd.clip_end = 3000; cam = bpy.data.objects.new(P + "cam", cd); sc.collection.objects.link(cam); sc.camera = cam; cam.rotation_mode = "QUATERNION"
loc, quat = [], []
for f in FR:
    M, c = TM.basis(f); qn = Matrix(M.tolist()).to_quaternion()
    if quat and qn.dot(quat[-1]) < 0: qn.negate()
    quat.append(qn.copy()); loc.append(c)
kfv(cam, "location", FR, np.array(loc)); kfv(cam, "rotation_quaternion", FR, np.array([list(q_) for q_ in quat])); kf(cd, "lens", FR, TM.lens); log("camera")
out = A[A.index("--out") + 1] if "--out" in A else os.path.join(HERE, "eye_dev.blend"); sc.frame_set(1501)
bpy.ops.wm.save_as_mainfile(filepath=out, compress=False); log("saved %s %.0f MB" % (out, os.path.getsize(out) / 1e6))
