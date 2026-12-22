"""Run the main eruption sim, save VDBs and quick previews.
python run_main.py --dx 5 --t0 -40 --t1 0 --prev 0 [--save] [--every 1]
"""
from sim import *
ap = argparse.ArgumentParser()
ap.add_argument("--dx", type=float, default=5.0); ap.add_argument("--t0", type=float, default=-40.0); ap.add_argument("--t1", type=float, default=0.0)
ap.add_argument("--prev", default="0"); ap.add_argument("--save", default=""); ap.add_argument("--every", type=int, default=1)
ap.add_argument("--tag", default="p"); ap.add_argument("--seed", type=int, default=7); ap.add_argument("--resume", type=float, default=None); ap.add_argument("--ck", default=""); ap.add_argument("--hold", type=float, default=200); ap.add_argument("--conf", type=float, default=0.22); ap.add_argument("--domain", default="main")
o = ap.parse_args()
SEED = o.seed
CRATER = o.domain == "crater"; COAST = o.domain == "coast" or CRATER; CR = 3.0 if COAST else 1.0      # the shore races outward, so its steam runs on a faster clock, like clouds in a time lapse
NEXT = o.domain == "next"      # next: a young column for the island on the horizon (film time means nothing there)
BOX = {"main": ((-440.0, -520.0, -40.0), (880.0, 440.0, 1240.0)), "next": ((-440.0, -520.0, -40.0), (880.0, 440.0, 1240.0)), "coast": ((-1920.0, -320.0, -24.0), (1920.0, 1920.0, 744.0)), "crater": ((-256.0, -320.0, 600.0), (1024.0, 320.0, 1368.0))}[o.domain]
O = np.array(BOX[0]); dx = o.dx
N = [int(round((BOX[1][a] - BOX[0][a]) / dx / 32) * 32) for a in range(3)]
import choreo as CH
from choreo import to_world, to_sim, unit, power, rate, vent_z, CW, SW, HAVE
if HAVE: import api as LAND

gx = O[0] + dx * np.arange(N[0]); gy = O[1] + dx * np.arange(N[1]); GX, GY = np.meshgrid(gx, gy, indexing="ij")
GW = to_world(np.stack([GX, GY, GX * 0], -1))
def terrain(t):
    if HAVE:
        h = LAND.sample("height", GW[..., 0], GW[..., 1], max(t, 0.0)); l = LAND.sample("lava", GW[..., 0], GW[..., 1], max(t, 0.0))
        # hot = lava near by (blurred a little, so that the steam has a body)
        from scipy.ndimage import maximum_filter, gaussian_filter
        if COAST:
            # thin vapour off the flows and the hot upper slopes; the plumes at the shore are sources of their own (entries)
            w = np.clip(gaussian_filter(maximum_filter(l, int(30 / dx)), 25 / dx) * 1.3, 0, 1) + .35 * np.clip((h - 150) / 300, 0, 1)
            env = float(TL.smootherstep(2.6, 4.2, t) * (1 - TL.smootherstep(6.3, 7.8, t))); return h.astype("f4"), (np.where(h < 16, 0, np.clip(w, 0, 1)) * env).astype("f4")
        l = gaussian_filter(maximum_filter(l, max(3, int(24 / dx))), 8 / dx); l = np.maximum(l, .22 * float(power(t)) * (t < 3.6)) if not COAST else l * float(1 - TL.smootherstep(6.4, 7.8, t))
        return h.astype("f4"), np.clip(l * 1.6, 0, 1).astype("f4")
    r = np.hypot(GX, GY); f = float(TL.smootherstep(2.4, 6.5, t)); H = 45 + 855 * f; R = 260 + 1440 * f
    h = CH.stand_height(GX, GY, t)
    return h.astype("f4"), np.full(h.shape, 1.0 - 0.8 * f, "f4")

CP, CV, CT, CS, CK, CD = CH.clots(SEED)
if COAST: CP, CV, CT, CS, CK, CD = [a[:0] for a in (CP, CV, CT, CS, CK, CD)]
print("clots", len(CT), "grid", N, "cells M", np.prod(N) / 1e6, flush=True)

ENT = None
def entries(t):
    """where the lava streams meet the sea now: bearing, distance and strength, from Land's own table (land/maps/lava_sea.json)"""
    global ENT
    if ENT is None:
        import json
        ENT = []
        for row in json.load(open(os.path.join(CH.ROOT, "land", "maps", "lava_sea.json")))["streams"]:
            if len(row) < 4: continue
            q = np.array(row, float); xy = to_sim(np.stack([q[:, 1], q[:, 2], 0 * q[:, 1]], 1))[:, :2]; k = np.ones(5) / 5
            xy = np.stack([np.convolve(np.pad(xy[:, c], 2, mode="edge"), k, "valid") for c in (0, 1)], 1); ENT.append((q[:, 0], xy, q[:, 3]))
        print("lava meets the sea:", [(e[0][0], e[0][-1], e[1][0].round().tolist(), e[1][-1].round().tolist(), round(float(e[2].max()), 2)) for e in ENT], flush=True)
    L = []
    for i, (tt, xy, g) in enumerate(ENT):
        w = float(np.interp(t, tt, g)) * float(1 - TL.smootherstep(5.8, 7.4, t)) * float(TL.smootherstep(tt[0] - .05, tt[0] + .25, t) * (1 - TL.smootherstep(tt[-1] - .1, tt[-1] + .7, t)))
        if w > .02: x, y = np.interp(t, tt, xy[:, 0]), np.interp(t, tt, xy[:, 1]); L.append((math.atan2(y, x), math.hypot(x, y), min(1.0, w / .8), i))
    return L
def sources(t, zv, ts):
    if COAST:
        L = []
        for a, r, w, i in (entries(t) if not CRATER else []):
            for j, (dm, dr, m) in enumerate(((-88, -6, .55), (-46, 5, .8), (0, 0, 1.), (38, 9, .72), (84, -3, .6))):      # a ragged bank of plumes that run into one another
                u = a + dm * (.5 + .6 * w) / r; pu = 1 + .13 * math.sin(ts * (.31 + .07 * i) + j * 2.3 + i) + .10 * math.sin(ts * .83 + j * 4.1 + 2 * i)
                e = Src(); e.p = V3((r + dr) * math.cos(u), (r + dr) * math.sin(u), 0.0); e.r = (27 + 24 * w) * m; e.h = 26.0; e.v = V3(0.0, 0.0, (24 + 22 * w) * m ** .5 * pu); e.k = 5.0; e.s = V3(620.0, 0.0, 1.7 * w * min(1.2, pu)); e.f = .045; e.seed = float(20 + 5 * i + j); L.append(e)
        g = float(TL.smootherstep(4.2, 5.1, t) * (1 - TL.smootherstep(6.6, 8.2, t)))      # the crater goes on breathing white after the fire is out
        if g > .02 and CRATER:
            for j, (x, y, m) in enumerate(((-28, 14, 1.), (30, -10, .8), (4, 44, .6))):
                e = Src(); q = to_world([x, y, 0.]); e.p = V3(x, y, float(CH.ground(q[0:1], q[1:2], t)[0]) + 6.0); e.r = 50.0 * m; e.h = 48.0; e.v = V3(0.0, 0.0, 52.0 * m ** .5 * (1 + .35 * math.sin(ts * .4 + 2 * j))); e.k = 6.0; e.s = V3(700.0, 0.0, 3.0 * g * m); e.f = .04; e.seed = float(60 + j); L.append(e)
        return L
    p = float(power(t)); L = []
    def add(x, y, r, h, v, k, s, f, seed, zz=0.0):
        w = to_world([x, y, 0.]); zz = float(max(CH.ground(w[0:1], w[1:2], t)[0], 0.)) + zz
        e = Src(); e.p = V3(x, y, zz); e.r = r; e.h = h; e.v = V3(*v); e.k = k; e.s = V3(*s); e.f = f; e.seed = float(seed); L.append(e)
    pul = 1 + .22 * math.sin(ts * 1.1) + .16 * math.sin(ts * 2.7 + 1)
    q = p ** .7
    add(80, -225, 145 * (0.45 + .55 * q), 50, (0, 0, 78 * pul * (.35 + .65 * q)), 5.0 * p, (380 * p, .95 * p, .30 * p), .022, 1)      # the ash column
    add(-125, -250, 95 * (0.45 + .55 * q), 40, (0, 0, 60 * pul * (.35 + .65 * q)), 4.0 * p, (300 * p, .8 * p, .35 * p), .028, 2)
    add(235, -50, 70, 30, (3, 0, 26 * (.4 + .6 * q)), 3.0 * p, (150 * p, .10 * p, .95 * p), .03, 3)       # steam roaring off the wet flank
    add(0, 0, 34, 40, (0, 0, 60 * q), 3.0 * p, (300 * p, .02, .10 * p), .04, 4)               # hot gas of the fountain, nearly clear
    return L

# ---------------------------------------------------------------- state
def run():
    turn = Turn(max_hold=o.hold); turn.take()
    dev = "cuda:0"; sh = tuple(N)
    amb = TL.WIND_SPEED * 1.15
    V = wp.zeros(sh, dtype=V3, device=dev); S = wp.zeros(sh, dtype=V3, device=dev); A = wp.zeros(sh, dtype=V3, device=dev); B = wp.zeros(sh, dtype=V3, device=dev)
    c1 = cp.asarray(V); 
    z = cp.asarray(O[2] + dx * np.arange(N[2]), dtype=cp.float32); c1[..., 0] = amb * (0.75 + 0.45 * cp.clip(z / 1000, 0, 1))
    kx = 2 * np.pi * cp.fft.fftfreq(N[0]).astype(cp.float32); ky = 2 * np.pi * cp.fft.fftfreq(N[1]).astype(cp.float32); kz = 2 * np.pi * cp.fft.rfftfreq(N[2]).astype(cp.float32)
    KX, KY, KZ = kx[:, None, None], ky[None, :, None], kz[None, None, :]
    def project():
        # exact divergence-free projection in Fourier space
        c = cp.asarray(V)
        U = [cp.fft.rfftn(cp.ascontiguousarray(c[..., a])) for a in range(3)]
        k2 = KX * KX + KY * KY + KZ * KZ; k2[0, 0, 0] = 1
        d = (KX * U[0] + KY * U[1] + KZ * U[2]) / k2; d[0, 0, 0] = 0
        flt = cp.exp(-(k2 / (np.pi ** 2 * 1.15)) ** 4 * .7)     # only the last few cells: keeps the grid from ringing
        for a, K in enumerate((KX, KY, KZ)):
            U[a] -= K * d; U[a] *= flt; c[..., a] = cp.fft.irfftn(U[a], s=sh); U[a] = None
    maxp = 1600000
    pp = wp.zeros(maxp, dtype=V3, device=dev); pv = wp.zeros(maxp, dtype=V3, device=dev); pa = wp.full(maxp, 99.0, dtype=F, device=dev); pm = wp.zeros(maxp, dtype=F, device=dev); pk = wp.zeros(maxp, dtype=F, device=dev); head = 0
    cpos, cvel = CP.copy(), CV.copy(); born = np.zeros(len(CT), bool); dead = np.zeros(len(CT), bool)
    prev = [float(x) for x in o.prev.split(",") if x]; ash = wp.zeros(sh, dtype=F, device=dev); steam = wp.zeros(sh, dtype=F, device=dev)
    t = o.t0; frame = None; ts = o.t0; tl = time.time(); n = 0; r2 = np.random.default_rng(3); lastH = -99; clotlog = {}
    TCS = [float(x) for x in o.ck.split(",") if x]; TC = o.resume; ckf = lambda q: os.path.join(LIFE, "cache", f"state_{o.domain}_{q:g}.npz")
    if o.resume is not None:
        d = np.load(ckf(TC)); cp.asarray(V)[...] = cp.asarray(d["V"]).astype(cp.float32); cp.asarray(S)[...] = cp.asarray(d["S"]).astype(cp.float32); t = TC; born = d["born"]; dead = d["dead"]; cpos = d["cpos"]; cvel = d["cvel"]; K = len(d["pa"]); head = K
        for arr, k in ((pp, "pp"), (pv, "pv"), (pa, "pa"), (pm, "pm"), (pk, "pk")): cp.asarray(arr)[:K] = cp.asarray(d[k])
        P = Par(); P.o = V3(*O); P.h = dx
    h, l = terrain(t); Hw = wp.array(h, dtype=F, device=dev); Lw = wp.array(l, dtype=F, device=dev); lastH = t; zv = float(vent_z(max(t, 0)))      # a run may save its very first frame
    if o.resume is None: P = Par(); P.o = V3(*O); P.h = dx
    while True:
        fr = round(t * 60) if not NEXT else round((t + 30) * 60); sv = bool(o.save) and ((-28.5 < t < -11 and round((t + 30) * 30) % 3 == 0) if NEXT else (t > -1e-6 and fr % o.every == 0 and (t >= 2 or not COAST)))
        if any(abs(t - q) < 1e-4 and q != TC for q in TCS):
            m = cp.asnumpy(cp.asarray(pa) < 14); os.makedirs(os.path.join(LIFE, "cache"), exist_ok=True); np.savez(ckf(t), V=cp.asnumpy(cp.asarray(V).astype(cp.float16)), S=cp.asnumpy(cp.asarray(S).astype(cp.float16)), born=born, dead=dead, cpos=cpos, cvel=cvel, pp=pp.numpy()[m], pv=pv.numpy()[m], pa=pa.numpy()[m], pm=pm.numpy()[m], pk=pk.numpy()[m]); print("state saved", t, flush=True)
        if t > -1e-6 or sv or not prev or any(abs(t - x) < 1e-4 for x in prev):
            if sv or any(abs(t - x) < 1e-4 for x in prev):
                B.zero_()
                wp.launch(puff_splat, maxp, [V3(*O), dx, pp, pa, pm, pk, Hw, B], device=dev)
                wp.launch(finish, sh, [S, B, Hw, P, ash, steam], device=dev)
                if COAST: wp.launch(tear, sh, [P, steam], device=dev)
                lit = light(t, ash, steam, Hw, Lw)
                if any(abs(t - x) < 1e-4 for x in prev): preview(t, ash, steam, Hw, lit, KS=.055 if not COAST else .022)
                if sv: save(t, fr, ash, steam, lit)
        if t >= o.t1 - 1e-6: break
        # film step: 1/30 in the run-up, 1/60 from -6 s on
        df = 1 / 30 if t < -6 - 1e-6 else 1 / 60
        dt = df * float(rate(t)) * CR; t = round((t + df) * 60) / 60; ts = float(CH.simclock(t)) * CR; n += 1
        if t - lastH > .099 or lastH < -50:
            h, l = terrain(t); Hw = wp.array(h, dtype=F, device=dev); Lw = wp.array(l, dtype=F, device=dev); lastH = t; zv = float(vent_z(max(t, 0)))
        P = Par(); P.o = V3(*O); P.h = dx; P.dt = dt; P.t = ts; P.wind = amb * (1 + 1.0 * float(TL.smootherstep(2.5, 5, t))); P.conf = o.conf * (.35 if COAST else 1.0); P.cool = 1 / 22. if not COAST else 1 / 40.; fade = float(TL.smootherstep(2.6, 6.0, t)) if not COAST else float(TL.smootherstep(*((6.1, 7.7) if not CRATER else (6.8, 8.4)), t)) * (2.0 if not CRATER else 1.0)
        P.loss = V3(0, 1 / 130. + fade / 3.2, (1 / 38. if not COAST else 1 / 75.) + fade / 5.0); L = sources(t, zv, ts); P.nsrc = len(L); P.shore_k = 0.0 if COAST else 3.2 * float(1 - TL.smootherstep(2.4, 3.2, t)); P.rate = 0.0; P.edge = 90.0 if not COAST else 60.0
        sr = wp.array(L if L else [Src()], dtype=Src, device=dev)
        c = dt / dx
        # clots on the CPU (few), puffs and the push on the card
        nb = (~born) & (CT <= t); born |= nb; cpos[nb, 2] += np.maximum(CH.ground(*to_world(cpos[nb]).T[:2], t), 0)
        live = born & ~dead
        if live.any():
            i = np.where(live)[0]; v = cvel[i]; sp = np.linalg.norm(v, axis=1, keepdims=True)
            wnd = np.array([P.wind, 0, 0]); rel = v - wnd
            v = v + dt * (np.array([0, 0, -9.81]) - CD[i, None] * np.linalg.norm(rel, axis=1, keepdims=True) * rel); p0 = cpos[i].copy(); cpos[i] += v * dt; cvel[i] = v
            dead[i[(cpos[i, 2] < 0) | (np.abs(cpos[i, 0]) > 860)]] = True
            j = i[(r2.uniform(size=len(i)) < (.95 if df > .02 else .6)) & (t - CT[i] < 6.0)]; M = 2
            u = r2.uniform(size=(len(j) * M, 1)); jj = np.repeat(j, M); q0 = cpos[jj] - cvel[jj] * dt * u + r2.normal(0, 1.7, (len(jj), 3)) * CS[jj, None]
            vv = cvel[jj] * r2.uniform(.25, .75, (len(jj), 1)) + r2.normal(0, 4.5, (len(jj), 3)); K = len(jj)
            if head + K > maxp: head = 0
            for arr, val in ((pp, q0), (pv, vv), (pa, np.zeros(K)), (pm, CS[jj] * r2.uniform(.5, 1.2, K) * np.exp(-np.maximum(t - CT[jj], 0) / 3.4)), (pk, CK[jj])):
                cp.asarray(arr)[head:head + K] = cp.asarray(val.astype("f4"))
            head += K
            wp.launch(clot_push, len(i), [P, wp.array(cpos[i].astype("f4"), dtype=V3, device=dev), wp.array(cvel[i].astype("f4"), dtype=V3, device=dev), wp.array(CS[i].astype("f4"), dtype=F, device=dev), wp.array(CK[i].astype("f4"), dtype=F, device=dev), V, S], device=dev)
        bp, br, bh, bi = CH.bombs(t) if not COAST else ([],) * 4
        if len(bp):
            b0 = CH.bombs(t - df); prv = {int(k): b0[0][m] for m, k in enumerate(b0[3])}; M = 3
            old = np.array([prv.get(int(k), bp[m]) for m, k in enumerate(bi)]); u = r2.uniform(size=(len(bp), M, 1)); q0 = (bp[:, None] * (1 - u) + old[:, None] * u).reshape(-1, 3) + r2.normal(0, .5, (len(bp) * M, 3)); K = len(q0)
            vv = np.repeat((bp - old) / dt * .12, M, 0) + r2.normal(0, 1.2, (K, 3)); sz = np.repeat(np.clip(br * .06 * bh ** .5, .02, .22), M) * r2.uniform(.6, 1.2, K)
            if head + K > maxp: head = 0
            for arr, val in ((pp, q0), (pv, vv), (pa, np.zeros(K)), (pm, sz), (pk, np.full(K, .55))): cp.asarray(arr)[head:head + K] = cp.asarray(val.astype("f4"))
            head += K
        wp.launch(puff_move, maxp, [P, pp, pv, pa, V], device=dev)
        # advect scalars, then velocity (MacCormack)
        wp.launch(advect, sh, [S, V, c, A], device=dev); wp.launch(maccormack, sh, [S, A, V, c, 1.0, B], device=dev); S, B = B, S
        wp.launch(advect, sh, [V, V, c, A], device=dev); wp.launch(maccormack, sh, [V, A, V, c, .92, B], device=dev); V, B = B, V
        wp.launch(curl, sh, [V, A], device=dev)
        wp.launch(forces, sh, [V, A, S, Hw, Lw, sr, P], device=dev)
        project()
        if n % 120 == 0:
            cp.cuda.Device().synchronize(); m = float(cp.abs(cp.asarray(V)[::4, ::4, ::4]).max()); print(f"t {t:6.2f} step {n} {(time.time() - tl) / 120 * 1000:.0f} ms/step vmax {m:.0f} puffs {int((cp.asarray(pa) < 14).sum())}", flush=True); tl = time.time()
            if not math.isfinite(m) or m > 2000: print("BLEW UP"); break
        turn.breathe()
    turn.give()

FRONT = {}
def front(t, ash, steam):
    for i, f in enumerate(CH.FLASH):
        if abs(t - max(0, round((f[0] + .02) * 60) / 60)) < 1e-4:
            tau = cp.cumsum((cp.asarray(ash)[:, ::-1] * .10 + cp.asarray(steam)[:, ::-1] * .055) * dx, axis=1); hit = tau > .9; j = cp.argmax(hit, axis=1); y = O[1] + dx * (N[1] - 1 - j.astype(cp.float32)); y = cp.where(hit.any(axis=1), y, cp.nan)
            FRONT[f"f{i}"] = cp.asnumpy(y).astype("f2"); np.savez_compressed(os.path.join(o.save, "front.npz"), o=O, dx=dx, **FRONT)

def light(t, ash, steam, Hw, Lw):
    """fire, sun and sky light in the smoke, at half the resolution"""
    dev = "cuda:0"; h = tuple(n // 2 for n in N); P = Par(); P.o = V3(*O); P.h = dx
    E2 = wp.zeros(h, dtype=F, device=dev); E4 = wp.zeros(tuple(n // 2 for n in h), dtype=F, device=dev); out = wp.zeros(h, dtype=V3, device=dev)
    wp.launch(ext2, h, [ash, steam, .10, .055 if not COAST else .022, E2], device=dev); wp.launch(half3, E4.shape, [E2, E4], device=dev)
    lp, ls, _ = CH.fire_lights(t); S = TL.sun(t); az = math.radians(S["azimuth"]); el = math.radians(max(S["elevation"], 7.0)); sun = to_sim(np.array([math.cos(az) * math.cos(el), math.sin(az) * math.cos(el), math.sin(el)])); eye = to_sim(TL.camera(t)[0])
    if NEXT:
        import lf_next_place as X
        S = TL.sun(22.8); az = math.radians(S["azimuth"]); el = math.radians(max(S["elevation"], 5.0)); sun = to_sim(X.turn(np.array([math.cos(az) * math.cos(el), math.sin(az) * math.cos(el), math.sin(el)]))); eye = to_sim(X.turn(TL.camera(23.2)[0] - np.array(TL.NEXT_ISLAND)) / X.SC)
    D = [(0, 0, 1.)] + [(math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)) for e, k, o0 in ((1.05, 3, .3), (.30, 4, 0.)) for a in (np.arange(k) * 2 * math.pi / k + o0)]
    wp.launch(bake, h, [E2, E4, Hw, Lw, P, wp.array(lp.astype("f4"), dtype=V3, device=dev), wp.array(ls.astype("f4"), dtype=F, device=dev), len(ls), V3(*sun), V3(*eye), wp.array(np.array(D, "f4"), dtype=V3, device=dev), .03 / max(CH.fire(t), .01), out], device=dev)
    return out

class Writers:
    """a few helper processes that turn grids into VDB files while the card goes on"""
    def __init__(s, n=3):
        import subprocess; from multiprocessing import shared_memory
        cells = int(np.prod(N)); s.W = []; s.mb = 0; s.k = 0
        for i in range(n):
            m = shared_memory.SharedMemory(create=True, size=int(cells * 2 * 2 + cells // 8 * 3 * 2 * 1.3 + 4096)); p = subprocess.Popen([sys.executable, os.path.join(HERE, "vdbwrite.py")], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, creationflags=0x4000); s.W.append([p, m, False])
    def wait(s, w):
        if w[2]:
            l = w[0].stdout.readline()
            if not l: raise RuntimeError("a VDB writer has died")
            r = json.loads(l); w[2] = False; s.mb += r["mb"]; s.k += 1
            if s.k % 20 == 1: print("saved", os.path.basename(r["out"]), f"{r['mb']:.1f} MB, {r['s']:.1f} s, so far {s.mb:.0f} MB", flush=True)
    def put(s, grids, out):
        w = s.W[0]; s.W = s.W[1:] + [w]; s.wait(w); off = 0; J = []            # the one that has had the longest time
        for nm, a, lo, mat in grids:
            np.ndarray(a.shape, np.float16, w[1].buf, off)[...] = a; J.append(dict(name=nm, shape=list(a.shape), off=off, lo=[int(x) for x in lo], mat=[[float(x) for x in r] for r in mat])); off += a.nbytes
        w[0].stdin.write(json.dumps(dict(shm=w[1].name, grids=J, out=out)) + "\n"); w[0].stdin.flush(); w[2] = True
    def close(s):
        for w in s.W: s.wait(w); w[0].stdin.close(); w[0].wait(); w[1].close(); w[1].unlink()
        print("written", s.k, "files", round(s.mb), "MB", flush=True)
WR = None
def save(t, fr, ash, steam, lit):
    global WR
    a, s = cp.asarray(ash), cp.asarray(steam); on = (a > .004) | (s > .004)
    if not bool(on.any()): return
    if WR is None: WR = Writers()
    idx = [cp.where(on.any(axis=tuple(b for b in range(3) if b != ax)))[0] for ax in range(3)]
    lo = [int(i[0]) // 8 * 8 for i in idx]; hi = [min(int(i[-1]) + 1, N[k]) for k, i in enumerate(idx)]; sl = tuple(slice(l, h) for l, h in zip(lo, hi)); G = []
    def pack(x, eps): return cp.asnumpy(cp.where(x > eps, cp.exp2(cp.round(cp.log2(cp.maximum(x, eps)) * 24) / 24), 0).astype(cp.float16))     # 3 % steps pack much better
    def mat(h, o): return [[h * CW, h * SW, 0, 0], [-h * SW, h * CW, 0, 0], [0, 0, h, 0], [o[0] * CW - o[1] * SW, o[0] * SW + o[1] * CW, o[2], 1]]
    for nm, g in (("ash", a), ("steam", s)): G.append((nm, pack(g[sl], .004), lo, mat(dx, O)))
    C = cp.asarray(lit); lh = [l // 2 for l in lo]; hh = [min((h + 1) // 2 + 1, N[q] // 2) for q, h in enumerate(hi)]
    for c, nm in enumerate(("lf_fire", "lf_sun", "lf_sky")): G.append((nm, pack(C[lh[0]:hh[0], lh[1]:hh[1], lh[2]:hh[2], c], 1e-4), lh, mat(2 * dx, O + .5 * dx)))
    os.makedirs(o.save, exist_ok=True); WR.put(G, os.path.join(os.path.abspath(o.save), f"{o.domain}_{fr:04d}.vdb"))

# ---------------------------------------------------------------- quick look, with the very same light as the film
@wp.kernel
def march(ash: wp.array3d(dtype=F), steam: wp.array3d(dtype=F), L: wp.array(dtype=V3, ndim=3), H: wp.array2d(dtype=F), P: Par, KA: float, KS: float, ca: V3, cs: V3, ma: float, ms: float, lf: V3, ld: V3, la: V3, hz: V3, zn: V3, eye: V3, fw: V3, rt: V3, up: V3, sx: float, sy: float, w: int, h: int, img: wp.array(dtype=V3, ndim=2)):
    y, x = wp.tid()
    d = wp.normalize(fw + rt * ((float(x) + 0.5) / float(w) * 2.0 - 1.0) * sx - up * ((float(y) + 0.5) / float(h) * 2.0 - 1.0) * sy)
    n = ash.shape; o = (eye - P.o) / P.h; T = float(1.0); C = V3(0.0, 0.0, 0.0); t0 = float(0.0); t1 = float(1.0e9)
    for ax in range(3):
        u = (0.0 - o[ax]) / d[ax]; v = (float(n[ax] - 1) - o[ax]) / d[ax]
        t0 = wp.max(t0, wp.min(u, v)); t1 = wp.min(t1, wp.max(u, v))
    ts = 1.0e9
    if d[2] < -1.0e-5: ts = -eye[2] / d[2] / P.h
    if t1 > t0:
        s = float(t0 + 0.5)
        while s < wp.min(t1, ts) and T > 0.004:
            p = o + d * s; a = s1(ash, p); b = s1(steam, p); z = P.o[2] + p[2] * P.h
            g = H[wp.clamp(int(p[0]), 0, n[0] - 1), wp.clamp(int(p[1]), 0, n[1] - 1)]
            if z < g:
                C = C + T * V3(0.004, 0.005, 0.007); T = 0.0
                break
            e = KA * a + KS * b
            if e > 1.0e-6:
                tr = wp.exp(-e * P.h); l = smp(L, (p - V3(0.5, 0.5, 0.5)) * 0.5)
                da = lf * l[0] + ld * l[1]; sk = la * l[2]
                C = C + T * (1.0 - tr) * (wp.cw_mul(ca, da * ma + sk) * (KA * a / e) + wp.cw_mul(cs, da * ms + sk) * (KS * b / e))
                T = T * tr
            s += 1.0
    bg = hz * wp.exp(-wp.abs(d[2]) * 7.0) + zn * (1.0 - wp.exp(-wp.abs(d[2]) * 7.0))
    if d[2] < 0.0: bg = bg * 0.12
    img[y, x] = C + T * bg

def preview(t, ash, steam, Hw, lit, KA=.10, KS=.055):
    P = Par(); P.o = V3(*O); P.h = dx; lf, ld, la = CH.smoke_light(t); e, tg, f = TL.camera(t)
    try:
        import skymodel as K
        az = int(math.degrees(math.atan2(tg[1] - e[1], tg[0] - e[0]))) % 360; hz = np.asarray(K.horizon(t))[(np.arange(-20, 21) + az) % 360].mean(0); zn = np.asarray(K.irradiance(t)) / math.pi
    except Exception as x: print("no sky model", x); hz = np.array([.05, .075, .12]); zn = hz * .3
    e = to_sim(e); tg = to_sim(tg); fw = unit(tg - e); rt = unit(np.cross(fw, [0, 0, 1])); up = np.cross(rt, fw); w, h = 720, 900
    img = wp.zeros((h, w), dtype=V3, device="cuda:0"); sy = 18 / f
    wp.launch(march, (h, w), [ash, steam, lit, Hw, P, KA, KS, V3(*CH.ASH_COL), V3(*CH.STEAM_COL), CH.ASH_MS, CH.STEAM_MS, V3(*lf), V3(*ld), V3(*la), V3(*hz), V3(*zn), V3(*e), V3(*fw), V3(*rt), V3(*up), sy * w / h, sy, w, h, img], device="cuda:0")
    im = img.numpy() * 1.5157; np.save(os.path.join(LIFE, "work", f"{o.tag}_last.npy"), im); im = im + .06 * np.clip(im.max(-1, keepdims=True) - 1, 0, 8); im = np.clip(1 - np.exp(-im * 1.15), 0, 1) ** (1 / 2.2)
    from PIL import Image
    fn = os.path.join(LIFE, "work", f"{o.tag}_{t:05.2f}.png"); Image.fromarray((im * 255).astype("u1")).save(fn); print("preview", fn, "ash max", float(cp.asarray(ash).max()), "light", lf.round(3), ld.round(4), la.round(4), flush=True)

if __name__ == "__main__":
    run()
    if WR: WR.close()
