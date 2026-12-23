"""Procedural meshes for the light world (numpy).  A mesh is (T,N,I): triangles (n,3,3), corner normals (n,3,3), face id (n,)."""
import numpy as np, json, os, math
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class M:
    def __init__(s): s.T, s.N, s.I = [], [], []
    def add(s, T, N=None, i=0):
        T = np.asarray(T, float).reshape(-1, 3, 3)
        if N is None: n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); n /= np.linalg.norm(n, axis=1)[:, None] + 1e-12; N = np.repeat(n[:, None], 3, 1)
        s.T.append(T); s.N.append(np.asarray(N, float).reshape(-1, 3, 3)); s.I.append(np.full(len(T), float(i))); return s
    def grid(s, P, i=0, smooth=True, closed=False):
        """P (a,b,3) surface patch"""
        P = np.asarray(P, float); a, b, _ = P.shape
        if closed: P = np.concatenate([P, P[:, :1]], 1); b += 1
        du = np.gradient(P, axis=0); dv = np.gradient(P, axis=1)
        if closed: dv[:, 0] = dv[:, -1] = (P[:, 1] - P[:, -2]) / 2
        n = np.cross(du, dv); n /= np.linalg.norm(n, axis=2, keepdims=True) + 1e-12
        q = lambda A: np.stack([np.stack([A[:-1, :-1], A[1:, :-1], A[1:, 1:]], 2), np.stack([A[:-1, :-1], A[1:, 1:], A[:-1, 1:]], 2)], 2).reshape(-1, 3, 3)
        return s.add(q(P), q(n) if smooth else None, i)
    def rev(s, prof, n=20, c=(0, 0, 0), i=0, smooth=True):
        a = np.linspace(0, 2 * np.pi, n, endpoint=False); p = np.asarray(prof, float)
        return s.grid(np.stack([p[:, :1] * np.cos(a) + c[0], p[:, :1] * np.sin(a) + c[1], p[:, 1:] + c[2] + 0 * a], -1)[:, ::-1], i, smooth, True)
    def poly(s, V, F, i=0):
        V = np.asarray(V, float); return s.add([[V[f[0]], V[f[k]], V[f[k + 1]]] for f in F for k in range(1, len(f) - 1)], None, i)
    def box(s, c, d, rz=0., i=0):
        x, y, z = np.array(d) / 2.; V = np.array([[a * x, b * y, k * z] for k in (-1, 1) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]); R = np.array([[math.cos(rz), -math.sin(rz), 0], [math.sin(rz), math.cos(rz), 0], [0, 0, 1]])
        return s.poly(V @ R.T + c, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], i)
    def gable(s, c, d, h, rz=0., i=0, over=.06, ax=0):
        """house: base centre c, size d(x,y,z), ridge height h along x (ax=0) or y"""
        x, y, z = d[0] / 2., d[1] / 2., d[2]; s.box((c[0], c[1], c[2] + z / 2), d, rz, i); R = np.array([[math.cos(rz), -math.sin(rz), 0], [math.sin(rz), math.cos(rz), 0], [0, 0, 1]]); o = over
        if ax == 0: V = [[-x - o, -y - o, z - o * .7], [x + o, -y - o, z - o * .7], [x + o, y + o, z - o * .7], [-x - o, y + o, z - o * .7], [-x - o, 0, z + h], [x + o, 0, z + h]]; F = [(0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5), (3, 0, 4)]
        else: V = [[-x - o, -y - o, z - o * .7], [x + o, -y - o, z - o * .7], [x + o, y + o, z - o * .7], [-x - o, y + o, z - o * .7], [0, -y - o, z + h], [0, y + o, z + h]]; F = [(1, 2, 5, 4), (3, 0, 4, 5), (0, 1, 4), (2, 3, 5)]
        return s.poly(np.array(V) @ R.T + c, F, i + 1)
    def tube(s, path, r, n=10, i=0):
        p = np.asarray(path, float); r = np.broadcast_to(np.asarray(r, float), (len(p),)); t = np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1)[:, None] + 1e-12
        u = np.cross(t[0], [0.3, 0.1, 1.]); u /= np.linalg.norm(u); R = []
        for k in range(len(p)):
            u = u - t[k] * u.dot(t[k]); u /= np.linalg.norm(u) + 1e-12; v = np.cross(t[k], u); a = np.linspace(0, 2 * np.pi, n, endpoint=False); R.append(p[k] + r[k] * (np.cos(a)[:, None] * u + np.sin(a)[:, None] * v))
        return s.grid(np.array(R)[:, ::-1], i, True, True)
    def ball(s, c, r, n=16, i=0, sc=(1, 1, 1)):
        a = np.linspace(0, np.pi, n // 2 + 1); P = np.stack([np.sin(a)[:, None] * np.cos(np.linspace(0, 2 * np.pi, n, endpoint=False)), np.sin(a)[:, None] * np.sin(np.linspace(0, 2 * np.pi, n, endpoint=False)), np.cos(a)[:, None] * np.ones(n)], -1)
        return s.grid(P * r * np.array(sc) + c, i, True, True)
    def merge(s, o, A=np.eye(4), i=0):
        T, N, I = o.arr(); A = np.asarray(A, float); L = A[:3, :3]; n = N @ np.linalg.inv(L); n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-12
        s.T.append(T @ L.T + A[:3, 3]); s.N.append(n); s.I.append(I + i); return s
    def arr(s): return np.concatenate(s.T), np.concatenate(s.N), np.concatenate(s.I)

def TRS(t=(0, 0, 0), r=(0, 0, 0), s=1.):
    x, y, z = r; cx, sx, cy, sy, cz, sz = math.cos(x), math.sin(x), math.cos(y), math.sin(y), math.cos(z), math.sin(z)
    R = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1.]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]); A = np.eye(4); A[:3, :3] = R * np.asarray(s, float); A[:3, 3] = t; return A

def castle():
    m = M(); rng = np.random.RandomState(2)
    def tower(x, y, r, h, roof, n=14, z=0., win=True):
        m.rev([(r * 1.06, z - .02), (r * 1.06, z + .12), (r, z + .14), (r, h - .20), (r * 1.14, h - .12), (r * 1.16, h)], n, (x, y, 0), 1, False)
        k = np.linspace(0, 1, 7); m.rev(np.c_[(r * 1.34) * (1 - k) ** 1.35 + .004, h - .03 + roof * k], n, (x, y, 0), 2, True); m.tube([(x, y, h + roof - .05), (x, y, h + roof + .10)], .012, 5, 3); m.ball((x, y, h + roof + .10), .026, 8, 3)
        if win:
            for a in np.linspace(-2.6, -.5, 3): m.box((x + math.cos(a) * r * 1.0, y + math.sin(a) * r * 1.0, h - .42), (.05, .09, .15), a, 6)
    def wall(p, q, h, t=.10):
        p, q = np.array(p, float), np.array(q, float); d = q - p; L = np.linalg.norm(d); a = math.atan2(d[1], d[0]); c = (p + q) / 2; m.box((c[0], c[1], h / 2), (L, t, h), a, 4)
        for k in range(int(L / .13)): e = p + d * (k + .5) * .13 / L; m.box((e[0], e[1], h + .035), (.075, t * 1.1, .07), a, 5)
    T = [(-1.0, .5, .27, 1.05), (.6, 0., .27, 1.12), (1.72, .22, .25, 1.12), (2.22, 1.25, .25, 1.28), (1.55, 2.35, .27, 1.55), (.55, 3.3, .24, 1.75)]
    for x, y, r, h in T: tower(x, y, r, h, .78)
    for a, b in zip(T[:-1], T[1:]): wall(a[:2], b[:2], .72)
    wall((-1.0, .5), (-2.2, 1.7), .8); wall((-2.2, 1.7), (-2.5, 3.0), 1.2)
    m.rev([(.13, 0), (.13, .22), (.10, .30), (.0, .35)], 12, (1.18, .06, 0), 7)                    # gatehouse arch
    m.box((1.18, .10, .45), (.55, .18, .9), .13, 4)
    m.box((-1.75, 2.55, 1.2), (1.5, 1.7, 2.4), 0, 4)                                                # rock/rampart block
    for k in range(5): m.box((-1.75 + k * .3 - .6, 1.70, 1.0), (.07, .10, 2.0), 0, 5)               # buttresses
    m.gable((-.58, 3.0, 0), (1.35, 1.15, 2.75), .62, 0, 8, ax=0)                                    # keep
    for x in np.linspace(-1.1, -.05, 6): m.box((x, 2.40, 2.9), (.09, .08, .14), 0, 6)               # dormers
    for x in np.linspace(-1.05, -.1, 4): m.box((x, 2.42, 2.1), (.11, .06, .42), 0, 6)
    m.gable((-.95, 2.0, 0), (.82, .95, 2.25), .58, 0, 10, ax=1)                                     # chapel
    m.box((-.95, 1.50, 1.7), (.16, .06, .55), 0, 6); m.ball((-.95, 1.50, 2.35), .07, 10, 6)
    m.gable((.45, 2.75, 0), (1.0, .62, 1.45), .42, -.35, 12, ax=0); m.gable((1.05, 2.1, 0), (.9, .5, 1.05), .36, -.55, 12, ax=0)
    for x in np.linspace(.1, .85, 5): m.box((x, 2.45 - .0 * x, 1.05), (.07, .06, .22), -.35, 6)
    tower(-1.52, 2.25, .36, 3.0, 1.05, 16); tower(-2.12, 2.9, .30, 4.65, 1.15, 16); tower(-2.46, 2.75, .15, 3.35, .60, 10, 2.0, False); tower(-1.80, 2.95, .13, 3.4, .55, 10, 2.0, False)
    m.rev([(.40, 3.62), (.40, 3.72), (.30, 3.74)], 16, (-2.12, 2.9, 0), 5, False); m.box((0., 1.4, .01), (3.4, 2.4, .02), 0, 14)
    return m

def car():
    """low fastback coupe, nose towards +x, length about 4.3"""
    m = M(); n = 41; X = np.linspace(-2.12, 2.18, n); I = lambda *k: np.interp(X, [a for a, _ in k], [b for _, b in k])
    from scipy.ndimage import gaussian_filter1d as g
    top = g(I((-2.12, .80), (-1.6, .93), (-.9, .94), (.2, .90), (.9, .86), (1.6, .72), (2.18, .42)), 1.6); bot = g(I((-2.12, .42), (-1.7, .24), (1.7, .20), (2.18, .28)), 1.); wid = g(I((-2.12, .74), (-1.7, .92), (-.9, .95), (.3, .90), (1.3, .93), (1.9, .80), (2.18, .52)), 1.3)
    a = np.linspace(0, 2 * np.pi, 48, endpoint=False); ca, sa = np.cos(a), np.sin(a); e = lambda v, p: np.sign(v) * np.abs(v) ** p
    arch = lambda x0: np.exp(-((X - x0) / .36) ** 4)
    B = [np.stack([np.full(48, X[k]), wid[k] * e(ca, .55) * (1 - .10 * np.clip(sa, 0, 1) ** 2) * (1 + .05 * (arch(-1.30) + arch(1.32))[k]), (top[k] + bot[k]) / 2 + (top[k] - bot[k]) / 2 * e(sa, .62)], -1) for k in range(n)]
    m.grid(B, 1, True, True); m.poly(B[0], [tuple(range(47, -1, -1))], 2); m.poly(B[-1], [tuple(range(48))], 2)
    X2 = np.linspace(-1.75, .92, 30); J = lambda *k: g(np.interp(X2, [q for q, _ in k], [b for _, b in k]), 1.); h = J((-1.75, .90), (-1.1, 1.12), (-.45, 1.27), (-.05, 1.29), (.35, 1.18), (.92, .86)); w = J((-1.75, .50), (-.9, .70), (0, .72), (.92, .66)); z0 = np.interp(X2, X, top) - .06
    G = [np.stack([np.full(48, X2[k]), w[k] * e(ca, .7) * (1 - .26 * np.clip(sa, 0, 1)), z0[k] + np.clip(h[k] - z0[k], .01, 9) * np.clip(e(sa, .75), 0, 1)], -1) for k in range(30)]; m.grid(G, 5, True, True)
    m.box((-.12, 0, 1.285), (.55, .95, .03), 0, 1)                      # roof skin
    for s in (-1, 1):
        m.tube([(-.28, s * .70, .92), (-.30, s * .60, 1.27)], .035, 6, 1); m.tube([(.90, s * .66, .87), (.40, s * .60, 1.17), (-.2, s * .56, 1.29), (-1.0, s * .56, 1.15), (-1.75, s * .5, .92)], .032, 6, 1)
        for x in (-1.30, 1.32):
            m.rev([(.0, .0), (.10, .02), (.13, .00), (.22, .03), (.24, .0), (.33, .0), (.35, .03), (.35, .20), (.30, .23)], 28, (0, 0, 0), 7, False); T, N = m.T.pop(), m.N.pop(); R = np.array([[1, 0, 0], [0, 0, -s], [0, s, 0.]]); m.T.append(T @ R.T + [x, s * 1.0, .35]); m.N.append(N @ R.T)
            for k in range(5): t = k * 2 * np.pi / 5; m.tube([(x + .07 * math.cos(t), s * 1.0, .35 + .07 * math.sin(t)), (x + .24 * math.cos(t), s * .985, .35 + .24 * math.sin(t))], .024, 5, 8)
        m.box((1.86, s * .58, .56), (.22, .26, .09), -s * .5, 9); m.box((-2.10, s * .48, .72), (.06, .46, .08), 0, 9); m.tube([(.62, s * .86, .93), (.60, s * 1.03, .98)], .055, 8, 1)
        m.tube(np.c_[np.linspace(-1.75, 1.7, 20), s * np.interp(np.linspace(-1.75, 1.7, 20), X, wid) * 1.005, np.full(20, .56)], .014, 5, 3)
        m.tube([(-.62, s * .955, .30), (-.60, s * .95, .88)], .010, 4, 3); m.tube([(.52, s * .925, .30), (.55, s * .90, .86)], .010, 4, 3)
    m.box((-1.98, 0, 1.0), (.30, 1.5, .035), 0, 1); [m.box((-1.95, s * .6, .93), (.10, .04, .14), 0, 1) for s in (-1, 1)]
    return m

class Human:
    def __init__(s):
        V, F, g = [], [], ''; p = os.path.join(ROOT, 'assets/dl/human/'); body = []
        for l in open(p + 'base.obj'):
            if l[:2] == 'v ': V.append([float(x) for x in l.split()[1:4]])
            elif l[:2] == 'g ': g = l.split()[1]
            elif l[:2] == 'f ' and g == 'body': F.append([int(x.split('/')[0]) - 1 for x in l.split()[1:]])
        s.V = np.array(V); s.F = np.array([f if len(f) == 4 else f + [f[-1]] for f in F]); sk = json.load(open(p + 'default.mhskel')); w = json.load(open(p + 'default_weights.mhw'))['weights']
        s.J = {k: s.V[v].mean(0) for k, v in sk['joints'].items()}; s.B = sk['bones']; s.order = []
        def visit(b):
            if b in s.order: return
            if s.B[b]['parent']: visit(s.B[b]['parent'])
            s.order.append(b)
        for b in s.B: visit(b)
        s.W = {b: (np.array([a for a, _ in w[b]], int), np.array([c for _, c in w[b]], float)) for b in w}
    def pose(s, rot, keep=None, i=0):
        """rot: bone -> (axis xyz degrees applied X then Y then Z in body space, y up, z front). returns mesh with z up, front -y"""
        G = {}; out = np.zeros_like(s.V); tot = np.zeros(len(s.V))
        for b in s.order:
            h = s.J[s.B[b]['head']]; pa = s.B[b]['parent']; R, H = (np.eye(3), h) if not pa else (G[pa][0], G[pa][1] @ h + G[pa][2]) if False else (np.eye(3), h)
            if pa: Rp, tp = G[pa]; H = Rp @ h + tp; R = Rp
            if b in rot: r = TRS(r=np.radians(rot[b]))[:3, :3] if len(rot[b]) == 3 else __import__('scipy.spatial.transform', fromlist=['Rotation']).Rotation.from_rotvec(np.radians(rot[b][3]) * np.array(rot[b][:3]) / np.linalg.norm(rot[b][:3])).as_matrix(); R = R @ r
            G[b] = (R, H - R @ h)
            if b in s.W: ix, w = s.W[b]; out[ix] += w[:, None] * (s.V[ix] @ R.T + G[b][1]); tot[ix] += w
        P = np.where(tot[:, None] > 0, out / np.maximum(tot, 1e-9)[:, None], s.V); s.G = G; F = s.F
        if keep is not None: ok = keep(s.V); F = F[ok[F].all(1)]
        P = np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1); n = np.zeros_like(P); q = P[F]; fn = np.cross(q[:, 2] - q[:, 0], q[:, 3] - q[:, 1])
        for k in range(4): np.add.at(n, F[:, k], fn)
        n /= np.linalg.norm(n, axis=1)[:, None] + 1e-12; m = M(); t = np.r_[F[:, [0, 1, 2]], F[:, [0, 2, 3]]]; m.add(P[t], n[t], i); s.P = P; return m
    def at(s, joint, bone): R, t = s.G[bone]; p = R @ s.J[joint] + t; return np.array([p[0], -p[2], p[1]])

def gondola(H):
    m = M(); k = np.linspace(0, 1, 34); L = 5.0; x = (k - .5) * L; hw = .62 * np.sin(np.pi * np.clip(k * .98 + .01, 0, 1)) ** .62; sheer = .34 + 1.25 * np.abs(k - .5) ** 2.6 * 4.0 * np.where(k < .5, .85, 1.0); keel = -.02 + .55 * np.abs(2 * k - 1) ** 3.2
    a = np.linspace(-1, 1, 13); S = np.array([np.stack([np.full(13, x[i]), hw[i] * np.sign(a) * np.abs(a) ** .7, keel[i] + (sheer[i] - keel[i]) * np.abs(a) ** 2.2], -1) for i in range(34)]); m.grid(S, 1)
    for s in (0, -1): m.tube(S[:, s], .045, 7, 2); m.tube(S[:, s] * [1, .97, 1] - [0, 0, .13], .020, 5, 2)
    D = np.array([np.stack([np.full(5, x[i]), hw[i] * np.linspace(-.9, .9, 5), np.full(5, sheer[i] - .16)], -1) for i in range(34)]); m.grid(D[:11], 3); m.grid(D[25:], 3); m.grid(np.array([np.stack([np.full(5, x[i]), hw[i] * np.linspace(-.8, .8, 5), np.full(5, .05)], -1) for i in range(10, 26)]), 4)
    for i in range(10, 26, 3): m.box((x[i], 0, .10), (.05, hw[i] * 1.6, .05), 0, 5)
    for y in (-1, 1): m.tube(np.c_[x[25:], y * hw[25:] * .5, sheer[25:] - .10], .018, 5, 2)
    e = S[-1, 6]; z0 = sheer[-1]; m.tube([(x[-1] - .06, 0, z0 - .2), (x[-1] + .05, 0, z0 + .35), (x[-1] + .02, 0, z0 + .85), (x[-1] + .14, 0, z0 + 1.15)], [.07, .06, .05, .02], 8, 6)     # ferro
    for j in range(6): m.box((x[-1] + .12, 0, z0 + .05 + j * .13), (.20, .04, .055), 0, 6)
    zs = sheer[0]; m.tube([(x[0] + .05, 0, zs - .2), (x[0] - .02, 0, zs + .8), (x[0] + .02, 0, zs + 2.35)], [.075, .055, .035], 8, 6); m.ball((x[0] + .02, 0, zs + 2.45), .10, 14, 7)                       # lantern post
    m.tube([(x[0] + .02, 0, zs + 2.2), (x[0] + .18, 0, zs + 1.2), (x[0] + .62, 0, zs + .1)], .022, 6, 6)
    for X in (-.55, .35):                                                    # seats
        m.box((X, 0, .34), (.42, .86, .08), 0, 8); m.box((X - .24, 0, .62), (.07, .92, .60), 0, 8); [m.tube([(X - .24, q * .46, .62), (X + .22, q * .46, .55), (X + .22, q * .46, .3)], .03, 6, 8) for q in (-1, 1)]
    m.box((.95, 0, .3), (.3, .8, .1), 0, 8); m.box((1.25, 0, .55), (.06, .7, .4), 0, 8)
    G = H.pose({'shoulder01.L': (0, 0, -6), 'upperarm01.L': (-55, 0, -35), 'lowerarm01.L': (-45, 0, 0), 'upperarm01.R': (-30, 0, 45), 'lowerarm01.R': (-70, 0, 0), 'spine03': (10, 0, 0), 'upperleg01.L': (-12, 0, 2), 'upperleg01.R': (10, 0, -4)}, None, 9); s = 1.62 / 17.; m.merge(G, TRS((-1.75, .05, 1.08), (0, 0, math.pi * .35), s))
    b = np.array([-1.75, .05, .28 + .0]); m.tube(np.c_[np.linspace(-1.55, -3.1, 12), np.linspace(-.25, -1.7, 12), np.linspace(1.35, -.75, 12)], .028, 7, 10)                  # oar
    sit = dict([('upperleg01.L', (-82, 0, 0)), ('upperleg01.R', (-82, 0, 0)), ('lowerleg01.L', (80, 0, 0)), ('lowerleg01.R', (80, 0, 0)), ('upperarm01.L', (-25, 0, -38)), ('upperarm01.R', (-25, 0, 38)), ('lowerarm01.L', (-60, 0, 0)), ('lowerarm01.R', (-60, 0, 0))])
    P = H.pose(sit, None, 11); s = 1.5 / 17.
    m.merge(P, TRS((-.52, .22, .44), (0, 0, math.pi / 2), s)); m.merge(P, TRS((-.50, -.24, .44), (0, 0, math.pi / 2 + .2), s), 1)
    return m

def rider(H):
    """caped figure standing on one leg, other knee drawn up, one arm raised with a staff"""
    m = M(); P = H.pose({'upperleg01.L': (-68, 0, 12), 'lowerleg01.L': (105, 0, 0), 'foot.L': (35, 0, 0), 'foot.R': (52, 0, 0), 'upperleg01.R': (6, 0, 0), 'upperarm01.L': (-30, 0, 62), 'lowerarm01.L': (-35, 0, 15), 'upperarm01.R': (18, 0, 20), 'lowerarm01.R': (-95, 0, 0), 'spine02': (6, 0, -5), 'neck01': (22, 0, 0)}, None, 1); s = .105
    m.merge(P, TRS((0, 0, .88), (0, 0, 0), s)); m.tube([(.45, -.35, 1.05), (1.15, .1, 1.75), (1.75, .5, 2.3)], [.02, .035, .03], 7, 3)
    for j in range(6):      # long feathers / streamers sweeping behind
        k = np.linspace(0, 1, 16); z = 1.45 - j * .15; Q = np.c_[-.12 - (.62 - .05 * j) * np.sin(k * 1.9), .25 + .5 * k, z - .10 * k + .55 * k ** 3 * (1 - j * .12) - .18 * np.sin(k * 3.1)]; w = .040 * np.sin(np.pi * np.clip(k * .93 + .05, 0, 1)); m.grid(np.stack([Q + np.c_[0 * k, 0 * k, w], Q, Q - np.c_[0 * k, 0 * k, w]], 1), 4 + j % 2); m.tube(Q, .012, 5, 4)
    a = np.linspace(-.5, .5, 9); k = np.linspace(0, 1, 14)[:, None]; m.grid(np.stack([a[None] * (.3 + .75 * k) - .10 * k, .22 + .55 * k + .06 * np.sin(a[None] * 16) * k, 1.50 - 1.25 * k + .05 * np.cos(a[None] * 9) * k], -1), 7)     # coat tails
    m.box((0, 0, 1.62), (.02, .02, .02), 0, 1); return m

def dragon(flap):
    m = M(); k = np.linspace(0, 1, 26); P = np.c_[1.15 - 2.7 * k, 0 * k, .12 * np.sin(k * 5.5) + .22 * (1 - k) ** 2]; r = .02 + .15 * np.exp(-((k - .33) / .16) ** 2) + .045 * np.exp(-((k - .04) / .05) ** 2) + .05 * (1 - k) * (k > .02); m.tube(P, r, 10, 1); m.poly([(1.42, 0, .30), (1.12, .10, .34), (1.12, -.10, .34), (1.12, 0, .18)], [(0, 1, 2), (0, 3, 1), (0, 2, 3)], 1)
    for s in (-1, 1): m.tube([(1.12, s * .05, .38), (.90, s * .10, .52)], [.03, .006], 5, 1); m.tube([(.1, s * .1, 0), (-.15, s * .2, -.25), (-.35, s * .18, -.30)], [.05, .03, .015], 6, 1)
    m.poly([P[-1] + [0, 0, 0], P[-1] + [-.28, .0, .12], P[-1] + [-.18, 0, -.08]], [(0, 1, 2)], 2)
    for s in (-1, 1):
        A = np.array([.35, s * .10, .12]); c, d = math.cos(flap), math.sin(flap); E = A + np.array([.35, s * .75 * c, .75 * d]); f2 = flap * .55 - .25; W = E + np.array([-.10, s * .55 * math.cos(f2), .55 * math.sin(f2)])
        m.tube([A, E, W], [.05, .035, .025], 6, 3); tips = [W + np.array([.25 - .42 * j, s * (1.25 - .26 * j) * math.cos(f2 - .1), (1.25 - .26 * j) * math.sin(f2 - .1)]) for j in range(4)] + [A + np.array([-1.0, s * .15, -.05])]
        for j in range(4): m.tube([W, (W + tips[j]) / 2 + [.05, 0, .06], tips[j]], [.022, .016, .006], 5, 3)
        for j in range(4):
            q = np.linspace(0, 1, 7)[:, None]; e1 = W + (tips[j] - W) * q; e2 = (W if j < 3 else E) + (tips[j + 1] - (W if j < 3 else E)) * q; t = np.linspace(0, 1, 6)[None, :, None]; G = e1[:, None] * (1 - t) + e2[:, None] * t; G = G - (G - W) * (.16 * np.sin(np.pi * t) * q[:, None]); m.grid(G, 5 + j)
    return m

def grave():
    m = M(); a = np.linspace(0, np.pi, 14); o = np.r_[[(.30, 0)], np.c_[.30 * np.cos(a), .62 + .30 * np.sin(a)], [(-.30, 0)]]; n = len(o)
    for sc, y, i in ((1., -.07, 1), (.80, -.075, 2)):
        p = o * [sc, 1] if sc == 1 else (o - [0, .45]) * sc + [0, .47]; V = np.r_[np.c_[p[:, 0], np.full(n, y), p[:, 1]], np.c_[p[:, 0], np.full(n, .07), p[:, 1]]]; m.poly(V, [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(k, k + n, k + n + 1, k + 1) for k in range(n - 1)], i)
    for z, w in ((.70, .28), (.55, .36), (.45, .36), (.35, .30), (.22, .36), (.14, .26)): m.box((0, -.085, z), (w, .03, .045), 0, 3)
    m.box((0, 0, .02), (.80, .34, .10), 0, 1); return m

def hand(H):
    """forearm and spread, clawed hand; wrist end at the origin, fingers up +z"""
    n = np.array([-.7, -.7, 0.]); rot = {}
    for k, sp in ((1, 26), (2, 17), (3, 3), (4, -11), (5, -25)): rot[f'finger{k}-1.L'] = (*n, sp)
    for k, c in ((2, 16), (3, 26), (4, 30), (5, 34)): rot[f'finger{k}-2.L'] = (0, 0, -c); rot[f'finger{k}-3.L'] = (0, 0, -c * .7)
    m = H.pose(rot, lambda V: V[:, 0] > 2.9, 1); T, N, I = m.arr(); P = T.reshape(-1, 3); q = np.argsort(P[:, 0]); P0 = P[q[:len(q) // 14]].mean(0); ax = P[q[-len(q) // 3:]].mean(0) - P0; ax /= np.linalg.norm(ax); sd = np.cross([0., 1., 0.], ax); sd /= np.linalg.norm(sd); R = np.stack([np.array([0., 1., 0.]) - ax * ax[1], -sd, ax]); R[0] /= np.linalg.norm(R[0]); m.T, m.N = [(T - P0) @ R.T], [N @ R.T]; return m

def mound(seed=3):
    r = np.random.RandomState(seed); u, v = np.meshgrid(np.linspace(-1, 1, 90), np.linspace(-1, 1, 60), indexing='ij'); R = np.sqrt(u ** 2 + v ** 2); h = np.clip(1 - R ** 2, 0, 1) ** .8 * .55
    for k in range(26): a = r.uniform(0, 6.28); f = r.uniform(3, 15); h = h + .16 / f * np.sin(f * (u * math.cos(a) + v * math.sin(a) * 1.6) + r.uniform(0, 6.28)) * np.clip(1.15 - R, 0, 1)
    h = h + .05 * np.abs(np.sin(9 * u + 5 * v + 2.2 * np.sin(4 * v))) * np.clip(1 - R, 0, 1); m = M(); m.grid(np.stack([u * 2.6, v * 1.3 * np.sqrt(np.clip(1.0001 - u ** 2, 0, 1)), h * np.clip(1.0001 - u ** 4, 0, 1)], -1)[:, ::-1], 1); return m      # elliptical, so it thins out at both ends

def robe(seed=1):
    """clothing for the rider: fitted coat body, skirt panels, boots, helmet and collar (keeps the figure a costumed hero, not a bare mannequin)"""
    m = M(); a = np.linspace(0, 2 * np.pi, 40, endpoint=False)
    def ring(z, rx, ry, cx=0., cy=0., fold=0.): return np.stack([cx + (rx + fold * np.cos(a * 9)) * np.cos(a), cy + (ry + fold * np.cos(a * 9)) * np.sin(a), np.full(40, z)], -1)
    m.grid([ring(1.36, .10, .09, 0, .02), ring(1.32, .19, .12, 0, .02), ring(1.22, .20, .135, 0, .01), ring(1.10, .165, .125), ring(1.00, .145, .115), ring(.94, .165, .13), ring(.80, .20, .17, 0, 0, .008), ring(.62, .225, .20, 0, .03, .018), ring(.45, .25, .24, 0, .06, .03)], 11, True, True)
    for z in (1.0, .955): m.tube(np.r_[ring(z, .155, .125), ring(z, .155, .125)[:1]], .012, 6, 12)
    m.tube([(-.10, -.10, 1.33), (.0, -.14, 1.15), (.06, -.13, 1.0)], .012, 5, 12); m.tube([(.10, -.10, 1.33), (.0, -.14, 1.15)], .012, 5, 12)
    m.ball((0, -.01, 1.60), .118, 18, 13, (.92, 1.05, 1.12)); m.tube([(0, .08, 1.70), (0, .20, 1.74), (.02, .32, 1.62)], [.05, .04, .01], 8, 13)
    for s in (-1, 1): m.ball((s * .20, .02, 1.33), .075, 12, 14, (1.1, 1, .7))
    return m
