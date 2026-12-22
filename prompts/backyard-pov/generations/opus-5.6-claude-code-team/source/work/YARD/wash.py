"""Clothes line: leaning timber post -> hook on the right fence. Towel, T-shirt, two socks, idle pegs. Wind = a few shape keys, keyed from core/wind.py (pure function of the frame)."""
from yl import *
from patio import cloth_mat
from shed import simple
import wind
A_, B_ = np.array((4.35, 6.30, 0)), np.array((7.93, 4.15, 0)); KEYF = list(range(1, L.FRAMES + 2, 3))
def build(col):
    r = R(9); c = bpy.data.collections.new("YARD_wash"); col.children.link(c); za = gz(*A_[:2]); b = Buf(); lean = np.array((-.035, .02, 1.0)); lean /= np.linalg.norm(lean); H = 1.98
    board(b, A_ + (0, 0, za - .08), np.stack([np.cross((0, 1, 0), lean), (0, 1, 0), lean], 1), H + .08, .080, .078, "old_planks_02", R(41), 0, (.95, .6, 0, .3), twist=.02, crack=.35, nz=8, rag=.003, end_rag=.006)  ; u = (B_ - A_); u[2] = 0; ln = np.linalg.norm(u); u /= ln; pa = A_ + lean * 1.86 + (0, 0, za) + u * .04; pb = np.array((*B_[:2], gz(*B_[:2]) + 1.62)); n = np.cross((0, 0, 1), u); n = n if n @ np.array(wind.DIR) > 0 else -n
    b.obj("wash_post", [wood("old_planks_02", "plain")], c, A_ + (0, 0, za)); D = np.linalg.norm(pb - pa); sag = .115; line = lambda s: pa + (pb - pa) * np.asarray(s)[..., None] - np.array((0, 0, 1.0)) * (4 * sag * np.asarray(s) * (1 - np.asarray(s)))[..., None]
    lb = Buf(); S = np.linspace(0, 1, 60); tube(lb, line(S), .0022, 6); th = np.linspace(0, 12.6, 26); tube(lb, [pa - u * .04 + np.array((.045 * math.cos(t), .044 * math.sin(t), -.012 + .0035 * t)) for t in th], .0022, 6); tube(lb, [pa - u * .03 + n * .05 + np.array((.01 * math.sin(k), 0, -.05 * k)) for k in np.linspace(0, 5, 14)], .0021, 6)
    lb.obj("wash_line", [simple("line_blue", (.16, .25, .34), .6, dirt=(.14, .13, .11), dirt_k=.6)], c); hk = Buf(); tube(hk, [pb + u * (.05 - .028 * k) + (0, 0, .014 * math.sin(k * 2.2)) for k in np.linspace(0, 2.4, 10)], .0028, 8); from fence import iron; hk.obj("wash_hook", [iron()], c)
    pg = Buf(); up = np.array((0, 0, 1.0))
    def peg(s, mi, flip=1, spin=0.0):
        p = line(np.array(s)); a = u; z = up * math.cos(spin) + n * math.sin(spin); q = np.cross(a, z)
        for sg in (-1, 1): M = np.stack([a, q * math.cos(.07 * sg) + z * math.sin(.07 * sg), z * math.cos(.07 * sg) - q * math.sin(.07 * sg)], 1); box(pg, p + q * sg * .0052 + z * .022 * flip, (.0095, .007, .072), M, bev=.0015, mat=mi)
    def hang(name, s0, w, rows, mats, k=.75, freq=.8, seed=1, m=26, thick=None, sw=1.0):
        """rows(uu, v)-> closed ring or open sheet of (across 0..1, drop m, layer offset m) arrays"""
        V, faces_uv = rows; rr = R(seed); s = s0 + V[:, 0] * w / D; base = line(s); d = V[:, 1]; dn = d / max(d.max(), 1e-6); a = V[:, 0] * w; wav = np.sin(a * 21 + 1.3 * seed + 2.2 * d) * .016 * (.35 + dn) + np.sin(a * 9.5 + seed) * .018 * dn + .006 * np.sin(a * 47 + d * 9) * dn; pull = np.minimum(np.abs(V[:, 0] - .06), np.abs(V[:, 0] - .94)); P = base - up * (d + .012 * np.clip(pull * 5, 0, 1) * (1 - dn))[:, None] + n * (V[:, 2] + wav)[:, None]
        me = bpy.data.meshes.new("YARD_" + name); me.from_pydata(P.tolist(), [], faces_uv[0]); me.uv_layers.new(name="UVMap").uv.foreach_set("vector", np.asarray(faces_uv[1], np.float32).ravel()); me.polygons.foreach_set("use_smooth", [True] * len(me.polygons)); me.materials.append(mats); o = bpy.data.objects.new("YARD_" + name, me); c.objects.link(o); o.shape_key_add(name="rest"); kw, q1 = 2 * math.pi / .42, 2 * math.pi / .9
        M = {"lean": n * d[:, None], "curl": n * (d * dn * 1.0)[:, None], "lift": up * d[:, None], "wa": n * (d * np.cos(kw * a - q1 * d))[:, None], "wb": n * (d * np.sin(kw * a - q1 * d))[:, None], "ra": n * (d * dn * np.cos(1.9 * kw * a + .5 - 1.7 * q1 * d))[:, None], "rb": n * (d * dn * np.sin(1.9 * kw * a + .5 - 1.7 * q1 * d))[:, None], "side": u * (d * dn)[:, None]}
        for kk, dv in M.items(): sk = o.shape_key_add(name=kk); sk.slider_min, sk.slider_max = -2, 2; sk.data.foreach_set("co", (P + dv).astype(np.float32).ravel())
        t = (np.array(KEYF) - 1) / L.FPS; x, y = base[:, 0].mean(), base[:, 1].mean(); g_ = np.array([wind.at(float(q), float(x), float(y)) for q in t]); gl = np.array([wind.at(float(q) - .28, float(x), float(y)) for q in t]); ph = rr.uniform(0, 6.28, 6); W = 2 * math.pi
        th_ = k * g_ ** 1.6 + (.018 + .13 * g_) * np.sin(W * freq * t + ph[0]) * sw + .05 * g_ * np.sin(W * freq * 1.73 * t + ph[1]); cu_ = .55 * (k * gl ** 1.6 - k * g_ ** 1.6) + .16 * g_ * np.sin(W * freq * t + ph[0] - 1.0); wa = .012 + .10 * g_; f1, f2 = freq * 1.35, freq * 2.6
        A = {"lean": np.sin(th_), "curl": cu_, "lift": 1 - np.cos(th_ + cu_ * .6), "wa": wa * np.cos(W * f1 * t + ph[2]), "wb": wa * np.sin(W * f1 * t + ph[2]), "ra": .055 * g_ * np.cos(W * f2 * t + ph[3]), "rb": .055 * g_ * np.sin(W * f2 * t + ph[3]), "side": .05 * g_ * np.sin(W * freq * .8 * t + ph[4])}
        act = bpy.data.actions.new("YARD_wind_" + name); ad = me.shape_keys.animation_data_create(); ad.action = act
        for kk, v in A.items(): me.shape_keys.key_blocks[kk].keyframe_insert("value", frame=1)
        fcs = [f for lay in act.layers for st in lay.strips for cb in st.channelbags for f in cb.fcurves] if hasattr(act, "layers") else act.fcurves
        for f in fcs:
            kk = f.data_path.split('"')[1]; v = A[kk]; f.keyframe_points.clear(); f.keyframe_points.add(len(KEYF)); f.keyframe_points.foreach_set("co", np.c_[KEYF, v].astype(np.float32).ravel()); f.keyframe_points.foreach_set("interpolation", [1] * len(KEYF)); f.update()
        q = np.abs(np.diff(th_)) * d.max() * 10; print(f"{name}: lean deg max {np.degrees(th_.max()):.0f}, hem speed max {q.max():.2f} m/s, at pan {np.degrees(th_[380:410].max()):.0f} deg"); return o
    def sheet(nx, rows_v, off, wfun=lambda v: (0.0, 1.0)):
        V, F, UV = [], [], []
        for i, (v, layer) in enumerate(zip(rows_v, off)):
            l0, l1 = wfun(i)
            for j in range(nx): V.append((l0 + (l1 - l0) * j / (nx - 1), v, layer))
        for i in range(len(rows_v) - 1):
            for j in range(nx - 1): F.append([i * nx + j, i * nx + j + 1, (i + 1) * nx + j + 1, (i + 1) * nx + j]); UV += [(jj / (nx - 1), ii * .03) for ii, jj in ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))]
        return np.array(V), (F, UV)
    # towel folded over the line: front drop .62, back drop .50
    vf = np.linspace(.62, .0, 24); vb = np.linspace(.0, .50, 20)[1:]; off = np.r_[-.010 - .014 * (vf / .62), .010 + .016 * (vb / .5)]
    tw = cloth_mat("towel", (.105, .215, .230), "terry_cloth", fade=(.36, .42, .42), k=.35, stain=.16, tr=.28, uvs=2.2, stripe=(.46, .45, .40)); hang("towel", .115, .66, sheet(34, np.r_[vf, vb], off), tw, k=.80, freq=.72, seed=3)
    # T-shirt pegged by the hem, upside down. outline by rows: hem -> chest -> sleeves -> shoulders/neck
    y = [0, .02, .10, .20, .30, .38, .42, .46, .50, .54, .58, .61, .63, .645]; hw = [.255, .255, .252, .25, .25, .255, .33, .41, .425, .40, .33, .24, .15, .085]; ys = np.linspace(0, .645, 26); hf = np.interp(ys, y, hw); nx = 30; V, F, UV = [], [], []
    for i, (q, h) in enumerate(zip(ys, hf)):
        for side, sg in ((np.linspace(-1, 1, nx), 1), (np.linspace(1, -1, nx), -1)):
            for e in side: V.append((.5 + e * h / .52, q + .05 * max(0, abs(e * h) - .26) + (.0 if sg > 0 else .02 * (q > .6)), sg * (.004 + .022 * math.sin(math.pi * min(1, q / .6) * .8) * math.sqrt(max(0, 1 - e * e)))))
    N = 2 * nx
    for i in range(len(ys) - 1):
        for j in range(N): j2 = (j + 1) % N; F.append([i * N + j, i * N + j2, (i + 1) * N + j2, (i + 1) * N + j]); UV += [(jj / N * 1.0, ii * .025) for ii, jj in ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))]
    ts = cloth_mat("tshirt", (.40, .385, .35), "rough_linen", fade=(.56, .55, .52), k=.25, stain=.10, tr=.35, uvs=5); hang("tshirt", .345, .52, (np.array(V), (F, UV)), ts, k=.95, freq=.88, seed=8)
    sk = cloth_mat("sock", (.045, .05, .07), "rough_linen", fade=(.13, .13, .15), k=.3, stain=.1, tr=.05, uvs=5)
    for i, s0 in enumerate((.560, .622)):
        th2 = np.linspace(0, 2 * np.pi, 12, endpoint=False); rs = [(.0, .042, 0), (.03, .040, 0), (.10, .038, 0), (.17, .040, 0), (.21, .046, .012), (.25, .046, .035), (.275, .036, .06), (.29, .018, .08)]; V, F, UV = [], [], []
        for q, h, sh_ in rs:
            for a in th2: V.append(((.045 + sh_ * (1 if i else .4) + h * math.cos(a)) / .09, q + .02 * math.sin(a) * (q > .2), h * .28 * math.sin(a)))
        for k_ in range(len(rs) - 1):
            for j in range(12): j2 = (j + 1) % 12; F.append([k_ * 12 + j, k_ * 12 + j2, (k_ + 1) * 12 + j2, (k_ + 1) * 12 + j]); UV += [(jj / 12 * .2, ii * .03) for ii, jj in ((k_, j), (k_, j + 1), (k_ + 1, j + 1), (k_ + 1, j))]
        hang(f"sock_{i}", s0, .09, (np.array(V), (F, UV)), sk, k=1.0, freq=1.15 + .13 * i, seed=20 + i)
    for s, m_ in ((.128, 0), (.262, 1), (.352, 0), (.470, 0), (.571, 2), (.633, 1)): peg(s, m_, -1 if False else 1, r.normal(0, .08))
    for s, m_ in ((.71, 0), (.728, 2), (.80, 1), (.86, 0)): peg(s, m_, -1 if r.random() < .7 else 1, r.normal(0, .5))
    pg.obj("pegs", [simple("peg_wood", (.33, .25, .16), .85, dirt_k=.5, dscale=60), simple("peg_red", (.42, .09, .06), .5, dirt_k=.4), simple("peg_yellow", (.50, .36, .08), .5, dirt_k=.4)], c)
