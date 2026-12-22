"""What happens when in the eruption. numpy only; shared by the smoke sim, the Blender part and Lead's sea.
Film time t in s. "sim space" = film space turned so that +x points downwind (then the camera sits near +y)."""
import math, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); HERE = os.path.dirname(HERE) if os.path.basename(HERE) == "stage" else HERE; ROOT = os.path.dirname(HERE)
for p in (os.path.join(ROOT, "shared"), os.path.join(ROOT, "land"), HERE):
    if p not in sys.path: sys.path.insert(0, p)
import timeline as TL
WA = math.radians(TL.WIND_TO); CW, SW = math.cos(WA), math.sin(WA)

def to_world(p):
    p = np.asarray(p, float); return np.stack([p[..., 0] * CW - p[..., 1] * SW, p[..., 0] * SW + p[..., 1] * CW, p[..., 2]], -1)
def to_sim(p):
    p = np.asarray(p, float); return np.stack([p[..., 0] * CW + p[..., 1] * SW, -p[..., 0] * SW + p[..., 1] * CW, p[..., 2]], -1)
def unit(v):
    v = np.asarray(v, float); return v / np.linalg.norm(v)

# ---------------------------------------------------------------- strength and clocks
def power(t):      # strength of the eruption: 1 = frame 0
    return 1.0 - 0.95 * TL.smootherstep(2.3, 5.9, t)
def rate(t):       # simulated seconds per film second: real time, then a little faster while the land races
    return 1.0 + 1.6 * TL.smootherstep(2.4, 4.4, t)
_tt = np.arange(-60, 26, 1 / 240.); _r = rate(_tt); _ts = np.concatenate([[0], np.cumsum(.5 * (_r[1:] + _r[:-1])) / 240.]); _ts -= np.interp(0, _tt, _ts)
def simclock(t): return np.interp(t, _tt, _ts)
def filmclock(ts): return np.interp(ts, _ts, _tt)

try:
    import api as LAND
    LAND.meta(); HAVE = True
except Exception:
    HAVE = False
def stand_height(x, y, t):
    r = np.hypot(x, y); f = TL.smootherstep(2.4, 6.5, t); H = 45 + 855 * f; R = 260 + 1440 * f
    return H * (1 - r / R) - 25 * np.exp(-(r / 60) ** 2)
def ground(x, y, t):
    t = max(float(t), 0.0)
    return LAND.sample("height", x, y, t) if HAVE else stand_height(x, y, t)
_vt = np.linspace(0, 8, 41); _vz = None
def _tag():
    """changes when Land puts up another set of maps"""
    if not HAVE: return "stand"
    f = os.path.join(LAND.MAPS, LAND.meta()["layers"]["height"]["file"]); return f"{os.path.basename(f)[:-4]}_{int(os.path.getmtime(f))}_{int(os.path.getmtime(LAND.__file__))}"
def _cached(name, fn):
    f = os.path.join(HERE, "cache", f"{name}.npz"); tag = _tag()
    if os.path.exists(f):
        d = np.load(f)
        if str(d["tag"]) == tag: return [d[f"a{i}"] for i in range(len(d.files) - 1)]
    r = fn(); os.makedirs(os.path.dirname(f), exist_ok=True); np.savez(f, tag=tag, **{f"a{i}": a for i, a in enumerate(r)}); return r
def vent_z(t):
    global _vz
    if _vz is None: _vz = _cached("vent", _vent)[0]
    return np.interp(t, _vt, _vz)
def _vent():
    a = np.linspace(-14, 14, 5); X, Y = np.meshgrid(a, a); return [np.array([max(0.0, float(np.mean(ground(X, Y, q)))) for q in _vt])]

# ---------------------------------------------------------------- cock's-tail jets (sim space)
VA, VB, VC, VD = np.array([-185., -55, 0]), np.array([200., -45, 0]), np.array([-60., -150, 0]), np.array([110., 70, 0])
# time, vent, axis, half-spread deg, fingers, speed, size
HERO = [(-4.3, VA, (-.30, .22, 1), 24, 96, 142, 1.25), (-2.7, VB, (.36, .24, 1), 26, 104, 146, 1.25), (-1.35, VA, (-.62, .30, 1), 20, 60, 134, 1.1),
        (-5.2, VC, (-.02, -.1, 1), 15, 50, 155, 1.05), (-3.7, VB, (.78, .25, 1), 18, 60, 126, 1.05), (-0.75, VD, (.40, .25, 1), 26, 50, 96, .9),
        (0.35, VB, (.44, .1, 1), 20, 66, 140, 1.1), (0.95, VA, (-.36, .2, 1), 24, 80, 140, 1.15), (1.7, VC, (-.25, .0, 1), 18, 40, 140, 1.0),
        (2.2, VB, (.28, .22, 1), 21, 46, 118, .95), (3.0, VA, (-.4, .1, 1), 20, 32, 98, .8), (3.7, VB, (.35, .1, 1), 21, 24, 84, .7)]
def bursts(seed=7):
    rng = np.random.default_rng(seed); B = list(HERO); t = -34.0
    while t < -6.5:
        V = [VA, VB, VC][rng.integers(3)]
        B.append((t, V, (np.sign(V[0]) * rng.uniform(.1, .5), rng.uniform(-.2, .3), 1), rng.uniform(15, 24), int(rng.integers(26, 44)), rng.uniform(90, 125), rng.uniform(.8, 1.0))); t += rng.uniform(1.2, 2.6)
    return B
def clots(seed=7):
    """every tephra clot of every burst: start, velocity, time, size, ash share, drag"""
    rng = np.random.default_rng(seed + 1); P, Vv, T, S, K, D = [], [], [], [], [], []
    for (tb, vent, ax, spread, nf, sp, size) in bursts(seed):
        ax = unit(ax); e1 = unit(np.cross(ax, [0, 1, 0.01])); e2 = np.cross(ax, e1)
        for f in range(int(nf * 1.7)):
            th = math.radians(spread) * math.sqrt(rng.uniform(0, 1)) * 1.25; ph = rng.uniform(0, 2 * math.pi)
            d = ax * math.cos(th) + (e1 * math.cos(ph) + e2 * math.sin(ph)) * math.sin(th)
            v0 = sp * rng.uniform(.70, 1.04) * (1 - .25 * (th / math.radians(spread)) ** 2); big = float(np.clip(rng.lognormal(-.35, .45), .3, 1.5)); steam = rng.uniform() < .05; m = int(rng.integers(5, 10))
            for c in range(m):
                q = c / m; dd = unit(d + rng.normal(0, .020 + .03 * q, 3))
                P.append(vent + np.array([rng.normal(0, 17), rng.normal(0, 17), 4.])); Vv.append(dd * v0 * (1 - .66 * q) * rng.uniform(.95, 1.05)); T.append(tb + rng.uniform(0, .12) + .22 * q)
                S.append(size * big * (1 - .15 * q)); K.append(.25 if steam else rng.uniform(.88, 1.0)); D.append(.0016 / big ** .5 * rng.uniform(.8, 1.25))
    return [np.array(a, float) for a in (P, Vv, T, S, K, D)]

# ---------------------------------------------------------------- flying bombs (sim space), glowing, each with a smoke trail
def _bombs(n=230):
    r = np.random.default_rng(1883); T = np.sort(r.uniform(-24, 5.2, n)); keep = r.uniform(size=n) < power(T) ** .8; T = T[keep]; n = len(T)
    th = np.radians(np.abs(r.normal(0, 24, n)).clip(3, 58)); ph = r.uniform(0, 2 * np.pi, n); sp = r.uniform(80, 150, n) * (.55 + .45 * power(T))
    v = np.stack([np.sin(th) * np.cos(ph), np.sin(th) * np.sin(ph), np.cos(th)], 1) * sp[:, None]; R = r.lognormal(.35, .35, n).clip(.8, 3.2)
    return T, v, R
BT, BV, BR = _bombs()
def _bomb_paths():
    dt = 1 / 120.; tt = np.arange(-24, 9, dt); P = np.full((len(tt), len(BT), 3), np.nan, np.float32); hit = np.full(len(BT), np.nan); hp = np.zeros((len(BT), 3))
    p = np.zeros((len(BT), 3)); v = BV.copy(); on = np.zeros(len(BT), bool); done = on.copy(); w = np.array([TL.WIND_SPEED, 0, 0])
    for i, t in enumerate(tt):
        nb = (~on) & (BT <= t); on |= nb; p[nb] = [0, 0, float(vent_z(t)) + 10]
        a = on & ~done; h = dt * float(rate(t)); rel = v[a] - w
        v[a] += h * (np.array([0, 0, -9.81]) - (.0011 / BR[a, None]) * np.linalg.norm(rel, axis=1, keepdims=True) * rel); p[a] += v[a] * h
        if i % 6 == 0 and a.any():
            W = to_world(p); g = ground(W[:, 0], W[:, 1], round(max(t, 0) * 5) / 5); d = a & (v[:, 2] < 0) & (p[:, 2] < np.maximum(g, 0)); done |= d; hit[d] = t; hp[d] = p[d]
        P[i, a & ~done] = p[a & ~done]
    return tt, P, hit, hp
_BP = None
def bomb_paths():
    global _BP
    if _BP is None: _BP = _cached(f'bombs{len(BT)}', _bomb_paths)
    return _BP
def bombs(t):
    """positions (sim space), radius m, heat 0..1 of the bombs in the air at t"""
    tt, P, hit, hp = bomb_paths(); f = np.clip((t - tt[0]) * 120, 0, len(tt) - 1.001); i = int(f); u = f - i
    a = P[i] * (1 - u) + P[i + 1] * u; ok = np.isfinite(a[:, 0]); tau = simclock(t) - simclock(BT)
    return a[ok], BR[ok], np.exp(-tau[ok] / (3.2 * BR[ok] + 1.0)), np.where(ok)[0]

_LOBES = np.random.default_rng(79)
_lb = (_LOBES.normal(size=(len(BT), 7, 3)), _LOBES.uniform(size=(len(BT), 7, 2)), _LOBES.normal(size=(len(BT), 3)), _LOBES.uniform(size=(len(BT), 4)))
def clot_points(t, shutter=1 / 40., ns=8):
    """the bombs as they are drawn: small torn clots of several lobes that tumble, smeared along their flight -> positions (sim space), radius, heat"""
    tt, P, hit, hp = bomb_paths(); L, U, AX, Q = _lb; o = [[], [], []]; tau = simclock(t) - simclock(BT)
    big = Q[:, 0] < .06; r0 = np.where(big, 1.25 + .65 * Q[:, 1], np.exp(-.62 + .42 * AX[:, 0].clip(-1.6, 1.9)).clip(.28, 1.10))          # metres; one picture point is .68 m at 0 s
    h0 = np.exp(-tau / (2.0 + 3.4 * BR * (.5 + Q[:, 2]))); h0 = .05 + .80 * h0
    ax = AX / np.linalg.norm(AX, axis=1, keepdims=True); an = tau * (3 + 9 * Q[:, 3]); e = L * np.array([1.0, .62, .45]) * .50; c, s = np.cos(an)[:, None, None], np.sin(an)[:, None, None]; a = ax[:, None]
    e = e * c + np.cross(np.broadcast_to(a, e.shape), e) * s + a * (e * a).sum(-1, keepdims=True) * (1 - c); lr = .30 + .42 * U[..., 0]
    for j in range(ns):
        f = np.clip((t - shutter * j / (ns - 1) - tt[0]) * 120, 0, len(tt) - 1.001); i = int(f); u = f - i; p = P[i] * (1 - u) + P[i + 1] * u; ok = np.isfinite(p[:, 0]) & np.isfinite(P[min(int((t - tt[0]) * 120), len(tt) - 1)][:, 0]) & (h0 > .085)
        w = (r0 * TL.smootherstep(.085, .17, h0))[ok, None]; q = p[ok, None] + e[ok] * w[..., None]
        o[0].append(q.reshape(-1, 3)); o[1].append((w * lr[ok] * (1 - .45 * j / (ns - 1))).ravel()); o[2].append((h0[ok, None] * (.70 + .42 * U[ok][..., 1]) * (1 - .22 * j / (ns - 1))).ravel())
    return [np.concatenate(a).astype("f4") for a in o]

# ---------------------------------------------------------------- the lava fountain: every blob is a closed-form ballistic path
NG, PER, LIFE, NST = 10500, 26, 12.0, 4
NF = NG * PER
_tab = {}
def _table(n):
    if n not in _tab:
        if len(_tab) > 6: _tab.pop(next(iter(_tab)))
        r = np.random.default_rng(99000 + n); f = np.float32
        gob = (r.uniform(size=(NG, 4)).astype(f), r.normal(size=(NG, 4)).astype(f)); one = (r.normal(size=(NG, PER, 3)).astype(f), np.exp(r.normal(-1.20, .52, (NG, PER))).clip(.12, 1.35).astype(f), r.uniform(size=(NG, PER)).astype(f))
        _tab[n] = gob + one
    return _tab[n]
_phase = np.random.default_rng(5).uniform(0, LIFE, NG).astype("f4")
def _wob(x, s):   # smooth noise of time
    return np.sin(x * 1.31 + s) * .5 + np.sin(x * 2.87 + 2.1 * s + 1) * .3 + np.sin(x * 6.1 + 3.7 * s + 2) * .2
def fountain(t):
    """positions (sim space), radius m, heat 0..1 of every blob in the air"""
    ts = float(simclock(t)); n = np.floor((ts - _phase) / LIFE).astype(int); tl = _phase + n * LIFE; tf = filmclock(tl); pw = power(tf); out = [[], [], []]; zg = float(vent_z(t)); near = side_tint(t); ns = 8 if near > .01 else NST; wild = np.random.default_rng(3).normal(size=(ns, 3, 3)).astype('f4') * .21          # near the camera every drop is a torn clot, not a ball
    for m in np.unique(n):
        s = n == m; u, g, v1, R, w1 = [a[s] for a in _table(int(m))]; x = tl[s]; p = pw[s]; tau = (ts - x).astype("f4")
        pulse = 1 + .17 * _wob(x * 2.2, 1.0) + .10 * _wob(x * 6.5, 4.0); v0 = 84 * p ** .55 * pulse * (.26 + .74 * u[:, 0] ** .6)
        ax, ay = .11 * _wob(x * 1.7, 2.0) - .03, .09 * _wob(x * 1.5, 7.0) + .03; far = u[:, 1] < .07; core = (u[:, 1] > .54).astype('f4')         # the core: a narrow, hot jet that whips about, inside a wider curtain
        whip = core * (.35 + .65 * u[:, 0]); ax = ax + whip * (.035 * _wob(x * 5.2, 1.3) + .020 * _wob(x * 13., 6.0)); ay = ay + whip * .035 * _wob(x * 4.7, 3.9); v0 = v0 * (1 + .10 * core)
        wide = np.where(far, .24, .068 - .046 * core) * (1 + .6 * (1 - u[:, 0])); d = np.stack([ax + wide * g[:, 0], ay + wide * g[:, 1], np.ones(len(x))], 1); d /= np.linalg.norm(d, axis=1, keepdims=True)
        V = (d * v0[:, None])[:, None] + v1 * (np.where(far, 4.5, 2.7 - 1.5 * core) + (.035 - .018 * core) * v0)[:, None, None]                        # the gob tears apart as it flies
        k = (.085 / R ** .7)[..., None]; w = np.array([TL.WIND_SPEED * 1.2, 0, 0], "f4"); gz = np.array([0, 0, 9.81], "f4") / k; src = np.stack([g[:, 2] * 6 + 8 * _wob(x * .9, 3), u[:, 2] * 12 - 6, vent_z(tf[s]) + 3], 1)[:, None]
        heat = np.exp(-tau[:, None] / ((2.3 + 6.5 * R) * (1 + .8 * core[:, None]))) * (.80 + .20 * w1); rad = np.where((u[:, 3] < .05 + .95 * p ** .8)[:, None], R * (.70 + .32 * core[:, None]), 0)
        rad = rad * (1 - near * (.10 + .34 * np.clip((rad - .35) / .7, 0, 1)))
        for j in range(ns):
            f = j / (ns - 1); q = (tau - f * .114)[:, None, None]; e = (1 - np.exp(-k * q)) / k; P = src + w * q + (V - w + gz) * e - gz * q
            if near > .01: P = P + (near * rad)[..., None] * (v1.clip(-1.8, 1.8) @ wild[j])
            rr = np.hypot(P[..., 0], P[..., 1]); ok = (rad > 0) & (heat > .02) & (P[..., 2] > zg * np.clip(1 - rr / 420., 0, 1) - 2) & (q[..., 0] > 0)
            out[0].append(P[ok]); lum = 1 + near * .16 * np.sin(2.4 * j + 17 * R); out[1].append((rad * (1 - .48 * f) * (1 - near * .22 * (.5 + .5 * np.sin(1.9 * j + 23 * R))))[ok]); out[2].append((heat * lum)[ok])
    return np.concatenate(out[0]).astype("f4"), np.concatenate(out[1]).astype("f4"), np.concatenate(out[2]).astype("f4")

# ---------------------------------------------------------------- light
def flicker(t):
    return 1 + .10 * _wob(t * 5.0, .4) + .05 * _wob(t * 13.0, 2.4)
def fire(t):
    """relative strength of the light the fountain throws (before timeline.glow)"""
    return float(power(t) ** 1.3 * flicker(t))

def fire_lights(t):
    """the lamps that stand for the fountain and the two glowing jet throats: places (sim space), share of FIRE_W, radius"""
    p = float(power(t)); z = float(vent_z(t)); q = .25 + .75 * p ** .9
    return np.array([[0, 25, z + 40 * q], [0, 25, z + 120 * q], [0, 25, z + 225 * q], [VA[0] * .92, VA[1] + 42, z + 55 * q], [VB[0] * .92, VB[1] + 42, z + 55 * q]]), np.array([.26, .36, .38, .14, .14]), np.array([26., 30, 30, 22, 22])
FIRE_W = 1.05e7                       # watts of all of them at full power
FIRE_COL = (1.0, .30, .05)            # lamps on sea and rock
SMOKE_FIRE = (.42, .160, .026)         # the same fire as the smoke shows it (matched by eye through the film's tone curve)

ASH_COL, STEAM_COL = (.30, .25, .215), (.97, .975, .98)      # what smoke gives back of the light
ASH_MS, STEAM_MS = 2.2, 1.4                                  # light that bounces about inside: counted here, not traced
def side_tint(t):
    """1 while the camera is close to the fountain: weak fire light in the smoke is redder and darker than strong light. 0 = the plain colour (from 3.6 s on)"""
    return float(1 - TL.smootherstep(2.6, 3.6, t))
def smoke_light(t):
    """colours that multiply the stored light in the smoke: fire (lf_fire), sun and dawn glow (lf_sun), open sky (lf_sky)"""
    f = np.array(SMOKE_FIRE) * FIRE_W / (16 * np.pi ** 2 * 1e4) * fire(t) * TL.glow(t); S = TL.sun(t); d = np.array(S["color"]) * S["strength"] / (4 * np.pi)
    try:
        q = os.path.join(ROOT, "lead"); q in sys.path or sys.path.append(q)
        import skymodel as K
        h = np.asarray(K.horizon(t), float); i = (np.arange(-35, 36) + int(S["azimuth"])) % 360; d = d + h[i].mean(0) * .09; a = (.55 * np.asarray(K.irradiance(t), float) / np.pi + .45 * h.mean(0)) * 1.4
    except Exception: a = np.array([.02, .035, .07])
    return f, d, a

# ---------------------------------------------------------------- lightning
# start s, moments of the strokes after it, main channel x0 z0 x1 z1 (sim space, m), seed, strength. The sound follows these times.
FLASH = [(-0.012, (0, .055, .13), (62, 612, 142, 402), 11, 1.0), (0.55, (0, .07), (98, 575, 32, 425), 23, .7), (1.02, (0, .05, .12, .20), (10, 560, 150, 420), 31, .9),
         (1.78, (0, .06), (130, 700, 60, 530), 47, .75), (2.45, (0, .05, .16), (60, 620, 190, 520), 59, .8), (3.25, (0, .06), (90, 860, 190, 700), 61, .5)]
# two short sparks elsewhere in the cloud with every flash: x0 z0 x1 z1, moments, strength
SPARK = [(((22, 648, 50, 566), (-.004, .075), .80), ((236, 322, 196, 283), (.004, .10), .42)), (((140, 645, 104, 592), (.03,), .5), ((262, 602, 308, 566), (.06,), .4)),
         (((255, 600, 300, 545), (.05, .16), .5), ((34, 474, 2, 428), (.12,), .4)), (((225, 560, 262, 505), (.035,), .5), ((250, 762, 206, 722), (.06,), .4)),
         (((62, 484, 26, 432), (.05,), .5), ((250, 640, 300, 600), (.10, .16), .45)), (((112, 642, 76, 592), (.04,), .5), ((250, 800, 290, 760), (.07,), .4))]
def _pulse(d):
    """one stroke: a flash of about one frame, then a weak current that dies away"""
    return 0.0 if d < 0 else .84 * math.exp(-d / .017) + .16 * math.exp(-d / .045)
def flash(t):
    """[(index, (main channel, its branches, first spark, second spark))] of the flashes alight at t. The first stroke lights the branches, later ones run down the main channel only."""
    L = []
    for i, (t0, st, _, _, s) in enumerate(FLASH):
        if not -.02 < t - t0 < st[-1] + .20: continue
        k = [1.0] + [(.80, .55, .72, .5)[(i + q) % 4] for q in range(1, len(st))]
        m = s * sum(a * _pulse(t - t0 - q) for a, q in zip(k, st)); b = s * sum(a * (1 if n == 0 else .22) * _pulse(t - t0 - q) for n, (a, q) in enumerate(zip(k, st)))
        e = [s * w * sum(_pulse(t - t0 - q) for q in ts) for _, ts, w in SPARK[i]]
        if max(m, *e) > .012: L.append((i, (m, b, *e)))
    return L
