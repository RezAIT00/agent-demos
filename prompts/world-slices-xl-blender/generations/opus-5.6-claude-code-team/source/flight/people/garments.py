"""Modelled accessories, built on the rest pose (facing +Y, feet at z=0). Each returns dict(co, tri, uv, w, col, part).
w = weights over the avatar's bones. col = per-vertex linear colour; alpha 1 means "multiply by the outfit's acc colour"."""
import numpy as np

def _grid(nu, nv, closed=False):
    t = []
    for i in range(nu - 1):
        for j in range(nv if closed else nv - 1):
            a, b = i * nv + j, i * nv + (j + 1) % nv
            c, d = a + nv, b + nv
            t += [(a, b, d), (a, d, c)]
    return np.array(t)

def _uv(tri, uv):
    return uv[tri]

def _rigid(n, nb, b):
    w = np.zeros((n, nb), np.float32); w[:, b] = 1; return w

def _lathe(prof, n=28):
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    p = np.array(prof, float)
    co = np.stack([p[:, None, 0] * np.cos(a), p[:, None, 0] * np.sin(a), np.repeat(p[:, 1:2], n, 1)], -1).reshape(-1, 3)
    uv = np.stack([np.repeat(a[None] / 2 / np.pi * 6, len(p), 0), np.repeat(np.linspace(0, 1, len(p))[:, None], n, 1)], -1).reshape(-1, 2)
    return co, _grid(len(p), n, True), uv

def head_frame(A, B):
    """Skull centre, crown height and radii from the head material's vertices above the eyes."""
    hb = B["Head"]; m = A["w"][:, hb] > .6
    P = A["co"][m]; top = P[:, 2].max(); band = P[(P[:, 2] > top - .13) & (P[:, 2] < top - .05)]
    c = (band[:, :2].min(0) + band[:, :2].max(0)) / 2
    return c, top, (np.ptp(band[:, 0]) / 2, np.ptp(band[:, 1]) / 2)

def cone(A, B, rng):
    c, top, _ = head_frame(A, B)
    pr = [(.004, .165), (.05, .135), (.12, .085), (.19, .035), (.235, .0), (.238, -.006), (.232, -.006), (.12, .073), (.02, .14)]
    co, tri, uv = _lathe(pr, 32)
    co[:, 2] += top - .085; co[:, :2] += c
    co[:, 2] += -(co[:, 1] - c[1]) * .12
    k = 1 - .18 * (np.sin(uv[:, 1] * 60) > 0)
    return dict(co=co, tri=tri, uv=uv[tri], w=_rigid(len(co), len(B), B["Head"]), col=np.c_[np.array([.56, .43, .24]) * k[:, None], np.zeros(len(co))])

def sunhat(A, B, rng):
    c, top, (rx, ry) = head_frame(A, B)
    pr = [(.004, .03), (.05, .028), (.078, .012), (.088, -.03), (.093, -.075), (.115, -.082), (.15, -.088), (.172, -.084), (.17, -.09), (.115, -.09), (.09, -.085)]
    co, tri, uv = _lathe(pr, 28)
    co[:, 0] *= max(1, rx / .083); co[:, 1] *= max(1.12, ry / .083)
    a = np.arctan2(co[:, 1], co[:, 0]); r = np.hypot(co[:, 0], co[:, 1])
    co[:, 2] += np.clip(r - .11, 0, 1) * .45 * np.abs(np.cos(a)) ** 3
    co[:, 2] += top; co[:, :2] += c
    col = np.tile([.42, .36, .25, 0.], (len(co), 1)); col[(uv[:, 1] > .32) & (uv[:, 1] < .42), :3] = (.09, .07, .05)
    return dict(co=co, tri=tri, uv=uv[tri], w=_rigid(len(co), len(B), B["Head"]), col=col)

def _rbox(cx, sx, sy, sz, taper=.82, n=5, pw=4.5, lump=0., rng=None):
    """Rounded, slightly lumpy soft box."""
    u = np.linspace(-1, 1, n * 2 + 1); co = []; tri = []
    for ax in range(3):
        for sg in (-1, 1):
            a, b = np.meshgrid(u, u, indexing="ij"); p = np.zeros(a.shape + (3,)); p[..., ax] = sg; p[..., (ax + 1) % 3] = a; p[..., (ax + 2) % 3] = b
            t = _grid(len(u), len(u)); t = t if sg > 0 else t[:, ::-1]
            tri.append(t + sum(len(c) for c in co)); co.append(p.reshape(-1, 3))
    co, tri = np.concatenate(co), np.concatenate(tri)
    q, inv = np.unique(np.round(co, 5), axis=0, return_inverse=True); tri = inv.ravel()[tri]; co = q
    nrm = (np.abs(co) ** pw).sum(1) ** (1 / pw); co = co / nrm[:, None]
    k = 1 - (1 - taper) * np.clip(co[:, 2], 0, 1)
    co = co * [sx, sy, sz]; co[:, 0] *= k; co[:, 1] *= k
    if lump: co *= 1 + lump * np.sin(co[:, 2:3] * 31 + co[:, :1] * 17) * np.cos(co[:, :1] * 23)
    return co + cx, tri

def pack(A, B, rng):
    sp = A["w"][:, B["Spine1"]] + A["w"][:, B["Spine2"]] + A["w"][:, B["Spine"]]
    T = A["co"][sp > .6]; zt = A["rest"][B["Neck"], 2, 3]; back = np.percentile(T[(T[:, 2] < zt - .1) & (T[:, 2] > zt - .4)][:, 1], 2)
    parts, cols = [], []
    def add(p, c): parts.append(p); cols.append(np.tile([*c, 1.], (len(p[0]), 1)))
    add(_rbox((0, back - .125, zt - .23), .155, .125, .27, .8, 5, 4, .02), (.9, .9, .9))
    add(_rbox((0, back - .12, zt + .05), .15, .115, .06, .9, 3, 3, .02), (.45, .45, .45))
    add(_rbox((0, back - .255, zt - .30), .11, .04, .14, .9, 3, 4, .02), (.7, .7, .7))
    add(_rbox((.165, back - .12, zt - .36), .035, .06, .11, .9, 3, 3), (.35, .35, .35))
    add(_rbox((-.165, back - .12, zt - .36), .035, .06, .11, .9, 3, 3), (.35, .35, .35))
    front = lambda x, z: np.max(T[(np.abs(T[:, 0] - x) < .04) & (np.abs(T[:, 2] - z) < .05)][:, 1], initial=.05)
    bk = lambda x, z: np.min(T[(np.abs(T[:, 0] - x) < .04) & (np.abs(T[:, 2] - z) < .05)][:, 1], initial=back)
    for s in (-1, 1):                                            # shoulder straps
        P = []
        for k in np.linspace(0, 1, 15):
            x = s * (.095 + .03 * np.sin(k * np.pi)); a = k * np.pi
            z = zt - .06 - .36 * max(0, k - .5) * 2 + .0
            top = np.max(T[(np.abs(T[:, 0] - x) < .03)][:, 2], initial=zt - .02)
            if k < .25: P.append((x, bk(x, zt - .1) - .02, top - .10 + .32 * k))
            elif k < .45: P.append((x, bk(x, zt - .1) * (1 - (k - .25) / .2) + front(x, zt - .12) * (k - .25) / .2, top + .022))
            else: P.append((x + s * .03 * (k - .45), front(x, zt - .1 - .42 * (k - .45)) + .018, top - .01 - .60 * (k - .45)))
        P = np.array(P); P[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4
        w = np.array([.028, 0, 0]); co = np.concatenate([P - w, P + w, P + w + [0, .008, .008], P - w + [0, .008, .008]]).reshape(4, -1, 3).transpose(1, 0, 2).reshape(-1, 3)
        add((co, _grid(len(P), 4, True)), (.25, .25, .25))
    off = np.cumsum([0] + [len(p[0]) for p in parts]); co = np.concatenate([p[0] for p in parts]); tri = np.concatenate([p[1] + o for p, o in zip(parts, off)])
    return dict(co=co, tri=tri, uv=(co[:, [0, 2]] * 3)[tri], w=_rigid(len(co), len(B), B["Spine2"]), col=np.concatenate(cols))

def staff(A, B, rng):
    hnd = A["rest"][B["R Hand"]][:3, 3]; f = A["rest"][B["R Finger2"]][:3, 3]; c = (hnd + 2 * f) / 3
    d = np.cross(f - hnd, [0, 1, 0]); d /= np.linalg.norm(d); d = d if d[2] > 0 else -d
    d = np.array([0, 0, 1.]) * .0 + d; e = np.cross(d, [0, 1, 0]); e /= np.linalg.norm(e); g = np.cross(d, e)
    a = np.linspace(0, 2 * np.pi, 7)[:-1]; t = np.linspace(-.75, .95, 9)
    r = .013 + .002 * np.sin(t * 9)
    co = (c + t[:, None, None] * d + r[:, None, None] * (np.cos(a)[None, :, None] * e + np.sin(a)[None, :, None] * g)).reshape(-1, 3)
    tri = _grid(9, 6, True)
    return dict(co=co, tri=tri, uv=np.zeros((len(tri), 3, 2)), w=_rigid(len(co), len(B), B["R Hand"]), col=np.tile([.16, .09, .05, 0], (len(co), 1)))

# ---------- cloth built on the body ----------
def _torso(A, B, legs=True):
    arm = [i for n, i in B.items() if any(k in n for k in ("UpperArm", "Forearm", "Hand", "Finger"))]
    hd = [i for n, i in B.items() if n == "Head" or any(k in n for k in ("Eye", "Mouth", "Lip", "Cheek", "Jaw", "brow", "Nose", "Tongue", "Masseter", "Caninus"))]
    return A["w"][:, arm].sum(1) < .35, A["w"][:, hd].sum(1) < .5

def _clean(w, B):
    """Cloth must not follow the arms or the face: hand those weights to the clavicle, the chest and the neck."""
    w = w.copy()
    for s in "LR":
        for n, i in list(B.items()):
            if n.startswith(s + " ") and any(k in n for k in ("UpperArm", "Forearm", "Hand", "Finger")):
                w[:, B[s + " Clavicle"]] += w[:, i] * .5; w[:, B["Spine2"]] += w[:, i] * .5; w[:, i] = 0
    keep = {B[k] for k in ("Pelvis", "Spine", "Spine1", "Spine2", "Neck", "L Clavicle", "R Clavicle", "L Thigh", "R Thigh", "L Calf", "R Calf")}
    for n, i in B.items():
        if i not in keep: w[:, B["Spine2"]] += w[:, i]; w[:, i] = 0
    return w / w.sum(1, keepdims=True)

def _near(A, B, co, mask, k=10):
    from mathutils.kdtree import KDTree
    ix = np.where(mask)[0]; t = KDTree(len(ix))
    for j, i in enumerate(ix): t.insert(A["co"][i], j)
    t.balance(); out = np.zeros((len(co), A["w"].shape[1]))
    for r, p in enumerate(co):
        for _, j, d in t.find_n(p, k): out[r] += A["w"][ix[j]] / (d + .02) ** 2
    return _clean(out / out.sum(1, keepdims=True), B)

def tube(A, B, z0, z1, off=.02, flare=.05, pleat=.012, npl=14, n=56, rows=26, loose=.0):
    """Wrapped skirt from z1 (top) down to z0. Hangs from the widest point above, so it never clings under the hips."""
    okm, _ = _torso(A, B); P = A["co"][okm]
    a = np.linspace(0, 2 * np.pi, n, endpoint=False); D = np.stack([np.cos(a), np.sin(a)], 1)
    z = np.linspace(z1, z0, rows); R = []
    for v in z:
        S = P[np.abs(P[:, 2] - v) < .035][:, :2]
        R.append((S @ D.T).max(0) if len(S) > 5 else R[-1])
    R = np.array(R); hip = A["rest"][B["Pelvis"], 2, 3]
    for i in range(1, rows):
        if z[i] < hip + .02: R[i] = np.maximum(R[i], R[i - 1] * (1 - .004))
    from scipy_free import smooth2
    R = smooth2(R, 1.2, 1.5, True); t = np.clip((z1 - z) / (z1 - z0), 0, 1)[:, None]
    R = R + off + loose * t + flare * t ** 1.5 + pleat * t * (np.sin(a * npl + 2 * np.sin(a * 3))[None] + .5 * np.sin(a * npl * 2.3)[None])
    co = np.stack([R * D[None, :, 0], R * D[None, :, 1], np.repeat(z[:, None], n, 1) + .012 * t * np.sin(a * 2 + 1)[None]], -1)
    # closed seam needs its own column for the UVs, so repeat the first one
    co = np.concatenate([co, co[:, :1]], 1).reshape(-1, 3); nn = n + 1
    tri = _grid(rows, nn)
    arc = np.linspace(0, 1, nn) * 1.5
    uv = np.stack([np.repeat(arc[None], rows, 0), np.repeat(z[:, None], nn, 1)], -1).reshape(-1, 2)
    okk, okh = _torso(A, B); w = _near(A, B, co, okk & okh)
    knee = A["rest"][B["L Calf"], 2, 3]; sx = np.sign(A["rest"][B["L Thigh"], 0, 3])
    for i, p in enumerate(co):
        if p[2] < hip:
            k = np.clip((hip - p[2]) / .22, 0, 1); k = k * k * (3 - 2 * k)
            l = np.clip(sx * p[0] / .22 + .5, 0, 1); l = l * l * (3 - 2 * l); c = np.clip((knee + .1 - p[2]) / .25, 0, 1) * .8
            v = np.zeros(w.shape[1]); v[B["Pelvis"]] = .22
            v[B["L Thigh"]], v[B["R Thigh"]] = .78 * l * (1 - c), .78 * (1 - l) * (1 - c); v[B["L Calf"]], v[B["R Calf"]] = .78 * l * c, .78 * (1 - l) * c
            w[i] = w[i] * (1 - k) + v * k
    return co, tri, uv, w

def sash(A, B, a0, a1, width, tail=0., n=46, m=13, off=.022, wob=.008):
    """Cloth over the left shoulder: rays from outside towards a tilted loop round the chest. tail hangs it down the back."""
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    from scipy_free import smooth2
    okm, okh = _torso(A, B); bv = BVHTree.FromPolygons([tuple(p) for p in A["co"]], [tuple(int(v) for v in t) for t in A["tri"]])
    sh = A["rest"][B["L UpperArm"]][:3, 3]; zc = sh[2] - .27; C = np.array([0, A["rest"][B["Spine2"], 1, 3], zc])
    e1 = np.array([0, 1., 0]); tgt = np.array([sh[0] * .72, C[1], sh[2] + .05]) - C; e2 = tgt / np.linalg.norm(tgt); N = np.cross(e1, e2)
    U = np.linspace(0, 1, n); al = np.radians(a0 + (a1 - a0) * U); co = np.zeros((n, m, 3)); rr = np.zeros((n, m)); dirs = np.zeros((n, m, 3)); cen = np.zeros((n, m, 3))
    for i in range(n):
        d = np.cos(al[i]) * e1 + np.sin(al[i]) * e2; W = width * (1 - .55 * max(0, np.sin(al[i])) ** 2)
        for j in range(m):
            v = j / (m - 1) - .5; c = C + N * v * W; o = c + d * 1.0
            h = bv.ray_cast(Vector(o), Vector(-d), 1.0)
            rr[i, j] = 1 - h[3] if h[0] is not None else np.nan; dirs[i, j] = d; cen[i, j] = c
    if np.isnan(rr).any(): rr[np.isnan(rr)] = np.nanmedian(rr)
    rs = smooth2(rr, 1.6, 1.6); rr = np.maximum(rs, rr) ; rr = smooth2(rr, .8, .8) + off + wob * np.sin(np.arange(m)[None] * 2.1 + U[:, None] * 5)
    co = cen + dirs * rr[..., None]
    if tail:
        last, vec = co[-1], np.array([0, 0, -1.]); k = 14
        ext = np.stack([last + vec * tail * q + np.array([0, -.03 * np.sin(q * 3), 0]) for q in np.linspace(0, 1, k + 1)[1:]]); co = np.concatenate([co, ext]); n = n + k
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(co[:, m // 2], axis=0), axis=1))]
    uv = np.stack([np.repeat((np.linspace(0, 1, m) * width)[None], n, 0), np.repeat(L[:, None], m, 1)], -1).reshape(-1, 2)
    co = co.reshape(-1, 3)
    return co, _grid(n, m), uv, _near(A, B, co, okh, 8), m

def _join(L):
    off = np.cumsum([0] + [len(x["co"]) for x in L])
    return dict(co=np.concatenate([x["co"] for x in L]), tri=np.concatenate([x["tri"] + o for x, o in zip(L, off)]), uv=np.concatenate([x["uv"] for x in L]),
                w=np.concatenate([x["w"] for x in L]), col=np.concatenate([x["col"] for x in L]), mat=L[0].get("mat", "acc"))

def shuka(A, B, rng):
    fem = A["co"][:, 2].max() < 1.75 and A["co"][:, 2].max() > 1.6; H = A["co"][:, 2].max(); L = []
    co, tri, uv, w = tube(A, B, H * .33, H * (.735 if A["rest"][B["Pelvis"], 2, 3] > 0 and not fem else .765), .022, .05, .014, 11, loose=.02)
    L.append(dict(co=co, tri=tri, uv=uv[tri], w=w, col=np.tile([1, 1, 1, 1.], (len(co), 1)), mat="plaid"))
    co, tri, uv, w, m = sash(A, B, -75, 250, .40, 0., off=.034, wob=.012)
    L.append(dict(co=co, tri=tri, uv=uv[tri] + [.3, 0], w=w, col=np.tile([.85, .85, .9, 1.], (len(co), 1)), mat="plaid"))
    return _join(L)

def sari(A, B, rng):
    H = A["co"][:, 2].max(); L = []
    n, rows = 56, 30
    co, tri, uv, w = tube(A, B, .035, H * .615, .012, .07, .012, 17, n=n, rows=rows)
    col = np.tile([.92, .92, .92, 1.], (len(co), 1)); r = np.repeat(np.arange(rows), n + 1); col[r >= rows - 3] = (.55, .36, .08, 0)
    L.append(dict(co=co, tri=tri, uv=uv[tri], w=w, col=col, mat="silk"))
    co, tri, uv, w, m = sash(A, B, -85, 168, .34, .55, off=.018, wob=.010)
    col = np.tile([1, 1, 1, 1.], (len(co), 1)); j = np.tile(np.arange(m), len(co) // m); i = np.repeat(np.arange(len(co) // m), m)
    col[(j == 0) | (j == m - 1) | (i > i.max() - 3)] = (.55, .36, .08, 0)
    L.append(dict(co=co, tri=tri, uv=uv[tri], w=w, col=col, mat="silk"))
    return _join(L)

def beads(A, B, rng):
    nk = A["rest"][B["Neck"]][:3, 3]; P = A["co"]
    cols = [(.75, .72, .66), (.5, .03, .02), (.02, .06, .3), (.75, .72, .66), (.7, .22, .02), (.02, .02, .02)]
    r = np.linspace(.062, .15, 13); pr = [(q, .035 - .55 * max(0, q - .075) - .9 * max(0, q - .12)) for q in r]
    co, tri, uv = _lathe(pr, 30); co[:, 1] *= .82; co += [0, nk[1] + .012, nk[2] + .015]
    co[:, 2] -= np.clip(co[:, 1] - nk[1], 0, 1) * .25
    ring = np.repeat(np.arange(13), 30); col = np.array([(*cols[(k // 2) % 6], 0.) for k in ring])
    return dict(co=co, tri=tri[:, ::-1], uv=uv[tri], w=_rigid(len(co), len(B), B["Spine2"]) * .6 + _rigid(len(co), len(B), B["Neck"]) * .4, col=col)

def vest(A, B, rng):
    """Foam life jacket: two chunky front panels, a back panel, shoulder pads, belt."""
    sp = A["w"][:, B["Spine1"]] + A["w"][:, B["Spine2"]] + A["w"][:, B["Spine"]]; T = A["co"][sp > .6]; zt = A["rest"][B["Neck"], 2, 3]
    at = lambda z, q: np.percentile(T[(np.abs(T[:, 2] - z) < .07) & (np.abs(T[:, 0]) < .12)][:, 1], q); f, b = at(zt - .22, 97), at(zt - .22, 3); hw = np.percentile(np.abs(T[np.abs(T[:, 2] - zt + .25) < .08][:, 0]), 96); parts, cols = [], []
    def add(p, c, a=1.): parts.append(p); cols.append(np.tile([*c, a], (len(p[0]), 1)))
    for q in (-1, 1): add(_rbox((q * hw * .5, f + .028, zt - .27), hw * .47, .05, .21, .85, 5, 4, .01), (.95, .95, .95)); add(_rbox((q * hw * .62, (f + b) / 2, zt - .035), .05, (f - b) / 2 + .045, .035, .9, 3, 4), (.8, .8, .8)); add(_rbox((q * (hw + .012), (f + b) / 2, zt - .33), .022, (f - b) / 2 + .02, .11, .9, 3, 4), (.5, .5, .5))
    add(_rbox((0, b - .03, zt - .25), hw * .95, .05, .22, .85, 5, 4, .01), (.95, .95, .95)); add(_rbox((0, (f + b) / 2, zt - .40), hw + .05, (f - b) / 2 + .085, .018, 1., 3, 5), (.03, .03, .03), 0.)
    off = np.cumsum([0] + [len(p[0]) for p in parts]); co = np.concatenate([p[0] for p in parts]); tri = np.concatenate([p[1] + o for p, o in zip(parts, off)]); return dict(co=co, tri=tri, uv=(co[:, [0, 2]] * 3)[tri], w=_rigid(len(co), len(B), B["Spine2"]) * .5 + _rigid(len(co), len(B), B["Spine1"]) * .5, col=np.concatenate(cols))

def helmet(A, B, rng):
    c, top, (rx, ry) = head_frame(A, B); k = np.linspace(0, 1, 9); r = max(rx, ry) + .022
    co, tri, uv = _lathe([(max(.003, r * np.sin(q * np.pi * .56)), .13 * np.cos(q * np.pi * .56)) for q in k] + [(r * .96, -.03)], 24); co[:, 1] *= 1.08; co[:, 2] += top - .108 + .02; co[:, :2] += c; vent = (np.abs(np.sin(uv[:, 0] * 2.1)) < .28) & (uv[:, 1] > .25) & (uv[:, 1] < .7)
    return dict(co=co, tri=tri[:, ::-1], uv=uv[tri], w=_rigid(len(co), len(B), B["Head"]), col=np.array([(.05, .05, .05, 0.) if v else (1, 1, 1, 1.) for v in vent]))

FN = dict(vest=vest, helmet=helmet, cone=cone, sunhat=sunhat, pack=pack, staff=staff, shuka=shuka, sari=sari, beads=beads)
