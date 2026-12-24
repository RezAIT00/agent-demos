"""ARMOUR KIT (owner CUIRASS). Same lacquer, lames and silk lacing for every armour part.
  import sys; sys.path.insert(0,'core'); from common import *; import armour_kit as K
  M = K.mats('A')            # or 'B': dict lacquer lace leather gold iron cord lining cloth
  mb = K.MB()                # mesh builder: collects many pieces into ONE object
  L1 = K.Lame(ctrl)          # ctrl = coarse (nu,nv,3) grid of the FRONT surface, metres. u = along, v = top->bottom.
                             # outward normal must be  dP/dv x dP/du ; pass flip=True if yours points inwards
      # options: thick=.002 curl=.0025 (rolled out top edge) pitch=.009 (small scales; None = plain plate) top='kozane'|'iyo'|None  seed=
  L1.add(mb, M['lacquer'])   # solid plate with rounded, worn edges
  p,n = L1.at(s,t)           # point + normal on the finished surface, s = metres along, t = metres below the top edge (arrays ok). L1.L, L1.H = size
  K.lace_sugake(mb, M['lace'], upper, lower, cols=[s fractions 0..1])     # pairs of cords, sparse (suit A)
  K.lace_kebiki(mb, M['lace'], upper, lower, step=.0085)                  # close-laced (suit B)
  K.stitches(mb, M['lace'], lame, t=.010, step=.008, slant=.004)          # decorative row along a lame
  K.braid(mb, M['lace'], pts, nrm, w=.006, h=.0018)   # flat braid along ANY path, real plait relief.  nrm = up direction(s)
  K.cord(mb, M['cord'], pts, r=.003, ply=3)           # round twisted cord along any path
  K.tube(mb, mat, pts, r) ; K.fray(mb, mat, p, d, n=14, L=.02) ; K.tassel(mb, mat, p, L=.09, r=.012)
  o = mb.object('KABUTO_x', collection, bone='head')  # or weights=lambda P: {'spine': w1, 'chest': w2} (arrays, sum 1), pivot=(x,y,z)
Lower lames sit OUTSIDE the bottom of the lame above; the cord leaves the upper lame at mid height, runs down its front and
tucks behind the top edge of the next one (as on real sode / kusazuri).
Own mesh + kit lacquer: call K.stamp(obj) once (rest coordinates 'rco' so texture does not swim, 'wear' on edges, 'rnd').
Lace/cord materials need the attributes the kit writes, so make those with braid()/cord()."""
import bpy, math
import numpy as np

# ------------------------------------------------------------------ helpers
def nz(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
def sst(a, b, x): x = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return x * x * (3 - 2 * x)
def wob(x, seed=0., f=1.):
    """smooth 1D noise about -1..1"""
    x = np.asarray(x, float) * f; s = seed * 12.9898
    return (np.sin(x * 1.0 + s) + np.sin(x * 2.17 + s * 1.7) * .6 + np.sin(x * 4.31 + s * 2.3) * .35) / 1.6
def rh(i, seed=0):
    """random 0..1 per integer"""
    return np.modf(np.abs(np.sin(np.asarray(i) * 127.1 + seed * 311.7 + 1.3) * 43758.5453))[0]
def resample(p, step=None, n=None):
    p = np.asarray(p, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p[:, :3], axis=0), axis=1))]
    n = n or max(3, int(round(d[-1] / step)) + 1); q = np.linspace(0, d[-1], n)
    return np.stack([np.interp(q, d, p[:, k]) for k in range(p.shape[1])], 1)
def smooth(p, step=.002, it=2):
    """Chaikin corner cutting of a polyline, ends kept"""
    p = np.asarray(p, float)
    for _ in range(it):
        a = p[:-1] * .75 + p[1:] * .25; b = p[:-1] * .25 + p[1:] * .75
        p = np.concatenate([p[:1], np.stack([a, b], 1).reshape(-1, p.shape[1]), p[-1:]])
    return resample(p, step)

class MB:
    def __init__(s): s.v = []; s.f = []; s.uv = []; s.w = []; s.r = []; s.m = []; s.mats = []; s.n = 0
    def mi(s, m):
        if m not in s.mats: s.mats.append(m)
        return s.mats.index(m)
    def add(s, v, f, mat, uv=None, wear=0., rnd=0.):
        v = np.asarray(v, float).reshape(-1, 3); f = np.asarray(f, int).reshape(-1, 4); k = len(v)
        s.v.append(v); s.f.append(f + s.n); s.n += k
        s.uv.append(np.zeros((k, 2)) if uv is None else np.asarray(uv, float).reshape(-1, 2))
        s.w.append(np.broadcast_to(np.asarray(wear, float).ravel(), (k,)) if np.size(wear) in (1, k) else np.zeros(k))
        s.r.append(np.broadcast_to(np.asarray(rnd, float).ravel(), (k,))); s.m.append(np.full(len(f), s.mi(mat)))
    def grid(s, P, mat, uv=None, wear=0., rnd=0., close=False):
        """P (n,m,3) -> quads. close = second axis wraps"""
        n, m = P.shape[:2]; i = np.arange(n * m).reshape(n, m)
        if close: i = np.concatenate([i, i[:, :1]], 1)
        s.add(P, np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1), mat, uv, wear, rnd)
    def faces(s): return sum(len(f) for f in s.f)
    def object(s, name, col, bone=None, weights=None, pivot=None, smoothing=True):
        V = np.concatenate(s.v); F = np.concatenate(s.f); me = bpy.data.meshes.new(name)
        me.vertices.add(len(V)); me.vertices.foreach_set('co', V.astype('f').ravel())
        tri = F[:, 3] == F[:, 2]; cnt = np.where(tri, 3, 4); st = np.r_[0, np.cumsum(cnt)[:-1]]
        keep = np.ones(F.shape, bool); keep[tri, 3] = False; li = F[keep]
        me.loops.add(len(li)); me.loops.foreach_set('vertex_index', li.astype('i'))
        me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', st.astype('i'))
        me.update(calc_edges=True); me.polygons.foreach_set('material_index', np.concatenate(s.m).astype('i'))
        me.polygons.foreach_set('use_smooth', np.full(len(F), smoothing))
        for m in s.mats: me.materials.append(m)
        def at(nm, ty, d, k): a = me.attributes.new(nm, ty, 'POINT'); a.data.foreach_set(k, d.astype('f').ravel())
        at('rco', 'FLOAT_VECTOR', V, 'vector'); at('wear', 'FLOAT', np.concatenate(s.w), 'value'); at('rnd', 'FLOAT', np.concatenate(s.r), 'value')
        uv = np.concatenate(s.uv); at('cuv', 'FLOAT_VECTOR', np.c_[uv, np.zeros(len(uv))], 'vector')
        me.validate(); o = bpy.data.objects.new(name, me); col.objects.link(o)
        if bone: o['bone'] = bone
        if pivot is not None: o['pivot'] = [float(x) for x in pivot]
        if weights: set_weights(o, weights, V)
        return o

def set_weights(o, fn, V=None):
    if V is None: V = np.empty(len(o.data.vertices) * 3, 'f'); o.data.vertices.foreach_get('co', V); V = V.reshape(-1, 3)
    for b, w in fn(V).items():
        g = o.vertex_groups.new(name=b); w = np.round(np.broadcast_to(w, (len(V),)), 2)   # 100 levels are plenty
        for x in np.unique(w):
            if x > 0: g.add(np.nonzero(w == x)[0].tolist(), float(x), 'REPLACE')

def stamp(o, r=None):
    """give any mesh object the attributes the lacquer wants"""
    me = o.data; n = len(me.vertices); co = np.empty(n * 3, 'f'); me.vertices.foreach_get('co', co); V = co.reshape(-1, 3)
    if 'rco' not in me.attributes: me.attributes.new('rco', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', co)
    if 'wear' not in me.attributes:
        import bmesh; bm = bmesh.new(); bm.from_mesh(me); w = np.zeros(n, 'f')
        for e in bm.edges:
            a = 1. if len(e.link_faces) != 2 else sst(.25, .9, e.calc_face_angle_signed(0))
            for v in e.verts: w[v.index] = max(w[v.index], a)
        bm.free(); me.attributes.new('wear', 'FLOAT', 'POINT').data.foreach_set('value', w)
    if 'rnd' not in me.attributes: me.attributes.new('rnd', 'FLOAT', 'POINT').data.foreach_set('value', np.full(n, rh(hash(o.name) % 9999), 'f'))
    return o

# ------------------------------------------------------------------ plates
def _interp_grid(G, u, v):
    """bilinear on (nu,nv,k) with fractional index arrays"""
    nu, nv = G.shape[:2]; u = np.clip(u, 0, nu - 1); v = np.clip(v, 0, nv - 1)
    i = np.minimum(u.astype(int), nu - 2); j = np.minimum(v.astype(int), nv - 2); a = (u - i)[..., None]; b = (v - j)[..., None]
    return (G[i, j] * (1 - a) + G[i + 1, j] * a) * (1 - b) + (G[i, j + 1] * (1 - a) + G[i + 1, j + 1] * a) * b
def _normals(P): return nz(np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)))
def solid(mb, mat, P, thick=.002, N=None, wear=None, rnd=0., closed=False, uv=None, back=True):
    """thick plate from a fine front grid (n,m,3) with rounded rim; keep the outer rows ~thick/2 apart"""
    N = _normals(P) if N is None else N; n, m = P.shape[:2]
    e = np.zeros((n, m)); e[:, 0] = e[:, -1] = 1
    if not closed: e[0] = e[-1] = 1
    F = P - N * (e * thick * .28)[..., None]; B = P - N * (thick * (1 - .28 * e))[..., None]
    w = np.zeros((n, m)) if wear is None else wear; r = np.broadcast_to(np.asarray(rnd, float), (n, m))
    V = np.concatenate([F.reshape(-1, 3), B.reshape(-1, 3)]); i = np.arange(n * m).reshape(n, m); j = i + n * m
    q = lambda a, b, c, d: np.stack([a, b, c, d], -1).reshape(-1, 4)
    bk = q(j[:-1, :-1], j[1:, :-1], j[1:, 1:], j[:-1, 1:])
    if not back: jj = np.arange(m - 1); keep = (jj < 3) | (jj > m - 4); bk = bk.reshape(n - 1, m - 1, 4)[:, keep].reshape(-1, 4)      # inside hidden by the body: rims only
    f = [q(i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]), bk,
         q(i[:-1, 0], i[1:, 0], j[1:, 0], j[:-1, 0]), q(i[:-1, -1], j[:-1, -1], j[1:, -1], i[1:, -1])]
    if not closed: f += [q(i[0, :-1], j[0, :-1], j[0, 1:], i[0, 1:]), q(i[-1, :-1], i[-1, 1:], j[-1, 1:], j[-1, :-1])]
    U = np.zeros((n * m, 2)) if uv is None else uv.reshape(-1, 2)
    mb.add(V, np.concatenate(f), mat, np.r_[U, U], np.r_[w.ravel(), w.ravel() * .8], np.r_[r.ravel(), r.ravel()])

class Lame:
    def __init__(s, C, thick=.002, curl=.0025, pitch=None, top=None, seed=0, flip=False, dent=1., res=.006, rows=9, ridge=.0009, edge=1., var=1., nick=1., pr=(.0, .07, .2, .5, .85)):
        C = np.asarray(C, float); s.flip = flip; s.thick = thick; s.seed = seed
        s.L = np.linalg.norm(np.diff(C.mean(1), axis=0), axis=1).sum(); s.H = np.linalg.norm(np.diff(C.mean(0), axis=0), axis=1).sum()
        eps = thick * .45
        if pitch:
            k = max(2, int(round(s.L / pitch))); s.k = k; pr = np.array(pr); u = np.r_[(np.arange(k)[:, None] + pr).ravel(), k] / k
        else: k = 0; u = np.linspace(0, 1, max(4, int(s.L / res)))
        u = np.unique(np.r_[0, eps / s.L, u[(u > 1.6 * eps / s.L) & (u < 1 - 1.6 * eps / s.L)], 1 - eps / s.L, 1])
        t = np.r_[0, eps, eps * 2.4, .0045, .008, np.linspace(.013, s.H - eps * 2.4, max(2, rows - 5)), s.H - eps, s.H] / s.H; t = np.unique(np.clip(t, 0, 1))
        # arc-length index in the control grid
        du = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C.mean(1), axis=0), axis=1))]; dv = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C.mean(0), axis=0), axis=1))]
        ui = np.interp(u * s.L, du, np.arange(len(du))); vi = np.interp(t * s.H, dv, np.arange(len(dv)))
        U, Vv = np.meshgrid(ui, vi, indexing='ij'); P = _interp_grid(C, U, Vv); N = _normals(P) * (-1 if flip else 1)
        S = np.repeat(u[:, None] * s.L, len(t), 1); T = np.repeat(t[None] * s.H, len(u), 0); D = nz(np.gradient(P, axis=1)); R = np.full(S.shape, float(rh(seed, 3)))
        h = curl * (1 + .45 * wob(S, seed + 8.1, 60)) * sst(.0065, 0, T) + (wob(S, seed + .3, 23) * .0006 + wob(S + T * 3, seed + 1.7, 90) * .00022) * dent      # curl + dents
        lift = wob(S, seed + 5, 35) * .0005 * edge; Rn = np.random.RandomState(int(abs(seed)) * 7 + 11); hurt = np.zeros(S.shape)
        for q in range(Rn.poisson(nick * s.L / .11)):                    # battle nicks in the top edge, some bent outwards
            g = np.exp(-np.abs((S - Rn.uniform(0, s.L)) / Rn.uniform(.0015, .0042)) ** 1.6); dp = Rn.uniform(.0006, .0022); lift = lift - g * dp; h = h + g * sst(.008, 0, T) * Rn.uniform(-.0006, .0016); hurt = np.maximum(hurt, g * sst(.011, .001, T))
        if pitch:
            x = np.clip(u * k, 0, k - 1e-6); ci = np.floor(x).astype(int); fr = x - ci
            hv = (rh(ci, seed) - .5) * var; tilt = (rh(ci, seed + 1) - .5) * var
            prof = ridge * (1 - fr) + ridge * .25 * np.sin(np.pi * fr) + hv * ridge * .45 + tilt * ridge * .5 * (fr - .5)
            low = 1 - .55 * sst(s.H * .45, s.H * .8, T) if top == 'kozane' else 1.
            h = h + prof[:, None] * low; R = np.repeat(rh(ci, seed + 2)[:, None], len(t), 1)
            if top == 'kozane': b = .0016 * (np.sin(np.pi * np.clip(fr * 1.15, 0, 1)) ** .6) + hv * .0012
            elif top == 'iyo': b = .0022 * np.sin(np.pi * fr) ** .5 - .001 * (np.abs(fr - .5) < .12) + hv * .0010
            else: b = hv * .0004
            lift = lift + b[:, None] * edge
        P = P + N * h[..., None] - D * (lift * sst(.012, 0, T))[..., None]
        s.P = P; s.N = _normals(P) * (-1 if flip else 1); s.u = u * s.L; s.t = t * s.H
        ew = np.maximum(sst(.0035, 0, T), sst(.0028, 0, s.H - T)); ew = np.maximum(ew, sst(.004, 0, np.minimum(S, s.L - S)))
        if pitch: ew = np.maximum(ew, (.42 * (fr < .1))[:, None] * np.ones_like(T))
        ew = np.maximum(ew, hurt); s.W = ew; s.R = R; s.S = S; s.T = T
    def at(s, a, t):
        a, t = np.broadcast_arrays(np.asarray(a, float), np.asarray(t, float)); i = np.interp(a, s.u, np.arange(len(s.u))); j = np.interp(t, s.t, np.arange(len(s.t)))
        return _interp_grid(s.P, i, j), nz(_interp_grid(s.N, i, j))
    def add(s, mb, mat, back=True): solid(mb, mat, s.P if not s.flip else s.P[::-1], s.thick, s.N if not s.flip else s.N[::-1], s.W if not s.flip else s.W[::-1], s.R if not s.flip else s.R[::-1], uv=np.stack([s.S, s.T], -1) if not s.flip else np.stack([s.S, s.T], -1)[::-1], back=back); return s

# ------------------------------------------------------------------ silk
def _frames(p, nrm):
    T = nz(np.gradient(p, axis=0)); n = np.broadcast_to(np.asarray(nrm, float), p.shape); n = nz(n - T * (n * T).sum(1, keepdims=True)); return T, n, np.cross(T, n)
def braid(mb, mat, pts, nrm, w=.006, h=.0018, step=.0010, pitch=.0034, rnd=None, k=10, sm=2, relief=1.):
    """flat silk braid; two plaited rows meeting in a V down the middle. step/k set the polygon count"""
    pts = np.asarray(pts, float); nrm = np.asarray(nrm, float)
    q = smooth(np.c_[pts, np.broadcast_to(nrm, pts.shape)], step, sm); p, nn = q[:, :3], nz(q[:, 3:])
    if len(p) < 3: return
    T, N, B = _frames(p, nn); rnd = float(np.random.rand()) if rnd is None else rnd
    v = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; a = (np.arange(k) + .5) / k * 2 * np.pi
    x = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .75; z = np.sign(np.sin(a)) * np.abs(np.sin(a)) ** .65
    ph = v[:, None] / pitch + rnd * 7 + np.abs(x)[None] * .85; bump = np.abs(np.sin(np.pi * ph)) ** .7
    r = 1 + relief * (.22 * (bump - .6) - .30 * np.exp(-(x / .16) ** 2)[None]); wd = 1 + relief * .07 * (bump - .5) + .05 * wob(v, rnd * 9, 140)[:, None]
    P = p[:, None] + B[:, None] * (x * w / 2 * wd)[..., None] + N[:, None] * (z * h / 2 * r)[..., None]
    mb.grid(P, mat, np.stack(np.broadcast_arrays((x * .5 + .5)[None], v[:, None] + rnd * .5), -1), 0., rnd, close=True)
def cord(mb, mat, pts, r=.003, ply=3, twist=None, k=None, step=None, rnd=None, sm=2, taper=None):
    pts = np.asarray(pts, float); step = step or r * .7; p = smooth(pts, step, sm); k = k or ply * 4; twist = twist or r * 5.5
    T = nz(np.gradient(p, axis=0)); n = np.cross(T[0], [.3, .2, .9]); n = n / np.linalg.norm(n); N = [n]        # parallel transport
    for t in T[1:]: n = n - t * n.dot(t); n = n / np.linalg.norm(n); N.append(n)
    N = np.array(N); B = np.cross(T, N); v = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; rnd = float(np.random.rand()) if rnd is None else rnd
    a = np.arange(k) / k * 2 * np.pi; ph = a[None] * ply + v[:, None] / twist * 2 * np.pi * (1 if ply > 1 else 0)
    R = r * (.80 + .22 * np.abs(np.cos(ph / 2)) ** .6 if ply > 1 else np.ones_like(ph)) * (1 + .04 * wob(v, rnd * 9, 80))[:, None]
    if taper is not None: R = R * np.interp(v / v[-1], np.linspace(0, 1, len(taper)), taper)[:, None]
    P = p[:, None] + (N[:, None] * np.cos(a)[None, :, None] + B[:, None] * np.sin(a)[None, :, None]) * R[..., None]
    mb.grid(P[:, ::-1], mat, np.stack([ph[:, ::-1] / (2 * np.pi), np.repeat(v[:, None], k, 1)], -1), 0., rnd, close=True)
def tube(mb, mat, pts, r=.002, k=8, step=None, wear=.3, rnd=None, sm=1):
    p = smooth(pts, step or max(r, .002), sm); nn = np.cross(nz(np.gradient(p, axis=0)), [.31, .17, .93]); T, N, B = _frames(p, nz(nn)); a = np.arange(k) / k * 2 * np.pi
    v = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    P = p[:, None] + (N[:, None] * np.cos(a)[None, :, None] + B[:, None] * np.sin(a)[None, :, None]) * r * (1 + .06 * wob(v, 3, 90))[:, None, None]
    mb.grid(P[:, ::-1], mat, np.stack(np.broadcast_arrays(a[None] / 6.283, v[:, None]), -1), wear, float(np.random.rand()) if rnd is None else rnd, close=True)
def fray(mb, mat, p, d, n=14, L=.02, r=.00016, spread=.5, g=(0, 0, -1)):
    """loose silk filaments out of point p in direction d"""
    p = np.asarray(p, float); d = nz(np.asarray(d, float)); g = np.asarray(g, float); R = np.random
    for _ in range(n):
        e = nz(d + R.normal(0, spread, 3)); l = L * R.uniform(.35, 1.1); t = np.linspace(0, 1, 6)[:, None]
        q = p + R.normal(0, .0009, 3) + (e * t + (g * .7 + R.normal(0, .25, 3)) * t * t) * l; tube(mb, mat, q, r, k=3, step=l / 7, wear=0)
def tassel(mb, mat, p, L=.09, r=.012, n=170, d=(0, 0, -1), seed=0):
    """tied head + soaked, clumped strands"""
    R = np.random.RandomState(seed); p = np.asarray(p, float); d = nz(np.asarray(d, float)); a = nz(np.cross(d, [.2, .9, .1])); b = np.cross(d, a)
    th = np.linspace(0, 2 * np.pi, 14); hd = L * .24
    for i in range(6): z = hd * (.35 + i * .09); cord(mb, mat, [p + d * z + (a * np.cos(x) + b * np.sin(x)) * r * .62 for x in th], r * .085, 2, step=r * .12, k=6)
    cl = R.rand(9) * 6.283
    for i in range(n):
        c = cl[i % 9] + R.normal(0, .28); q = r * np.sqrt(R.uniform(.05, 1)); o = a * np.cos(c) + b * np.sin(c); t = np.linspace(0, 1, 9)[:, None]; l = L * R.uniform(.86, 1.04)
        rad = q * np.interp(t, [0, .12, .3, .55, 1], [.55, 1., .6, .95, .72 + .3 * R.rand()]); c2 = a * np.cos(cl[i % 9]) + b * np.sin(cl[i % 9])
        cord(mb, mat, p + d * t * l + o * rad + c2 * r * .3 * t ** 2 + R.normal(0, r * .04, (9, 3)) * t, r * .055, 2, k=4, step=.004, sm=1)

# ------------------------------------------------------------------ lacing patterns
def _below(up, lo, su):
    """s on the lower lame under point su of the upper one (closest point when lengths differ a lot, e.g. narrow chest plate over a full row)"""
    if abs(up.L / lo.L - 1) < .12: return su / up.L * lo.L
    p, _ = up.at(su, up.H); e, _ = lo.at(lo.u, np.zeros(len(lo.u))); return lo.u[np.argmin(((e - p)[:, :2] ** 2).sum(1))]
def _hang(mb, mat, up, lo, su, sl, t0, w, h, slack, **k):
    """one cord: out of the upper lame at t0, down its front, tucked behind the top edge of the lower lame"""
    p0, n0 = up.at(su, t0); p1, n1 = up.at(su, t0 + .003); e = min(up.H, t0 + 1); pe, ne = lo.at(sl, .0028); q0, m0 = lo.at(sl, 0.)
    a = p0 - n0 * .002; b = p0 * .6 + p1 * .4 + n0 * (h * .5 + .0002); end = pe - ne * (lo.thick + h * .6); top = q0 - m0 * (lo.thick * .7 + h * .5) + np.array([0, 0, .0005])
    d = top - b; L = np.linalg.norm(d); out = nz(n0 + m0); x = np.array([.33, .66])[:, None]
    # stay in front of the upper lame
    mid = b + d * x + out * (np.array([.5, .55])[:, None] * slack); T = np.clip(t0 + .003 + L * x[:, 0], 0, up.H)
    s, ns = up.at(su + (sl / lo.L - su / up.L) * 0, T); dep = ((mid - s) * ns).sum(1); mid = mid + ns * np.maximum(0, h * .55 - dep)[:, None]
    braid(mb, mat, np.vstack([a, b, mid, top, end]), np.vstack([n0, n0, out, out, m0, m0]), w, h, **k)
def _stitch(mb, mat, L, s0, t0, s1, t1, w, h, puff=1., **k):
    p, n = L.at(np.array([s0, s0 * .75 + s1 * .25, (s0 + s1) / 2, s0 * .25 + s1 * .75, s1]), np.array([t0, t0 * .75 + t1 * .25, (t0 + t1) / 2, t0 * .25 + t1 * .75, t1]))
    o = np.array([-.8, .55, .75, .55, -.8]) * h * puff; braid(mb, mat, p + n * o[:, None], n, w, h, **k)
def lace_sugake(mb, mat, up, lo, cols, w=.0068, h=.0017, gap=.0085, t_out=.5, slack=.0035, seed=0, broken=.02, **k):
    """pairs of cords at fractions cols (0..1) of the length; little crossed stitch on the lower lame"""
    R = np.random.RandomState(seed + 7)
    for c in cols:
        for g in (-.5, .5):
            su = np.clip(c * up.L, gap * .5, up.L - gap * .5) + g * gap; sl = np.clip(_below(up, lo, su) + R.normal(0, .0005), .002, lo.L - .002)
            if R.rand() < broken:
                p, n = up.at(su, up.H * t_out); l = R.uniform(.008, .016); braid(mb, mat, [p - n * .002, p + n * .002, p + n * .004 + [0, 0, -l * .6], p + n * .005 + [0, 0, -l]], n, w, h, **k); fray(mb, mat, p + n * .005 + [0, 0, -l], (0, 0, -1), 16, .014); continue
            _hang(mb, mat, up, lo, su, sl, up.H * t_out + R.normal(0, .0006), w * R.uniform(.92, 1.06), h, slack * R.uniform(.2, 1.7), **k)
        s = np.clip(_below(up, lo, np.clip(c * up.L, gap * .5, up.L - gap * .5)), gap, lo.L - gap); a = gap * .55; t = lo.H * t_out * .52; q = .0036
        _stitch(mb, mat, lo, s - a, t - q, s + a, t + q, w * .8, h, **k); _stitch(mb, mat, lo, s + a, t - q, s - a, t + q, w * .8, h, 1.9, **k)
def lace_kebiki(mb, mat, up, lo, step=.0085, w=None, h=.0017, t_out=.42, slack=.002, seed=0, broken=.012, margin=.004, res=.0025, **k):
    n = max(2, int(round((min(up.L, lo.L * 1.1) - 2 * margin) / step))); w = w or step * .9; R = np.random.RandomState(seed + 13); k = dict(step=res, k=6, relief=.5, sm=1) | k; run = 0
    for i in range(n):
        f = (i + .5) / n; su = margin + f * (up.L - 2 * margin); sl = np.clip(_below(up, lo, su) + R.normal(0, .0004), .002, lo.L - .002); run = max(0, run - 1)
        if R.rand() < broken * .35: run = R.randint(2, 6)                       # worn through in patches, not evenly
        if R.rand() < (.7 if run else broken * .4):
            p, nn = up.at(su, up.H * t_out); l = R.uniform(.004, .014)
            braid(mb, mat, [p - nn * .002, p + nn * .002, p + nn * .004 + [0, 0, -l * .6], p + nn * .005 + [0, 0, -l]], nn, w, h, **k); fray(mb, mat, p + nn * .005 + [0, 0, -l], (0, 0, -1), 12, .012); continue
        _hang(mb, mat, up, lo, su, sl, up.H * t_out + R.normal(0, .0005), w * R.uniform(.9, 1.05), h, slack * (R.uniform(0, 1.6) + 2.2 * (R.rand() < .05)), **k)
def stitches(mb, mat, L, t=.01, step=.008, slant=.004, w=.0045, h=.0018, s0=.004, seed=0, vert=.0, **k):
    """row of slanting stitches along a lame (use twice with -slant for a cross row)"""
    n = int((L.L - 2 * s0) / step); R = np.random.RandomState(seed + 3); k = dict(step=.0017, k=6, sm=1) | k
    for i in range(n):
        c = s0 + (i + .5) * (L.L - 2 * s0) / n; q = .5 * (vert or slant); _stitch(mb, mat, L, c - step * .42, t - q + R.normal(0, .0003), c + step * .42, t + q, w * R.uniform(.92, 1.08), h, **k)

# ------------------------------------------------------------------ materials
class NT:
    """tiny node language: every call returns an output socket"""
    def __init__(s, mat): mat.use_nodes = True; s.t = mat.node_tree; s.t.nodes.clear(); s.x = 0
    def n(s, ty, **kw):
        a = s.t.nodes.new(ty); s.x += 1; a.location = ((s.x % 12) * 190, -(s.x // 12) * 260)
        for k, v in kw.items(): setattr(a, k, v)
        return a
    def set(s, sock, v):
        if v is None: return
        if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, sock)
        else:
            if sock.type == 'RGBA' and len(v) == 3: v = (*v, 1)
            sock.default_value = v
    def attr(s, name, vec=False): a = s.n('ShaderNodeAttribute'); a.attribute_name = name; return a.outputs['Vector'] if vec else a.outputs['Fac']
    def m(s, op, a, b=None, c=None, clamp=False):
        x = s.n('ShaderNodeMath', operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b, c)): s.set(x.inputs[i], v)
        return x.outputs[0]
    def vm(s, op, a, b=None):
        x = s.n('ShaderNodeVectorMath', operation=op); s.set(x.inputs[0], a)
        if b is not None: s.set(x.inputs[1], b)
        return x.outputs[0]
    def noise(s, vec, scale, detail=3, rough=.55, dist=0.):
        x = s.n('ShaderNodeTexNoise'); s.set(x.inputs['Vector'], vec); s.set(x.inputs['Scale'], scale); s.set(x.inputs['Detail'], detail); s.set(x.inputs['Roughness'], rough); s.set(x.inputs['Distortion'], dist); return x.outputs[0]
    def ss(s, x, a, b, lo=0., hi=1.):
        r = s.n('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP'); s.set(r.inputs[0], x)
        for i, v in zip((1, 2, 3, 4), (a, b, lo, hi)): s.set(r.inputs[i], v)
        return r.outputs[0]
    def mix(s, f, a, b, mode='MIX'):
        x = s.n('ShaderNodeMix', data_type='RGBA', blend_type=mode); i = [k for k in x.inputs if k.type == 'RGBA' and k.enabled]; s.set(next(k for k in x.inputs if k.enabled and k.type == 'VALUE'), f); s.set(i[0], a); s.set(i[1], b)
        return next(o for o in x.outputs if o.enabled)
    def f(s, f_, a, b):
        x = s.n('ShaderNodeMix', data_type='FLOAT'); i = [k for k in x.inputs if k.enabled]; s.set(i[0], f_); s.set(i[1], a); s.set(i[2], b); return next(o for o in x.outputs if o.enabled)
    def bump(s, h, dist, strength=1., nrm=None):
        x = s.n('ShaderNodeBump'); s.set(x.inputs['Height'], h); s.set(x.inputs['Distance'], dist); s.set(x.inputs['Strength'], strength); s.set(x.inputs['Normal'], nrm); return x.outputs[0]
    def out(s, **kw):
        b = s.n('ShaderNodeBsdfPrincipled'); o = s.n('ShaderNodeOutputMaterial'); s.t.links.new(b.outputs[0], o.inputs[0])
        for k, v in kw.items(): s.set(b.inputs[k.replace('_', ' ')], v)
        return b
PAL = {
 'A': dict(lac=(.0045, .0042, .0045), lac2=(.012, .008, .006), primer=(.055, .026, .013), metal=(.13, .105, .085), rust=(.07, .028, .011),
           lace=(.0072, .0082, .0118), lace2=(.0135, .0145, .0185), lace_dirt=(.010, .009, .008), leather=(.030, .018, .011), cloth=(.0105, .0108, .0125), crack=.0),
 'B': dict(lac=(.088, .0062, .0042), lac2=(.040, .0036, .0028), primer=(.012, .008, .007), metal=(.12, .095, .08), rust=(.055, .024, .012),
           lace=(.165, .140, .104), lace2=(.080, .067, .050), lace_dirt=(.024, .017, .011), leather=(.018, .010, .007), cloth=(.045, .012, .010), crack=1.0)}
def _new(name):
    m = bpy.data.materials.get(name)
    return (m, True) if m else (bpy.data.materials.new(name), False)
def lacquer(suit='A', name=None, mud=True, wear=1., col=None):
    """urushi over iron: clear coat, uneven depth, brush marks, scratches, edge chips to primer and iron, mud below knee height"""
    m, old = _new(name or f'KIT_lacquer_{suit}'); p = PAL[suit]
    if old: return m
    k = NT(m); co = k.attr('rco', True); ew = k.attr('wear'); rn = k.attr('rnd'); off = k.n('ShaderNodeCombineXYZ'); k.set(off.inputs[0], k.m('MULTIPLY', rn, 3.7)); k.set(off.inputs[1], k.m('MULTIPLY', rn, 1.9)); cr = k.vm('ADD', co, off.outputs[0])
    n1 = k.noise(cr, 38, 4, .6); n2 = k.noise(co, 170, 5, .65); n3 = k.noise(co, 900, 3, .6); big = k.noise(co, 9, 3)
    # chips: edges first, plus some islands in the field
    e = k.m('ADD', k.m('MULTIPLY', ew, .74 * wear), k.m('MULTIPLY', k.m('SUBTRACT', n2, .5), 1.15)); e = k.m('ADD', e, k.m('MULTIPLY', k.m('SUBTRACT', big, .5), .9)); e = k.m('ADD', e, k.m('MULTIPLY', k.m('SUBTRACT', n3, .5), .30))
    chip = k.ss(e, .50, .56); bare = k.ss(e, .64, .74)
    # scratches: thin contour lines of stretched noise in two directions
    def scr(rot, s, sc, lim):
        mp = k.n('ShaderNodeMapping'); k.set(mp.inputs['Vector'], cr); mp.inputs['Rotation'].default_value = rot; mp.inputs['Scale'].default_value = s; q = k.noise(mp.outputs[0], sc, 1, .5, .15)
        return k.m('MULTIPLY', k.ss(k.m('ABSOLUTE', k.m('SUBTRACT', q, .5)), .0, .011, 1., 0.), k.ss(k.noise(co, 60, 2), lim, lim + .10))
    sc = k.m('MAXIMUM', scr((.3, .5, .2), (1, 1, .06), 330, .53), scr((.2, 1.25, .9), (1, 1, .05), 260, .56))
    base = k.mix(k.ss(n1, .35, .7), p['lac'], p['lac2']) if col is None else k.mix(k.ss(n1, .35, .7), col, tuple(c * .45 for c in col))
    base = k.mix(k.m('MULTIPLY', k.m('SUBTRACT', rn, .35), .55, clamp=True), base, p['lac2'])
    if p['crack']:
        v = k.n('ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE'); k.set(v.inputs['Vector'], k.vm('ADD', co, k.vm('SCALE', co))); k.set(v.inputs['Scale'], 210)
        ck = k.m('MULTIPLY', k.ss(v.outputs['Distance'], .0, .045, 1., 0.), k.ss(big, .50, .60)); base = k.mix(k.m('MULTIPLY', ck, .85), base, p['primer'])
    base = k.mix(k.m('MULTIPLY', sc, .30), base, (.16, .13, .11)); prim = k.mix(k.ss(n2, .35, .65), p['primer'], tuple(c * .4 for c in p['primer'])); met = k.mix(k.ss(n3, .4, .6), p['rust'], p['metal'])
    c = k.mix(bare, k.mix(chip, base, prim), met)
    z = k.n('ShaderNodeSeparateXYZ'); k.set(z.inputs[0], co); zz = z.outputs[2]
    if mud:
        mu = k.m('ADD', k.ss(zz, .95, .12), k.m('MULTIPLY', k.m('SUBTRACT', n1, .5), 1.1)); mu = k.m('MULTIPLY', k.ss(k.m('ADD', mu, k.m('MULTIPLY', k.m('SUBTRACT', n2, .5), .8)), .55, 1.05), .85); grime = k.m('MULTIPLY', k.ss(n2, .50, .72), .18)
        mu = k.m('MAXIMUM', mu, grime); c = k.mix(mu, c, (.022, .016, .010))
    else: mu = 0.
    lacq = k.m('SUBTRACT', 1., chip); h = k.m('ADD', k.m('MULTIPLY', n1, .55), k.m('MULTIPLY', n2, .10))                              # uneven depth
    br = k.n('ShaderNodeMapping'); k.set(br.inputs['Vector'], cr); br.inputs['Scale'].default_value = (.16, .16, 1.6); brush = k.noise(br.outputs[0], 420, 3, .6); h = k.m('ADD', h, k.m('MULTIPLY', brush, .045))
    nb = k.bump(h, .0016, .8); step = k.m('ADD', k.m('MULTIPLY', lacq, .55), k.m('MULTIPLY', k.m('SUBTRACT', 1., bare), .45)); step = k.m('ADD', step, k.m('MULTIPLY', n3, k.m('MULTIPLY', chip, .5))); nc = k.bump(k.m('SUBTRACT', step, k.m('MULTIPLY', sc, .12)), .00035, 1., nb)
    ro = k.m('ADD', .17, k.m('MULTIPLY', k.ss(n2, .3, .75), .20)); ro = k.f(chip, ro, k.m('ADD', .46, k.m('MULTIPLY', n3, .25))); ro = k.f(k.m('MULTIPLY', sc, .5), ro, .5)
    if mud: ro = k.f(mu, ro, .55)
    k.out(Base_Color=c, Metallic=k.m('MULTIPLY', bare, .85), Roughness=ro, IOR=1.54, Normal=nc, Coat_Weight=k.m('MULTIPLY', lacq, k.m('SUBTRACT', 1., mu) if mud else 1.), Coat_Roughness=k.m('ADD', .035, k.m('MULTIPLY', k.ss(n1, .3, .75), .13)), Coat_IOR=1.55, Coat_Normal=nc)
    return m
def silk(suit='A', kind='lace', name=None, col=None, wet=.6):
    """kind 'lace' = flat braid (braid()), 'cord' = twisted round cord (cord())"""
    m, old = _new(name or f'KIT_{kind}_{suit}'); p = PAL[suit]
    if old: return m
    k = NT(m); co = k.attr('rco', True); rn = k.attr('rnd'); uv = k.n('ShaderNodeSeparateXYZ'); k.set(uv.inputs[0], k.attr('cuv', True)); u, v = uv.outputs[0], uv.outputs[1]
    if kind == 'lace':
        x = k.m('ABSOLUTE', k.m('SUBTRACT', u, .5)); ph = k.m('ADD', k.m('DIVIDE', v, .0017), k.m('MULTIPLY', x, 5.4)); st = k.m('ABSOLUTE', k.m('SINE', k.m('MULTIPLY', ph, math.pi))); gap = k.ss(x, .0, .05)
        th = k.m('MULTIPLY', k.m('SINE', k.m('ADD', k.m('MULTIPLY', x, 95), k.m('MULTIPLY', v, 5200))), .12); h = k.m('ADD', k.m('MULTIPLY', st, gap), th)
    else:
        st = k.m('ABSOLUTE', k.m('COSINE', k.m('MULTIPLY', u, math.pi))); th = k.m('SINE', k.m('ADD', k.m('MULTIPLY', u, 44), k.m('MULTIPLY', v, 2600))); h = k.m('ADD', st, k.m('MULTIPLY', th, .16))
    a, b = (p['lace'], p['lace2']) if col is None else (col, tuple(c * .6 for c in col)); n1 = k.noise(co, 26, 5, .68); n2 = k.noise(co, 420, 3, .6)
    c = k.mix(k.ss(k.m('ADD', k.m('MULTIPLY', rn, .5), k.m('MULTIPLY', n1, .6)), .3, .85), a, b); dirt = k.ss(k.m('ADD', n1, k.m('MULTIPLY', n2, .35)), .58, .82); c = k.mix(k.m('MULTIPLY', dirt, .75), c, p['lace_dirt'])
    c = k.mix(k.m('MULTIPLY', k.ss(st, .45, .0), .75), c, tuple(q * .28 for q in a)); z = k.n('ShaderNodeSeparateXYZ'); k.set(z.inputs[0], co); c = k.mix(k.m('MULTIPLY', k.ss(k.m('ADD', z.outputs[2], k.m('MULTIPLY', n1, .5)), 1.05, .55), .6), c, p['lace_dirt'])
    k.out(Base_Color=c, Roughness=k.m('ADD', .50, k.m('MULTIPLY', n2, .35)), Normal=k.bump(k.m('ADD', h, k.m('MULTIPLY', n2, .8)), .00055, 1.), Coat_Weight=wet * .28, Coat_Roughness=.36, Coat_IOR=1.33, Sheen_Weight=.06, Sheen_Roughness=.4)
    return m
def leather(suit='A', name=None):
    m, old = _new(name or f'KIT_leather_{suit}'); p = PAL[suit]['leather']
    if old: return m
    k = NT(m); co = k.attr('rco', True); w = k.attr('wear'); n1 = k.noise(co, 60, 4); v = k.n('ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE'); k.set(v.inputs['Vector'], co); k.set(v.inputs['Scale'], 900); n2 = k.noise(co, 500, 3)
    c = k.mix(k.ss(n1, .3, .7), p, tuple(q * .45 for q in p)); c = k.mix(k.m('MULTIPLY', k.ss(k.m('ADD', w, k.m('SUBTRACT', n2, .5)), .55, .9), .6), c, tuple(min(1, q * 4 + .02) for q in p))
    k.out(Base_Color=c, Roughness=k.m('ADD', .38, k.m('MULTIPLY', n2, .3)), Normal=k.bump(k.m('ADD', k.ss(v.outputs['Distance'], 0, .25), k.m('MULTIPLY', n1, 1.2)), .0004, .7), Coat_Weight=.25, Coat_Roughness=.2, Coat_IOR=1.33); return m
def metal(kind='gold', name=None):
    """'gold' = dull fire-gilt copper, worn; 'iron' = dark russet iron"""
    m, old = _new(name or f'KIT_{kind}')
    if old: return m
    k = NT(m); co = k.attr('rco', True); w = k.attr('wear'); n1 = k.noise(co, 90, 4, .6); n2 = k.noise(co, 700, 4, .65)
    if kind == 'gold': a, b, d = (.40, .255, .105), (.20, .112, .046), (.028, .018, .011)
    else: a, b, d = (.105, .088, .075), (.050, .032, .022), (.014, .010, .008)
    c = k.mix(k.ss(n1, .35, .65), a, b); dk = k.ss(k.m('ADD', n1, k.m('MULTIPLY', n2, .5)), .66, .88); c = k.mix(k.m('MULTIPLY', dk, .8), c, d); c = k.mix(k.m('MULTIPLY', w, k.ss(n2, .4, .6)), c, tuple(min(1, q * 1.4) for q in a))
    k.out(Base_Color=c, Metallic=k.f(dk, 1., .5), Roughness=k.m('ADD', .27, k.m('ADD', k.m('MULTIPLY', n2, .22), k.m('MULTIPLY', dk, .25))), Normal=k.bump(k.m('ADD', n1, k.m('MULTIPLY', n2, .35)), .0006, .6)); return m
def cloth(suit='A', name=None, col=None, scale=1500):
    """coarse hemp/cotton weave, damp (linings, collar, sash)"""
    m, old = _new(name or f'KIT_cloth_{suit}'); a = col or PAL[suit]['cloth']
    if old: return m
    k = NT(m); co = k.attr('rco', True); uv = k.n('ShaderNodeSeparateXYZ'); k.set(uv.inputs[0], k.attr('cuv', True)); f = 5200. * scale / 1500; x = k.m('SINE', k.m('MULTIPLY', uv.outputs[0], f)); y = k.m('SINE', k.m('MULTIPLY', uv.outputs[1], f)); wv = k.m('MULTIPLY', x, y); n1 = k.noise(co, 30, 5, .65); n2 = k.noise(co, 600, 3)
    c = k.mix(k.ss(n1, .3, .7), a, tuple(q * .4 for q in a)); c = k.mix(k.ss(wv, .3, -.8, 0., .6), c, tuple(q * .3 for q in a))
    k.out(Base_Color=c, Roughness=k.m('ADD', .5, k.m('MULTIPLY', n2, .3)), Normal=k.bump(k.m('ADD', wv, k.m('MULTIPLY', n2, 1.5)), .0003, .7), Coat_Weight=.2, Coat_Roughness=.3, Coat_IOR=1.33, Sheen_Weight=.15); return m
def mats(suit='A'):
    return dict(lacquer=lacquer(suit), lace=silk(suit, 'lace'), cord=silk(suit, 'cord'), leather=leather(suit), gold=metal('gold'), iron=metal('iron'), cloth=cloth(suit), lining=cloth(suit, f'KIT_lining_{suit}', tuple(c * .6 for c in PAL[suit]['cloth'])))
