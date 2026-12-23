"""Improves a fold flight by itself: small random changes of the beats, judged on the real smoothed camera (every film frame for speed and turning, a tiny depth picture every 7th for what is seen).
python flight/seek.py S [seconds] [seed]  -> flight/work/beats_S.json (used by fold2.py), prints what the best version still does wrong"""
import sys, os, json, time, copy, numpy as np, numba as nb
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fold2 as F2, soft
from fold2 import *
W, H_ = 96, 54
@nb.njit(fastmath=True, cache=True, nogil=True)
def tiny(P, N, K, M, cam, R, foc, sp, idb, zb):
    for i in range(P.shape[0]):
        m = M[K[i] & 7]; x, y, z = P[i, 0], P[i, 1], P[i, 2]
        dx = m[0, 0] * x + m[0, 1] * y + m[0, 2] * z + m[0, 3] - cam[0]; dy = m[1, 0] * x + m[1, 1] * y + m[1, 2] * z + m[1, 3] - cam[1]; dz = m[2, 0] * x + m[2, 1] * y + m[2, 2] * z + m[2, 3] - cam[2]
        d = -(R[0, 2] * dx + R[1, 2] * dy + R[2, 2] * dz)
        if d < 2.: continue
        u = (R[0, 0] * dx + R[1, 0] * dy + R[2, 0] * dz) / d * foc + 48.; v = 27. - (R[0, 1] * dx + R[1, 1] * dy + R[2, 1] * dz) / d * foc
        if u < -3 or v < -3 or u > 99 or v > 57: continue
        s = sp * foc / d; s = 1. if s < 1. else (12. if s > 12. else s); u0 = int(u - s * .5 + .5); v0 = int(v - s * .5 + .5); n = int(s + .5)
        for b in range(max(v0, 0), min(v0 + n, 54)):
            for a in range(max(u0, 0), min(u0 + n, 96)):
                if d < zb[b, a]: zb[b, a] = d; idb[b, a] = K[i]
_P = None
def pts():
    global _P
    if _P is None: P, N, C, E_, K = soft.world(1); q = np.random.default_rng(0).choice(len(P), len(P) // 24, replace=False); c = (P[q, 2] < -12) & ((np.abs(P[q, 0]) > .39 * P[q, 1]) | (P[q, 1] > 1185) | (N[q, 2] < -.5)); _P = (P[q].copy(), N[q].copy(), (K[q] + 8 * c).astype(K.dtype))      # +8 = bare cut side or underside
    return _P
def look(mats, p, R, lens, core, cr):
    P, N, K = pts(); idb = np.full((54, 96), -1, np.int8); zb = np.full((54, 96), 1e9, np.float32); foc = lens / 36. * 96; tiny(P, N, K, mats[:, :3], p, R, foc, 9., idb, zb)
    h = idb < 0; n = sum((np.roll(idb, s, (0, 1)) >= 0).astype(int) for s in ((0, 1), (0, -1), (1, 0), (-1, 0))); land = ~h | (h & (n >= 3)); q = (core - p) @ R; vis = 0.; d = -q[2]
    if d > 5: r = cr / d * foc; v, u = np.mgrid[0:54, 0:96]; disc = ((u + .5 - 48 - q[0] / d * foc) ** 2 + (v + .5 - 27 + q[1] / d * foc) ** 2 < max(r, .8) ** 2) & (zb > d - cr); vis = disc.mean()
    else: disc = np.zeros((54, 96), bool)
    z = zb[~h]; ang = np.degrees(np.arccos(np.clip(-unit(core - p) @ R[:, 2], -1, 1))); return dict(cut=float((idb >= 8).mean()), land=float((land & ~disc).mean()), open=float((~land & ~disc).mean()), core=float(vis), near=float(np.percentile(z, 5)) if len(z) else 2000., med=float(np.median(z)) if len(z) else 3000., ang=float(ang), zb=zb, foc=foc)
def seen(mats, p, R, st, c, x, wide=False):
    """how well a landmark point reads: 1 = in frame, free, 120-450 m away"""
    q = (P_(I[c], mats, *x) - p) @ R; d = -q[2]
    if d < 5: return -1.
    u, v = q[0] / d * st["foc"], q[1] / d * st["foc"]; o = max(abs(u) / 48, abs(v) / 27); free = st["zb"][int(np.clip(27 - v, 0, 53)), int(np.clip(48 + u, 0, 95))] > d * .9 - 25
    if wide: return (1. if o < .8 else max(0., 1 - 5 * (o - .8))) * (1. if free else .2) * float(np.clip((900 - d) / 300, 0, 1))
    return (1. if o < .7 else 1 - 1.5 * (o - .7)) * (1. if free or o > 1 else .35) - max(0, d - 420) / 500 - max(0, 90 - d) / 90
_G = None
def ground():
    """highest thing in every 20 m square of every land"""
    global _G
    if _G is None:
        P, N, C, E_, K = soft.world(1); _G = np.full((8, 60, 70), -400.); ix = np.clip(((P[:, 0] + 600) / 20).astype(int), 0, 59); iy = np.clip((P[:, 1] / 20).astype(int), 0, 69); np.maximum.at(_G, (K, ix, iy), P[:, 2])
    return _G
_M = {}
def low(v, fs, p, need=45.):
    """how far the camera is below 'need' metres over the ground, or inside a slab, at every frame"""
    g = ground(); out = np.zeros(len(fs))
    for i, f in enumerate(fs):
        k = (type(v).__name__, round(float(f), 2)); m = _M.get(k)
        if m is None: m = _M[k] = np.linalg.inv(np.array(v.mats(float(f))))
        q = m[:, :3, :3] @ p[i] + m[:, :3, 3]; ins = (np.abs(q[:, 0]) < .43 * q[:, 1] + 10) & (q[:, 1] < 1215) & (q[:, 1] > 40) & (q[:, 2] > -480)
        for j in np.where(ins)[0]: a, b = int((q[j, 0] + 600) / 20), int(q[j, 1] / 20); h = g[j, max(0, a - 1):a + 2, max(0, b - 1):b + 2].max(); out[i] = max(out[i], (h + need - q[j, 2]) / need)
    return np.maximum(out, 0)
LM = dict(pyramid=("eg", (150, 890, 100)), falls=("is", (-104, 713, 30)), christ=("br", (85, 806, 150)), sugar=("br", (-211, 1009, 120)), canyon=("us", (0, 658, -90)), canyon2=("us", (120, 760, -90)), taj=("in", (50, 830, 45)), bridge=("au", (-90, 900, 110)), opera=("au", (75, 672, 40)), kenya=("ke", (230, 910, 80)), fuji=("jp", (-10, 1050, 240)))
def judge(v, detail=False, pool=None):
    ks = v.camkeys(); a = v.join + 0.; uu = np.arange(np.ceil(U_OF(1412)), U_OF(1622)); fs = F_OF(uu)
    try: p, d, u, s, l = track(v, fs)
    except Exception: return 1e9, None
    sp = np.linalg.norm(np.diff(p, axis=0), axis=1) * 30; an = lambda A: np.degrees(np.arccos(np.clip((A[1:] * A[:-1]).sum(1), -1, 1))) * 30; w, r = an(d), an(u); acc = np.linalg.norm(np.diff(p, 2, axis=0), axis=1) * 900; ix = np.arange(0, len(fs) - 4, 7)
    def one(i):
        f = fs[i]; M = np.array(v.mats(f)); C, cs, cp = v.core(f); R = np.stack([s[i], u[i], -d[i]], 1); st = look(M, p[i], R, l[i], C, 44 * cs); st["lm"] = {k: seen(M, p[i], R, st, c, x) for k, (c, x) in LM.items()}; st["lm2"] = {k: seen(M, p[i], R, st, c, x, True) for k, (c, x) in LM.items()}; del st["zb"]; return st
    S_ = list((pool or map)(one, ix)) if pool is None else list(pool.map(one, ix)); g = lambda k: np.array([q[k] for q in S_]); op, la, co, ne, an_ = g("open"), g("land"), g("core"), g("near"), g("ang"); late = fs[ix] > 1606; op = np.where(np.abs(fs[ix] - 1530) < 13, np.maximum(op - .16, 0), op); op = np.maximum(op - .3 * (1 - ss(1424, 1446, fs[ix])), 0); la = np.minimum(1, la + .3 * (1 - ss(1424, 1446, fs[ix]))); inn = np.abs(uu - float(U_OF(1530.))) < 30
    cost = dict(open=60 * np.mean(np.maximum(op - .19, 0) ** 2 * ~late) * 20 + 3 * np.mean(op), land=40 * np.mean(np.maximum(.66 - la, 0) ** 2 * ~late) * 20, speed=6 * np.mean(np.maximum(sp / 330 - 1, 0) ** 2) + 2 * np.mean(np.maximum(1 - sp / 130, 0) ** 2 * ~inn[1:]), turn=16 * np.mean(np.maximum(w / 44 - 1, 0) ** 2) + 16 * np.mean(np.maximum(r / 44 - 1, 0) ** 2), acc=2.5 * np.mean(np.maximum(acc / 330 - 1, 0) ** 2),
        near=3.5 * np.mean(np.maximum(np.log(110 / np.maximum(ne, 1)), 0) ** 2) + 1.2 * np.mean(np.maximum(np.log(np.maximum(ne, 1) / 330), 0) ** 2), core=getattr(v, 'core_w', 3.) * .9 * np.mean((co < .0006) * np.clip((an_ - 25) / 90, .1, 1)), marks=0.)
    cost['surge'] = 1.6 * float(np.std(np.log(np.maximum(sp[(fs[1:] < 1600) & (np.abs(uu[1:] - float(U_OF(1530.))) > 62)], 30.))))
    # something to look at in every frame: the core, or a landmark that is free and in the picture
    q_ = np.array([max([min(1., x["core"] / .012)] + [x["lm2"][k] for k in x["lm2"]]) for x in S_]); idle = np.maximum(.8 - q_, 0) * (fs[ix] < 1600) * (fs[ix] > 1440); cost["idle"] = 9 * np.mean(idle) + 2.5 * max(np.convolve(idle, np.ones(5) / 5, "valid"))
    cu = g('cut'); cost['cut'] = 25 * np.mean(np.maximum(cu - .1, 0) ** 2) * 10 + 4 * max(0, cu.max() - .2)
    lo = low(v, fs[::3], p[::3]) * (fs[::3] > 1414); lo = np.maximum(lo - 1. * (np.abs(fs[::3] - 1530) < 16), 0) if getattr(v, 'hold', None) else lo; cost['ground'] = 12 * np.mean(lo ** 2) + 2. * lo.max(); en = fs[ix] > 1597; cost['fall'] = 1.5 * np.mean(np.minimum(an_[en] / 14, 5) ** 2) if en.any() else 0.
    e_ = np.sort(op[~late])[::-1]; cost['peaks'] = 5 * max(0, e_[0] - .25) + 4 * max(0, e_[3] - .24) + 3. * max(0, w.max() / 56 - 1) + 3. * max(0, r.max() / 56 - 1) + 2. * max(0, sp.max() / 460 - 1) + .6 * max(0, acc.max() / 900 - 1)
    # every landmark needs one good, steady moment (about .8 s) of its own
    lm = {k: np.array([q["lm"][k] for q in S_]) for k in LM}; run = {k: max(np.convolve(np.clip(x, -1, 1), np.ones(4) / 4, "valid")) for k, x in lm.items()}; cost["marks"] = sum(wt * max(0, .95 - run[k]) for k, wt in dict(pyramid=.5, falls=.4, christ=1.2, sugar=.6, canyon=.7, canyon2=.3, taj=1.2, bridge=1.2, opera=.5, kenya=.2).items())
    if getattr(v, "hold", None) and not getattr(v, "FE", 0):                              # shots that already work stay as they are: Christ in front of the core
        i = int(np.argmin([q["ang"] + 60 * abs(1 - q["lm"]["christ"]) + 500 * (abs(fs[ix[j]] - 1524) > 9) for j, q in enumerate(S_)])); j = ix[i]; C = v.core(fs[j])[0]; q = np.degrees(np.arccos(np.clip(unit(C - p[j]) @ unit(P_(I["br"], np.array(v.mats(fs[j])), 85, 806, 165) - p[j]), -1, 1))); h = P_(I["br"], np.array(v.mats(fs[j])), 85, 806, 160); fa = np.degrees(np.arccos(np.clip(unit(h - p[j]) @ d[j], -1, 1))); dist = np.linalg.norm(h - p[j])
        cost["eclipse"] = min(4., q / 3.) * 1.2 + min(3., max(0., fa - 9.) / 8.) * .9 + min(2., max(0., abs(dist - 135) - 45) / 50) * .6; cost["_ecl"] = 0.; v.ecl = (round(float(fs[j])), round(float(q), 1), round(float(fa), 1), round(float(dist)))
    tot = float(sum(cost.values())); return (tot, dict(cost={k: round(float(x), 3) for k, x in cost.items()}, fs=fs[ix], open=op, land=la, core=co, near=ne, run=run, idle=idle, sp=sp, w=w, r=r, acc=acc, f=fs, cut=cu, low=[(round(float(a)), round(float(b), 2)) for a, b in zip(fs[::3], lo) if b > 0][:12])) if detail else (tot, None)
STEP = dict(t=3., pos=45., h=30., tgt=55., th=35., roll=16., lens=.8)
KEEP = next((int(x[5:]) for x in sys.argv if x.startswith('keep=')), 0)      # beats up to this one keep their time, the two before it stay exactly where they are
def mutate(b, rng, size):
    b = copy.deepcopy(b)
    for i in rng.choice(len(b) - 1, rng.integers(1, 4), replace=False):
        q = b[i]; k = rng.choice(["t", "pos", "tgt", "roll", "lens", "all"], p=[.15, .3, .25, .15, .03, .12]); n = lambda s: float(rng.normal(0, s * size))
        if KEEP and (i in (KEEP - 1, KEEP) or (i < KEEP and k == "t")): continue
        if KEEP and i < KEEP and k == "all": k = "pos"
        if k in ("t", "all"): q[0] = max(8., q[0] + n(STEP["t"])) if q[0] < 999 else q[0] + n(1.5)
        if k in ("pos", "all") and q[1] != "core": q[2] += n(STEP["pos"]); q[3] += n(STEP["pos"]); q[4] = float(np.clip(q[4] + n(STEP["h"]), 60, 520)); lim = .40 if q[0] < 999 or q[0] > 1430 else .75; q[2] = float(np.clip(q[2], -lim * q[3], lim * q[3])); q[3] = float(np.clip(q[3], 420, 1080))
        if k in ("tgt", "all"): q[5] = [q[5][0], q[5][1] + n(STEP["tgt"]), q[5][2] + n(STEP["tgt"]), q[5][3] + n(STEP["th"])]
        if k in ("roll", "all"): q[6] += n(STEP["roll"])
        if k == "lens": q[7] = float(np.clip(q[7] + n(STEP["lens"]), 14, 22))
    return b
def shift(b):                                                 # keep the total length
    x = sum(q[0] for q in b if q[0] < 999); return x
if __name__ == "__main__":
    n = sys.argv[1]; T = float(sys.argv[2]) if len(sys.argv) > 2 else 55; seed = int(sys.argv[3]) if len(sys.argv) > 3 else 0; rng = np.random.default_rng(seed); cls = VAR[n]; path = os.path.join(ROOT, 'flight/work', next((x[5:] for x in sys.argv if x.startswith('path=')), f"beats_{n}.json")); pool = ThreadPoolExecutor(5); pts()
    best = [list(q[:5]) + [list(q[5])] + list(q[6:]) for q in (json.load(open(path)) if os.path.exists(path) and "fresh" not in sys.argv else cls.beats)]; mk = lambda b: cls(b, quiet=True); c0, inf = judge(mk(best), True, pool); LEN = shift(best); print("start", round(c0, 3), inf["cost"], flush=True); cb = c0; t0 = time.time(); k = ok = 0; size = 1.; acc_ = []
    while time.time() - t0 < T:
        b = mutate(best, rng, size); x = shift(b)
        tail = b[KEEP + 1:] if KEEP else b; x = LEN - x + sum(q[0] for q in tail if q[0] < 999); z = sum(q[0] for q in tail if q[0] < 999)
        for q in tail:
            if q[0] < 999: q[0] *= x / z
        c, _ = judge(mk(b), False, pool); k += 1; good = c < cb; acc_.append(good)
        if good: best, cb = b, c; ok += 1
        if k % 40 == 0: r = np.mean(acc_[-40:]); size = float(np.clip(size * (1.25 if r > .2 else .8 if r < .06 else 1), .12, 1.6))
    c, i = judge(mk(best), True, pool); json.dump(best, open(path if seed == 0 else path.replace(".json", f"_{seed}.json"), "w")); v_ = mk(best); judge(v_, False, pool); print("eclipse: scene frame, Christ off the core, Christ off the middle, metres", getattr(v_, "ecl", None)); print("end", round(c, 3), "after", k, "tries,", ok, "better, step", round(size, 2)); print(i["cost"]); print("landmarks", {a: round(float(b), 2) for a, b in i["run"].items()})
    print("max speed", round(i["sp"].max()), "turn", round(i["w"].max()), "at f", round(i["f"][i["w"].argmax()]), "up", round(i["r"].max()), "at f", round(i["f"][i["r"].argmax()]), "| nothing to look at", [(round(f), round(float(o), 2)) for f, o in zip(i["fs"], i["idle"]) if o > .3], "| open > .25 at", [(round(f), round(float(o), 2)) for f, o in zip(i["fs"], i["open"]) if o > .25], "| cut side > .2 at", [(round(f), round(float(o), 2)) for f, o in zip(i["fs"], i["cut"]) if o > .2], "| land min", round(float(i["land"][i["fs"] < 1606].min()), 2), "| core seen in", round(float((i["core"] > .0006).mean()), 2), "| near min", round(float(i["near"].min())))
