"""numpy mesh kit for COURT"""
import numpy as np, bpy, math
rng = np.random.default_rng(7)
A = lambda *a: np.array(a, float)
def unit(v): v = np.asarray(v, float); return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
# ---------- noise
_perm = np.random.default_rng(3).random(1 << 16)
def _h(i, j, k): return _perm[(i * 73856093 ^ j * 19349663 ^ k * 83492791) & 0xffff]
def vnoise(p):
    p = np.asarray(p, float); i = np.floor(p).astype(np.int64); f = p - i; f = f * f * (3 - 2 * f); r = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = (f[..., 0] if a else 1 - f[..., 0]) * (f[..., 1] if b else 1 - f[..., 1]) * (f[..., 2] if c else 1 - f[..., 2])
                r = r + w * _h(i[..., 0] + a, i[..., 1] + b, i[..., 2] + c)
    return r * 2 - 1
def fbm(p, s=1., o=4, g=.5):
    p = np.asarray(p, float) * s; r = 0; a = 1; n = 0
    for k in range(o): r = r + a * vnoise(p + 17.3 * k); n += a; a *= g; p = p * 2.03
    return r / n
# ---------- mesh accumulator
class Mesh:
    def __init__(s): s.v, s.q, s.t, s.uq, s.ut, s.r, s.h, s.n = [], [], [], [], [], [], [], 0
    def add(s, v, q=None, t=None, uv=None, rnd=None, h=None):
        v = np.asarray(v, float).reshape(-1, 3); uv = np.zeros((len(v), 2)) if uv is None else np.asarray(uv, float).reshape(-1, 2)
        if q is not None and len(q): q = np.asarray(q, int); s.q.append(q + s.n); s.uq.append(uv[q])
        if t is not None and len(t): t = np.asarray(t, int); s.t.append(t + s.n); s.ut.append(uv[t])
        s.v.append(v); s.r.append(np.full(len(v), rng.random() if rnd is None else rnd)); s.h.append(np.zeros(len(v)) if h is None else np.broadcast_to(h, len(v))); s.n += len(v)
    def merge(s, o, M=None, off=(0, 0, 0)):
        """copy another accumulator, transformed by 3x3 M and offset"""
        v = np.concatenate(o.v); v = (v @ np.asarray(M).T if M is not None else v) + np.asarray(off); flip = M is not None and np.linalg.det(M) < 0
        if o.q: q = np.concatenate(o.q); u = np.concatenate(o.uq); s.q.append((q[:, ::-1] if flip else q) + s.n); s.uq.append(u[:, ::-1] if flip else u)
        if o.t: q = np.concatenate(o.t); u = np.concatenate(o.ut); s.t.append((q[:, ::-1] if flip else q) + s.n); s.ut.append(u[:, ::-1] if flip else u)
        s.v.append(v); s.r.append((np.concatenate(o.r) + rng.random()) % 1); s.h.append(np.concatenate(o.h)); s.n += len(v)
    def obj(s, name, mat, col, angle=38, smooth=True):
        me = bpy.data.meshes.new("COURT_" + name); v = np.concatenate(s.v)
        q = np.concatenate(s.q) if s.q else np.zeros((0, 4), int); t = np.concatenate(s.t) if s.t else np.zeros((0, 3), int)
        me.vertices.add(len(v)); me.vertices.foreach_set("co", v.astype(np.float32).ravel())
        lo = np.concatenate([q.ravel(), t.ravel()]); me.loops.add(len(lo)); me.loops.foreach_set("vertex_index", lo.astype(np.int32))
        st = np.concatenate([np.arange(len(q)) * 4, len(q) * 4 + np.arange(len(t)) * 3]); me.polygons.add(len(st)); me.polygons.foreach_set("loop_start", st.astype(np.int32))
        uv = np.concatenate([u.reshape(-1, 2) for u in (s.uq + s.ut)]); l = me.uv_layers.new(name="UVMap"); l.uv.foreach_set("vector", uv.astype(np.float32).ravel())
        for nm, d in (("rnd", s.r), ("h", s.h)): a = me.attributes.new(nm, 'FLOAT', 'POINT'); a.data.foreach_set("value", np.concatenate(d).astype(np.float32))
        me.update(calc_edges=True); me.polygons.foreach_set("use_smooth", np.full(len(st), smooth)); 
        if smooth and angle: me.set_sharp_from_angle(angle=math.radians(angle))
        me.materials.append(mat); o = bpy.data.objects.new("COURT_" + name, me); col.objects.link(o); print(name, len(v), "v"); return o
def grid_q(n, m, close=False, flip=False):
    i, j = np.meshgrid(np.arange(n - 1), np.arange(m if close else m - 1), indexing="ij"); a = i * m + j; b = i * m + (j + 1) % m
    q = np.stack([a, b, b + m, a + m], -1).reshape(-1, 4); return q[:, ::-1] if flip else q
def sweep(M, path, prof, up=(0, 0, 1), scale=None, caps=True, rnd=None, uvs=1., wob=0., h=None):
    """profile (m,2) = (right, up) counterclockwise, swept along the path"""
    p = np.asarray(path, float); prof = np.asarray(prof, float); n, m = len(p), len(prof)
    d = unit(np.gradient(p, axis=0)); r = unit(np.cross(d, np.broadcast_to(np.asarray(up, float), p.shape))); u = np.cross(r, d)
    sc = np.ones((n, 1)) if scale is None else np.asarray(scale, float).reshape(n, -1); pr = prof[None] * sc[:, None, :]
    v = p[:, None] + r[:, None] * pr[..., :1] + u[:, None] * pr[..., 1:]
    if wob: v = v + wob * np.stack([fbm(v + 31. * k, 1.3, 2) for k in range(3)], -1)
    ln = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); pe = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.vstack([prof, prof[:1]]), axis=0), axis=1))])
    o = rng.random(2) * 9; vv = np.concatenate([v, v[:, :1]], 1); uv = np.stack(np.broadcast_arrays(pe[None] + o[0], ln[:, None] + o[1]), -1) * uvs
    rn = rng.random() if rnd is None else rnd; M.add(vv, grid_q(n, m + 1), uv=uv, rnd=rn, h=h)
    if caps:
        for e, f in ((0, 1), (n - 1, 0)):
            c = v[e]; t = [(0, i + 1, i) if f else (0, i, i + 1) for i in range(1, m - 1)]; M.add(c, t=t, uv=prof * uvs + o, rnd=rn, h=h)
def rect(w, h, b=.012):
    w, h = w / 2, h / 2; b = min(b, w * .45, h * .45); return A((-w + b, -h), (w - b, -h), (w, -h + b), (w, h - b), (w - b, h), (-w + b, h), (-w, h - b), (-w, -h + b))
def beam(M, a, b, w, h, bev=.014, seg=None, up=(0, 0, 1), wob=.006, **k):
    a, b = np.asarray(a, float), np.asarray(b, float); L = np.linalg.norm(b - a); n = seg or max(2, int(L / .45) + 1)
    if abs(unit(b - a)[2]) > .95 and up == (0, 0, 1): up = (0, 1, 0)
    sweep(M, a + (b - a) * np.linspace(0, 1, n)[:, None], rect(w, h, bev), up=up, wob=wob, **k)
def lathe(M, prof, c=(0, 0, 0), n=32, poly=0, amp=0., ns=6., rnd=None, seed=0., h=None, rot=0.):
    """prof (k,2)= (radius,z) bottom to top. poly=6 : hexagonal, (k,3) third column = how hexagonal"""
    pr = np.asarray(prof, float); k = len(pr); th = np.linspace(0, 2 * np.pi, n + 1); r = pr[:, :1] * np.ones(n + 1)
    if poly:
        s = 2 * np.pi / poly; ph = (th % s) - s / 2; f = np.cos(s / 2) / np.cos(ph); hx = pr[:, 2:3] if pr.shape[1] > 2 else 1.; r = r * (hx * f[None] + (1 - hx))
    x = np.stack([r * np.cos(th + rot), r * np.sin(th + rot), pr[:, 1:2] * np.ones(n + 1)], -1)
    if amp: x = x + amp * np.stack([fbm(x + seed + 13. * q, ns, 4) for q in range(3)], -1); x[:, -1] = x[:, 0]
    x = x + np.asarray(c); ln = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pr[:, :2], axis=0), axis=1))])
    uv = np.stack(np.broadcast_arrays(th[None] * pr[:, 0].max(), ln[:, None]), -1); M.add(x, grid_q(k, n + 1), uv=uv, rnd=rnd, h=None if h is None else np.repeat(h, n + 1))
    return x
def resample(pts, n):
    p = np.asarray(pts, float); d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); s = np.linspace(0, d[-1], n); return np.stack([np.interp(s, d, p[:, i]) for i in range(p.shape[1])], -1)
