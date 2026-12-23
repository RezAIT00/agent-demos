"""Where the things around the disc go: islets, balloons, bird flocks. Placed for the current flight, so a new flight.json needs no rebuild. No Blender needed.
python world/around.py      prints the list and how many empty frames get something to look at
Every place is chosen where the camera sees mostly sky and cloud, clear of the camera path and of the wedges in every stage of the fold."""
import os, sys, json, numpy as np
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H); import detail as D
RT = os.path.dirname(H)
#        name, radius, distance band to the camera, radius band from the axis, height band
ISLETS = [("br0", 72.), ("is0", 66.), ("jp0", 54.), ("us0", 58.), ("ke0", 50.), ("au0", 46.), ("in0", 40.), ("eg0", 38.), ("sea0", 34.), ("is1", 24.), ("jp1", 22.), ("br1", 28.), ("ke1", 21.), ("us1", 25.), ("au1", 19.), ("in1", 17.), ("br2", 32.), ("is2", 27.)]
DRIFT = 420.                                                          # metres the islets and balloons move outwards while the world folds
BIRDS = [("GULLS", 85.), ("GULLS", 85.), ("EGRETS", 70.), ("CROWS", 80.), ("VULTURES", 90.), ("MACAWS", 60.), ("GULLS", 85.), ("COCKATOOS", 70.), ("EGRETS", 70.), ("CONDORS", 90.)]


def _cams(F):
    C = np.array([e["cam"] for e in F], float); q = C[:, 3:7] / np.linalg.norm(C[:, 3:7], axis=1)[:, None]; w, x, y, z = q.T
    R = np.stack([np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)], -1), np.stack([2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)], -1), np.stack([2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)], -1)], 1)
    return C[:, :3], R, 18. / C[:, 7]


def push(fold):
    """0 flat .. 1 folded: how far things have drifted out."""
    x = np.clip(np.asarray(fold, float) / 60., 0, 1); return x * x * (3 - 2 * x)


def _hull(F, q):
    """Per stage of the fold: (drift, set of q-metre cells the wedges touch, undersides with hanging rock included)."""
    P, _, _, T = D._pts(); top = P[:T]; r = np.hypot(top[:, 0], top[:, 1]); low = top.copy(); low[:, 2] = -np.interp(r, [60, 300, 600, 900, 1100, 1200], [440, 425, 350, 240, 165, 120]) - 110; P = np.vstack([P, low]); X_, Y_ = [q_.ravel() for q_ in np.meshgrid(np.arange(-480, 481, 24.), np.arange(36, 1249, 24.), indexing="ij")]; HI = []
    for cc in D.CODES: z_ = D.top(cc, X_, Y_); m_ = z_ > 25; HI.append(np.vstack([np.column_stack([X_[m_], Y_[m_], z_[m_] * f_]) for f_ in (.5, 1.)]))
    out = []; last = None
    for e in F[::4]:
        MO = [D.wedge(e, k) for k in range(8)]; sig = np.concatenate([(np.array([[0, 100, 0], [0, 1200, 0.], [400, 1100, -100]]) @ M.T + o).ravel() for M, o in MO])        # three points of every land: a new stage once one has moved 25 m
        if last is not None and np.abs(sig - last).max() < 25: continue
        last = sig; W = [np.vstack([P, HI[k]]) @ M.T + o for k, (M, o) in enumerate(MO)]
        out.append((float(push(e["fold"])) * DRIFT, {tuple(c) for c in np.unique(np.floor(np.vstack(W) / q).astype(int), axis=0)}))
    return out


def place(F, verbose=False):
    """{"islets": [(name, (x, y, z), radius, spin)], "balloons": [...], "birds": [(flock, (x, y, z), spin)]}"""
    n = len(F); C, R, tx = _cams(F); share = np.minimum(1, D._views(F)[2].sum(1)); wh = np.array([min(1., e.get("white", 0.)) for e in F]); empty = np.clip(1.15 - share * 1.9, 0, 1) * (1 - wh); st = slice(0, n, 4); C4, R4, t4, e4 = C[st], R[st], tx[st], empty[st]; dr = push([e["fold"] for e in F])[st] * DRIFT
    q = 60.; hull = _hull(F, q); g = np.random.default_rng(12); cov = np.zeros(len(C4)); out = dict(islets=[], balloons=[], birds=[]); used = []
    def clear(p, rad):                                                                # no wedge cell within reach, in any stage
        h = p[:2] / np.hypot(*p[:2]); m = int(np.ceil((rad + 20) / q)); rg = range(-m, m + 1)
        for d, occ in hull:
            c = np.floor(np.array([*(p[:2] + h * d), p[2]]) / q).astype(int)
            if any((c[0] + i, c[1] + j, c[2] + k) in occ for i in rg for j in rg for k in rg): return False
        return True
    def best(rad, rb, zb, dmin, amin, amax, sep, N=1500, gap=False):
        a = g.uniform(0, 2 * np.pi, N); r = np.sqrt(g.uniform(rb[0] ** 2, rb[1] ** 2, N)); P = np.column_stack([r * np.sin(a), r * np.cos(a), g.uniform(*zb, N)])
        if gap:                                                                       # birds: along the eight gaps and just outside the rim
            a = np.radians(22.5 + 45 * g.integers(0, 8, N)); r = g.uniform(*rb, N); s_ = g.uniform(-30, 30, N); P[:, 0], P[:, 1] = r * np.sin(a) + s_ * np.cos(a), r * np.cos(a) - s_ * np.sin(a)
        d3 = P[:, None] - C4[None]
        if not gap: h = P[:, :2] / np.hypot(P[:, 0], P[:, 1])[:, None]; d3[..., :2] += h[:, None] * dr[None, :, None]
        d = np.linalg.norm(d3, axis=2); ok = d.min(1) > dmin + rad
        V = np.einsum("nfk,fkj->nfj", d3, R4); D_ = np.maximum(-V[..., 2], 1e-3); u, v = V[..., 0] / D_ / t4, V[..., 1] / D_ / (t4 * 9 / 16); size = rad / D_ / (t4 * 9 / 16)
        see = (V[..., 2] < 0) & (np.abs(u) < 1.05) & (np.abs(v) < 1.05); val = see * np.clip(size / amin, 0, 1) * (size < amax) * np.clip(1.25 - .6 * np.hypot(u, v), .2, 1); score = (val * e4 * (1 - cov)).sum(1) + .02 * (val * e4).sum(1)
        for p_, r_ in used: ok &= np.linalg.norm(P - p_, axis=1) > (r_ + rad) * sep
        for i in np.argsort(-np.where(ok, score, -1)):
            if not ok[i]: return None
            if gap or clear(P[i], rad * 1.15): used.append((P[i], rad)); cov[:] = 1 - (1 - cov) * (1 - .55 * val[i]); return P[i], score[i], int(np.argmax(val[i] * e4)) * 4 + 1, float(d[i].min())
        return None
    for nm, rad in ISLETS:
        b = best(rad, (1390 + rad, 2300), (-420, 120), 70, .16, .9, 1.9)
        if b: out["islets"].append((nm, b[0], rad, float(g.uniform(0, 6.283)))); verbose and print(f"islet {nm} R {rad:.0f} at {b[0].round()} value {b[1]:.1f}, best at frame {b[2]}, nearest {b[3]:.0f} m")
    for fl, rad in BIRDS:
        b = best(rad, (350, 1500), (45, 105), -45, 1.3, 9., .6, gap=True)
        if b: out["birds"].append((fl, b[0], float(g.uniform(0, 6.283)))); verbose and print(f"birds {fl} at {b[0].round()} value {b[1]:.1f}, best at frame {b[2]}, nearest {b[3]:.0f} m")
    for k in range(11):
        b = best(11., (1380, 2400), (60, 380), 70, .06, .6, 5.)
        if b: out["balloons"].append((k, b[0], float(g.uniform(0, 6.283)))); verbose and print(f"balloon {k} at {b[0].round()} value {b[1]:.1f}, best at frame {b[2]}, nearest {b[3]:.0f} m")
    if verbose: em = e4 > .4; print(f"{em.sum() * 4} empty frames, with something in view: {(cov[em] > .15).sum() * 4}; still bare:", [(a * 4 + 1, b * 4) for a, b in D._runs(em & (cov < .15))])
    return out


if __name__ == "__main__":
    F = json.load(open(os.path.join(RT, "flight", "flight.json"))); F = sorted(F["frames"] if isinstance(F, dict) else F, key=lambda e: e["f"]); place(F, True)
