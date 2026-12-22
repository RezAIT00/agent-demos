"""ALL motion of LIFE as plain numpy, no bpy. Pure functions of time, seeded. build.py bakes what this returns. Metres, seconds, t = (frame-1)/30.
Rotations are 3x3 arrays, columns = local X, Y (forward / leaf tip), Z (up / leaf upper face) in world space."""
import os, sys, json, math, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from splines import CubicSpline, PchipInterpolator
HERE = os.path.dirname(os.path.abspath(__file__)); R_ = os.path.dirname(os.path.dirname(HERE)); sys.path[:0] = [R_ + "/core", HERE]
import wind, ground, layout as L, eye
TAU = 2 * math.pi
def ss(a, b, x): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def rx(a): c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def ry(a): c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rz(a): c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def raxis(u, a): u = np.asarray(u, float); u = u / np.linalg.norm(u); K = np.array([[0, -u[2], u[1]], [u[2], 0, -u[0]], [-u[1], u[0], 0]]); return np.eye(3) + math.sin(a) * K + (1 - math.cos(a)) * K @ K
def look(d, up=(0, 0, 1)): y = np.asarray(d, float); y = y / np.linalg.norm(y); x = np.cross(y, up); x /= np.linalg.norm(x); return np.stack([x, y, np.cross(x, y)], 1)
def noise(rng, T, hz, amp, n=5):
    """smooth pseudo random signal around frequency hz"""
    T = np.asarray(T, float); o = 0
    for _ in range(n): o = o + np.sin(TAU * hz * rng.uniform(.45, 1.6) * T + rng.uniform(0, TAU))
    return o * amp / math.sqrt(n / 2)
# ---------------- fixed points. Neighbours' numbers, updated from their status files
P = dict(bath_a=(2.10, 10.52, .62), bath_b=(2.48, 10.72, .62), fence_b=(3.05, 17.02, 1.64), tree_a=(-3.5, 8.544, 4.585), wire=(2.9, 17.85, 5.62), wire_dir=(-1, .017, 0), swarm=(-5.9, 11.2, 1.55), bees=[])
try: P.update({k: v for k, v in json.load(open(HERE + "/points.json")).items() if k != "note"})
except FileNotFoundError: pass
try:                                                    # TREES' own points, resting pose, and how the wind moves them (anchor.py)
    TP = json.load(open(R_ + "/work/TREES/points.json")); top = lambda q: [q["point"][0], q["point"][1], q["point"][2] + q["radius"] * .9]; P["tree_a"] = top(TP["perch"]); P["hop0"], P["hop1"] = top(TP["hop_from"]), top(TP["hop_to"]); P["thread"] = TP["spider_thread"]; P["loose"] = TP["loose_leaf_release"]
except (FileNotFoundError, KeyError) as x: print("TREES points missing:", x)
try: AN = dict(np.load(HERE + "/anchors.npz"))
except FileNotFoundError: AN = {}
try:                                                    # twigs he can really see, chosen by los.py / pick.py, tracked by anchor.py
    PJ = json.load(open(HERE + "/perches.json")); tp = lambda q: [q["rest"][0], q["rest"][1], q["rest"][2] + q.get("lift", 0)]; P["tree_a"], P["hop0"], P["hop1"] = tp(PJ["perch"]), tp(PJ["hop_from"]), tp(PJ["hop_to"])
except FileNotFoundError: pass
def off(k, t):
    """offset of an anchor point at time t"""
    if k not in AN: return np.zeros(3)
    f = np.clip(1 + 30 * t, 1, 1799.99); i = int(f); return AN[k][i] * (1 - f + i) + AN[k][i + 1] * (f - i)
TW = json.load(open(HERE + "/twigs.json")); EV = json.load(open(R_ + "/core/events.json")); BS = EV["beats_s"]
# ---------------- birds
class Perch:
    """a small bird sitting: quick head saccades, little turning hops, drinking"""
    def __init__(s, pos, t0, t1, yaw, seed, drink=(), hops=True, alert=(), turns=(), anchor=None):
        r = np.random.default_rng(seed); s.p, s.t0, s.t1 = np.array(pos, float), t0, t1; s.drink = drink; s.an = anchor; t = t0; s.head = [(t0 - 9, 0, 0, 0)]; s.body = [(t0 - 9, yaw)]; cur = 0
        while t < t1:
            y = np.clip(r.normal(0, 55), -115, 115)
            if abs(y - cur) < 22: y = cur + 35 * r.choice([-1, 1])
            s.head.append((t, y, r.uniform(-14, 18), r.normal(0, 7))); cur = y; t += .16 + r.exponential(.55)
        for a, y in alert: s.head = [h for h in s.head if not a - .05 < h[0] < a + .9] + [(a, y, 12, 0)]
        s.head.sort(); t = t0 + r.uniform(.8, 2)
        for q in (*drink, *(d + 1.7 for d in drink)): turns = (*turns, (q - .38, yaw + r.uniform(-8, 8)))
        busy = lambda t: any(d - .7 < t < d + 1.9 for d in drink) or any(abs(t - q[0]) < .5 for q in turns) or (len(turns) and t > max(q[0] for q in turns) and t1 - t < 1.2)
        while hops and t < t1 - .8:
            if not busy(t): s.body.append((t, s.body[-1][1] + r.choice([-1, 1]) * r.uniform(22, 60) - .3 * (s.body[-1][1] - yaw)))
            t += r.uniform(1.6, 5)
        s.body = sorted(s.body + [q for q in turns if t0 <= q[0] < t1])
    def at(s, t):
        """-> pos, body yaw deg, body pitch deg (- = bill down), head (yaw, pitch, roll) deg relative to the body"""
        i = max(k for k, h in enumerate(s.head) if h[0] <= t); a = s.head[max(0, i - 1)]; b = s.head[i]; k = float(ss(0, .075, t - b[0])); hd = [a[j] * (1 - k) + b[j] * k for j in (1, 2, 3)]
        i = max(k for k, h in enumerate(s.body) if h[0] <= t); a = s.body[max(0, i - 1)]; b = s.body[i]; u = np.clip((t - b[0]) / .13, 0, 1); yw = a[1] + (b[1] - a[1]) * float(ss(0, 1, u)); p = s.p + [0, 0, .016 * 4 * u * (1 - u) if i else 0] + (off(s.an, t) if s.an else 0)
        pit = 1.2 * math.sin(TAU * .9 * t)
        for d in s.drink:
            dn, up = float(ss(d, d + .16, t) - ss(d + .50, d + .66, t)), float(ss(d + .55, d + .72, t) - ss(d + 1.35, d + 1.6, t)); pit += -50 * dn + 9 * up; m = 1 - max(dn, up); hd = [hd[0] * m, hd[1] * m - 34 * dn + 26 * up, hd[2] * m]
        cr = float(ss(s.t1 - .11, s.t1 - .03, t)); return p - [0, 0, .008 * cr], yw, pit - 14 * cr, hd              # crouch before the jump
class Flight:
    """bounding flight through way points [(t, x, y, z), ...]. hz = wingbeat. bound = share of time with wings shut"""
    def __init__(s, way, seed, hz=17.0, bound=.0, jump=(0, 0, 0), arrive=None, amp=52, flare=True, glide=()):
        r = np.random.default_rng(seed); w = np.array(way, float); s.t0, s.t1 = w[0, 0], w[-1, 0]; s.w = w; s.hz, s.amp, s.flare, s.glide = hz, amp, flare, glide
        s.sp = CubicSpline(w[:, 0], w[:, 1:], bc_type=((1, np.array(jump, float)) if any(jump) else "natural", (1, np.array(arrive, float)) if arrive is not None else "natural")); s.b = []; t = s.t0 + .55
        while bound and t < s.t1 - .5: d = r.uniform(.09, .16); s.b.append((t, t + d)); t += d + r.uniform(.12, .26)
        s.r = r.uniform(0, 1)
    def fold(s, t): return max([0.0] + [float(ss(a, a + .03, t) - ss(b - .02, b + .01, t)) for a, b in s.b])
    def at(s, t):
        """-> pos, R, wings (arm flap, arm sweep, hand flap, hand sweep) radians, head pitch comp"""
        p = s.sp(t); v = s.sp(t, 1); a = s.sp(t, 2); sp = max(.3, np.linalg.norm(v)); f = s.fold(t); T = s.t1 - s.t0
        for x0, x1 in s.b: p = p + [0, 0, .035 * math.sin(math.pi * np.clip((t - x0) / (x1 - x0), 0, 1)) ** 2]
        slow = 1 - ss(2, 6, sp); d = v / sp; d = np.array([d[0], d[1], d[2] * .55]); R = look(d); side = np.cross(d, [0, 0, 1]); bank = np.clip(float(a @ side) / 9.8, -1.0, 1.0)
        ld = float(ss(s.t1 - .30, s.t1 - .06, t)) if s.flare else 0; R = R @ ry(bank * .8) @ rx(math.radians(10 + 34 * slow * (1 if s.flare else .3) + 26 * ld))
        g = max([0.0] + [float(ss(x0, x0 + .2, t) - ss(x1 - .2, x1, t)) for x0, x1 in s.glide]); ph = TAU * (s.hz * (t - s.t0) + s.r); up = math.sin(ph); vel = math.cos(ph); amp = math.radians(s.amp * (1 + .3 * slow)) * (1 - g)
        w = [math.radians(10) + amp * up, -.16 * max(0, vel), math.radians(-8 * up * (1 - g) + 6 * g) - .12 * vel * (1 - g), -(.75 * max(0, vel) * (1 - g))]
        if f: q = [math.radians(8), -1.15, 0, -1.75]; w = [x * (1 - f) + y * f for x, y in zip(w, q)]
        return p, R, w, math.radians(8 + 22 * slow)
def ground_z(x, y): return float(ground.z(x, y))
def V(*a): return np.array(a, float)
def birds():
    """finches: list of dict(name, segs=[Perch | Flight ...]) back to back; None = not in the picture"""
    t_flush = BS["step_down"] + .72; a, b, f, ta, hop = V(*P["bath_a"]), V(*P["bath_b"]), V(*P["fence_b"]), V(*P["tree_a"]), EV["bird"]["keys"]; bang = BS["noise_next_door"]
    A1 = Flight([(t_flush, *a), (t_flush + .26, *(a + [-.32, -.06, .50])), (t_flush + .90, *(a + [-1.45, -.42, 2.10])), (t_flush + 1.62, *(ta + [1.15, -.24, -1.05])), (t_flush + 2.25, *(ta + off("perch", t_flush + 2.25)))], 3, 18, 0, (-1.0, 0, 1.9), (-.8, .1, 1.1))
    B1 = Flight([(t_flush + .17, *b), (t_flush + .40, *(b + [.10, .42, .40])), (t_flush + .85, *(f * .5 + b * .5 + [.45, -.2, .75])), (t_flush + 1.38, *f)], 5, 17, 0, (.2, 1.0, 1.8), (-.2, .8, .8))
    k = [np.array(q[1:]) for q in hop]; h0 = hop[0][0]; h3 = h0 + .57; u0 = V(*P.get("hop0", k[0])); u3 = V(*P.get("hop1", k[3])); c0, c3 = u0 + off("hop_from", h0), u3 + off("hop_to", h3); k = [c0, c0 * .68 + c3 * .32 + V(.05, -.03, .13), c0 * .25 + c3 * .75 + V(.04, -.05, .10), c3]; h4 = h3 + 2.0; gg = u3 + off("hop_to", h4)
    H = Flight([(h0, *k[0]), (h0 + .17, *k[1]), (h0 + .37, *k[2]), (h3, *k[3])], 7, 18, 0, (.4, .4, 1.3), (.1, .5, .5), 48)
    G = Flight([(h4, *gg), (h4 + .30, *(k[3] + [.7, .5, .05])), (h4 + 1.15, *(k[3] + [5.4, 3.4, .5])), (h4 + 3.25, *(k[3] + [20, 11, 4])), (h4 + 5.25, *(k[3] + [36, 20, 7]))], 9, 15, .3, (1.2, .8, -.6), None, 46, False)
    e0 = bang + .34; E = Flight([(e0, *f), (e0 + .25, *(f + [.35, .30, .42])), (e0 + .9, *(f + [3.0, 2.4, 1.7])), (e0 + 2.2, *(f + [11.5, 8.0, 3.6])), (e0 + 4.5, *(f + [28, 19, 6]))], 11, 17, .3, (.8, .7, 2.0), None, 48, False)
    r1 = BS["last_turn_start"] + 1.75; Z = Flight([(r1 - 2.2, 12, 19, 5.5), (r1 - 1.0, 5.6, 14.6, 2.7), (r1 - .35, *(a + [.75, .85, .18])), (r1, *a)], 13, 16, .25, (-5, -3.4, -1.5), (-.5, -.6, .5))
    return [dict(name="finch_a", segs=[Perch(a, -1, t_flush, -70, 21, drink=(1.9, 5.6, 8.3, 12.35), turns=((t_flush - .42, 62),)), A1, Perch(ta, A1.t1, 20.0, 150, 22, hops=False, anchor="perch"), Perch(u0, 20.0, h0, -107, 23, hops=False, anchor="hop_from"), H, Perch(u3, h3, G.t0, 28, 24, hops=False, anchor="hop_to", turns=((h3 + .62, 208), (h4 - .3, 290))), G]),
            dict(name="finch_b", segs=[Perch(b, -1, B1.t0, 130, 31, drink=(3.3, 7.2, 13.2), alert=((t_flush - .55, 60),), turns=((t_flush - .16, -12),)), B1, Perch(f, B1.t1, E.t0, 165, 32, alert=((bang + .06, -70),), turns=((bang + .17, 290),)), E, None, Z, Perch(a, r1, 61, -70, 33, drink=(r1 + 1.0,), turns=((r1, 140), (r1 + .35, -62)))]),
            dict(name="finch_wire", segs=[Perch(P["wire"], -1, 61, 172, 41, hops=False, alert=((bang + .1, -60),))])]
def crows():
    """three American crows, 11 m/s, 4.4 beats/s with short glides, about 55 m up; loose line, each with its own rhythm"""
    out = []; d = np.array([-.80, .60, 0]); d /= np.linalg.norm(d); tm = 28.6; c = np.array([-1.4, 7.5, 0]) + 47 * np.array([-math.sin(math.radians(4)), math.cos(math.radians(4)), 0]) + [0, 0, 56]; side = np.array([d[1], -d[0], 0])
    for i, (al, sd, h, hz, gl) in enumerate(((0, 0, 0, 4.35, (26.0, 27.1)), (-7.5, 4.2, 1.6, 4.6, (29.3, 30.2)), (-19, -3.0, -1.2, 4.25, (24.3, 25.3)))):
        way = [(t, *(c + d * (11.0 * (t - tm) + al) + side * (sd + .5 * math.sin(t * .7 + i)) + [0, 0, h + .35 * math.sin(t * .9 + 2 * i)])) for t in np.arange(20, 38.1, 1.0)]; out.append(dict(name=f"crow_{i}", fl=Flight(way, 60 + i, hz, 0, amp=33, flare=False, glide=(gl,))))
    return out
# ---------------- leaves
LZ = dict(gaze=.93, first=1.08, g1=.8, g2=1.0, g3=.88, p1=1.15, p2=.97)          # leaf sizes
def leaf_fall(key, t0, seed, tumble=False, path=None, drift=.5):
    """-> dict(T, pos, R). hangs by its stalk from a real twig (twigs.json) and trembles until t0, falls with drag, flutter or tumble, lands and stays"""
    tw0 = V(*TW["leaf_" + key]); arm = V(0, .116 * LZ[key], 0); p0 = tw0
    r = np.random.default_rng(seed); tf = (path[0][0] - 1) / 30 if path is not None else t0; T = np.r_[np.arange(0, tf - .1, 1 / 30), np.arange(tf - .1, tf + 8, 1 / 120), np.arange(tf + 8, 60.02, 1 / 30)]; T = T[np.r_[True, np.diff(T) > 1e-6]]; DT = np.r_[1 / 30, np.diff(T)]; n = len(T); pos = np.zeros((n, 3)); Rm = np.zeros((n, 3, 3)); az, wa, wph = r.uniform(0, TAU), r.uniform(.9, 1.25), r.uniform(0, TAU); per = r.uniform(.85, 1.15); spin = r.choice([-1, 1]) * r.uniform(.5, 1.5); tw = r.choice([-1, 1]) * TAU * r.uniform(2.2, 3.1)
    hang = rz(az) @ rx(math.radians(-62)) @ ry(r.uniform(-.4, .4)); land = None; q = p0.copy(); gap = np.zeros(3); fin = rz(r.uniform(0, TAU)) @ rx(r.uniform(-.38, .38)) @ ry(r.uniform(-.38, .38)); v = np.zeros(3); sw = .115 if not tumble else .035; Rl = pl = None
    if path is not None: pa = np.array(path, float); PT = (pa[:, 0] - 1) / 30; ps = CubicSpline(PT, pa[:, 1:]); base = CubicSpline(PT[[0, 6, 12, 18, 24, 33]], np.stack([np.convolve(np.pad(pa[:, j], 6, mode="reflect", reflect_type="odd"), np.ones(13) / 13, "valid")[[0, 6, 12, 18, 24, 33]] for j in (1, 2, 3)], 1)); t0 = PT[0]; p0 = pa[0, 1:]; hang = look(p0 - tw0)
    for i, t in enumerate(T):
        if t < t0: s = float(wind.at(t, p0[0], p0[1])); Rm[i] = raxis((.34, .94, 0), .75 * s ** 1.6) @ hang @ rx(.34 * s * math.sin(TAU * 4.3 * t + wph)) @ ry(.42 * s * math.sin(TAU * 5.1 * t)); pos[i] = q = tw0 + off("leaf_" + key, t) + Rm[i] @ arm; gap = q - p0; continue
        u = t - t0
        if land is None:
            ph = TAU * u / per + wph; axis = np.array([math.cos(az + spin * u * .35), math.sin(az + spin * u * .35), 0])
            if path is not None and t <= PT[-1]:
                p = ps(t) + gap * (1 - float(ss(0, .4, u))); dv = ps(t) - base(t); dv[2] = 0; m = np.linalg.norm(dv); tl = np.clip(m / .13, 0, 1.1) * .85; ax = np.cross([0, 0, 1], dv) / m if m > 1e-4 else V(1, 0, 0); R = raxis(ax, -tl) @ rz(az + spin * u) @ rx(.10 * math.sin(7.7 * u)) @ ry(.16 * math.sin(6.1 * u + 1))     # rocks like a cradle: the outer edge is high
            else:
                wv = np.array([*wind.vec(t, q[0], q[1]), 0]); wv = wv / max(1e-6, np.linalg.norm(wv)) * wind.speed(t, q[0], q[1], max(q[2], .1)) * drift; vt = np.array([wv[0], wv[1], -wa * (1.25 if tumble else 1.08) * (1 - .34 * math.cos(2 * ph) * (not tumble))]); v += (vt - v) * (1 - math.exp(-DT[i] / .16)); q = q + v * DT[i]; q[0] = min(q[0], 7.80); amp = sw * float(ss(0, .8, u)); p = q + axis * amp * math.sin(ph)
                if tumble: R = rz(az + .8 * spin * u) @ rx(tw * u * float(ss(0, .5, u))) @ ry(.25 * math.sin(3.1 * u))
                else: R = raxis(np.cross([0, 0, 1], axis), -.80 * float(ss(0, .8, u)) * math.sin(ph)) @ rz(az + spin * u) @ rx(.12 * math.sin(7.7 * u)) @ ry(.18 * math.sin(6.1 * u + 1))
            k = float(ss(0, .25, u)); pos[i] = p; U, _, W = np.linalg.svd(R * k + (hang if i == 0 else Rm[i - 1]) * (1 - k)); Rm[i] = U @ W; g = ground_z(p[0], p[1]) if p[1] > 3.6 else L.PATIO["z"]; top = g + (.055 if p[1] > 3.6 else .006)
            if p[2] <= top + .02 or (path is not None and t >= PT[-1] - 1 / 240): land = t; pl = np.array([p[0], p[1], top]); Rl = Rm[i].copy(); fin = fin if (fin[:, 2] @ Rl[:, 2]) > 0 else fin @ ry(math.pi)
        else:
            w = t - land; k = float(ss(0, .16, w)); U, _, W = np.linalg.svd(Rl * (1 - k) + fin * k); wob = .10 * math.exp(-w * 6) * math.sin(w * 26); s = float(wind.at(t, pl[0], pl[1])); Rm[i] = raxis((.34, .94, 0), wob + .05 * max(0, s - .3) * math.sin(TAU * 3.7 * t)) @ (U @ W); e = math.exp(-DT[i] / .04); pos[i] = pos[i - 1] * e + pl * (1 - e)
    return dict(T=T, pos=pos, R=Rm, t0=t0, land=land, end=pl)
def leaf_skitter(p0, seed, runs):
    """dry leaf on the patio: scrapes and flips along when the gust is on it. runs = [(t0, t1, distance)]"""
    r = np.random.default_rng(seed); T = np.arange(0, 60.01, 1 / 60); n = len(T); s = np.zeros(n); z = np.zeros(n); yaw = np.full(n, r.uniform(0, TAU)); flip = np.zeros(n); tilt = np.zeros(n)
    for a, b, dist in runs:
        st = np.sort(np.r_[a, r.uniform(a, b, 3)]); w = r.dirichlet([2] * 4) * dist
        for t0, d in zip(st, w): D = .16 + .28 * d / .5; e = ss(t0, t0 + D, T); h = np.sin(np.pi * np.clip((T - t0) / D, 0, 1)); s += d * (1 - (1 - np.clip((T - t0) / D, 0, 1)) ** 2); z += .030 * h * r.uniform(.3, 1); tilt += r.uniform(.4, 1.0) * h; yaw += e * r.normal(0, .9); flip += e * math.pi * (r.random() < .3)
    lift = .05 * np.array([max(0, float(wind.at(t, *p0[:2])) - .25) * math.sin(TAU * 5.3 * t) for t in T]); d = np.array([.94, -.34, 0]); pos = np.array(p0) + d * s[:, None] + np.stack([0 * z, 0 * z, z + .001], 1); c = np.cross([0, 0, 1], d); return dict(T=T, pos=pos, R=np.stack([raxis(c, tl + l + .10) @ rz(y) @ ry(f) for tl, l, y, f in zip(tilt, lift, yaw, flip)]), t0=runs[0][0], land=runs[-1][1], end=pos[-1])
def leaves():
    """release times found with leafsearch.py: each is on screen 1-2 s"""
    return dict(gaze=leaf_fall("gaze", 0, 101, path=EV["falling_leaf"]), first=leaf_fall("first", 17.05, 102), g1=leaf_fall("g1", 27.3, 113, True), g2=leaf_fall("g2", 25.9, 111), g3=leaf_fall("g3", 28.3, 112),
                p1=leaf_skitter((-1.15, 2.35, L.PATIO["z"]), 111, [(27.0, 28.6, .5), (42.1, 43.4, .75), (45.9, 46.3, .12)]), p2=leaf_skitter((.55, 3.05, L.PATIO["z"]), 112, [(27.6, 28.4, .3), (42.5, 43.8, .5)]))
# ---------------- butterfly: Pieris rapae. 2.4 m/s cruise, 11.8 beats/s (measured 3-D tracks), short glides, zig-zag
def butterfly():
    r = np.random.default_rng(77); W = P.get("butterfly") or [(12, -7.2, 9.0, .5), (14.6, -6.6, 11.6, .75), (16.6, -4.9, 12.6, .7), (18.6, -5.6, 9.6, .8), (20.6, -6.0, 8.0, .7), (21.8, -4.6, 8.6, .75), (22.7, -2.6, 9.3, .95), (23.6, -.6, 10.3, 1.0), (25, 1.8, 11.4, .8), (28, 3.0, 12.6, .7), (31, 1.8, 13.4, .8), (34.6, 1.0, 13.0, .7), (36.3, 1.9, 12.1, 1.0), (37.6, 4.0, 11.4, 1.35), (39, 6.2, 11.6, 1.6), (41, 7.4, 13.6, 1.5), (46, 6.6, 15.4, 1.0), (52, 3.0, 13.0, .8), (57.4, .9, 10.6, .6), (60.2, -1.0, 9.6, .75)]
    w = np.array(W, float); T = np.arange(12, 60.01, 1 / 240); sp = CubicSpline(w[:, 0], w[:, 1:]); p = sp(T); p[:, 0] += noise(r, T, .75, .16) + noise(r, T, 1.9, .045); p[:, 1] += noise(r, T, .7, .16) + noise(r, T, 1.7, .045); p[:, 2] += noise(r, T, .9, .12) + noise(r, T, 2.1, .045)
    gl = np.zeros(len(T)); t = 12.5
    while t < 60: d = r.uniform(.15, .38); gl = np.maximum(gl, ss(t, t + .05, T) - ss(t + d, t + d + .05, T)); t += d + r.uniform(.5, 1.6)
    ph = TAU * np.cumsum(11.8 + noise(r, T, .8, .9)) / 240; p[:, 2] += -.011 * np.cos(ph) * (1 - gl); p[:, 2] = np.maximum(p[:, 2], [ground_z(x, y) + .16 for x, y in p[:, :2]]); v = np.gradient(p, T, axis=0); v = np.stack([np.convolve(v[:, j], np.ones(25) / 25, "same") for j in range(3)], 1); flap = np.radians(18 + 62 * np.sin(ph)) * (1 - gl) + np.radians(27) * gl; R = []
    for i in range(len(T)): d = v[i] / max(.2, np.linalg.norm(v[i])); R.append(look([d[0], d[1], d[2] * .4]) @ rx(math.radians(14) + .22 * math.cos(ph[i]) * (1 - gl[i])))
    return dict(T=T, pos=p, R=np.array(R), flap=flap, speed=np.linalg.norm(v, axis=1))
# ---------------- bees and hoverflies: hover, dart, visit
def hover(centres, seed, t0, t1, bee=False):
    r = np.random.default_rng(seed); T = np.arange(t0, t1 + .001, 1 / 60); c = np.array(centres, float); k = [(t0 - 2, *(c[r.integers(len(c))] + r.normal(0, .09, 3) + [0, 0, .06]))]; t = t0
    while t < t1 + 1:
        f = c[r.integers(len(c))]; stay = r.uniform(.8, 2.4) if bee else r.uniform(.5, 1.7); q = f + (r.normal(0, .012, 3) + [0, 0, .012] if bee and r.random() < .7 else r.normal(0, .07, 3) + [0, -.05, .07]); d = max(.09, np.linalg.norm(q - np.array(k[-1][1:])) / r.uniform(.7, 1.5) if bee else np.linalg.norm(q - np.array(k[-1][1:])) / 2.2); t += d; k.append((t, *q)); t += stay; k.append((t, *(q + r.normal(0, .006, 3))))
    k = np.array(k); p = PchipInterpolator(k[:, 0], k[:, 1:])(T); a = .004 if bee else .0025; p += np.stack([noise(r, T, 2.6, a) for _ in range(3)], 1); v = np.gradient(p, T, axis=0); yaw = np.unwrap(np.arctan2(-v[:, 0], v[:, 1])); w = np.clip(np.linalg.norm(v[:, :2], axis=1) / .5, .02, 1); y = np.zeros(len(T)); y[0] = r.uniform(0, TAU)
    for i in range(1, len(T)): dy = (yaw[i] - y[i - 1] + math.pi) % TAU - math.pi; y[i] = y[i - 1] + dy * (1 - math.exp(-w[i] * 12 / 60))
    return dict(T=T, pos=p, R=np.array([rz(q) @ rx(-.12) for q in y]))
def fly_by():
    """one house fly past his face, out of focus. 2.4 m/s, 0.33-0.5 m in front of the eye"""
    f = 1 + 30 * P.get("fly_t", 20.35); a, b, c, d = (eye.unproj(f + q[0], *q[1:]) for q in ((-13, 2700, 380, .56), (-4, 1720, 640, .36), (5, 640, 520, .32), (15, -1000, 60, .60))); t = np.array([-13, -4, 5, 15]) / 30 + (f - 1) / 30; T = np.arange(t[0], t[-1], 1 / 240); r = np.random.default_rng(5); p = CubicSpline(t, [a, b, c, d])(T) + np.stack([noise(r, T, 5, .008) for _ in range(3)], 1); v = np.gradient(p, T, axis=0)
    return dict(T=T, pos=p, R=np.array([look(q) for q in v]), speed=np.linalg.norm(v, axis=1))
# ---------------- clouds of tiny things, baked at 15 Hz: pos (N, K, 3), size (N, K) m, glow (N, K)
STEP = 2; FR = np.arange(1, 1802, STEP)
def _eyes(): return np.array([eye.row(min(f, 1800))[:3] for f in FR])
def _curl(rng, scale, n=14):
    k = rng.normal(0, TAU / scale, (n, 3)); a = rng.normal(0, 1, (n, 3)); ph = rng.uniform(0, TAU, n); om = rng.uniform(.15, .7, n) * rng.choice([-1, 1], n); c = np.cross(k, a); c /= np.linalg.norm(k, axis=1).mean() * math.sqrt(n / 2) * 1.2
    return lambda p, t: np.cos(p @ k.T + ph + om * t) @ c
def _disc(p, E, D, gain, px=1.05, far=1.0):
    """soft-enough additive speck: at least px pixels in radius, brightness = what the real speck of diameter D sends (gain = forward scatter).
    far = ceiling beyond 1.4 m: a distant speck is sharp and must stay faint (measured: light added = 9 x glow, room walls are ~0.1), one near the eye is spread into a soft disc by the pupil"""
    d = np.linalg.norm(p - E[None], axis=2); r = np.maximum(D[:, None] * .5, d * px / 1186); return r, np.minimum(far + (1 - far) * (1 - ss(.75, 1.4, d)) * .5, gain * (D[:, None] * .5 / r) ** 2) * ss(.14, .30, d)
def motes(N=560):
    """60 % live round the living-window sun shaft, the rest round the back-door shaft"""
    r = np.random.default_rng(201); E = _eyes(); win = np.arange(N) < N * .60; lo = np.where(win[:, None], (-3.30, -2.75, .03), (-.50, -2.55, .03)); hi = np.where(win[:, None], (.15, -.18, 2.10), (1.55, -.12, 2.05)); p = r.uniform(lo, hi); f = _curl(r, 1.1); g = _curl(r, .35); D = np.clip(r.lognormal(math.log(85e-6), .60, N), 3e-5, 4.2e-4); out = np.zeros((N, len(FR), 3)); wake = np.zeros((N, 3)); dt = STEP / 30; vs = -.45 * (D / 1e-4) ** 1.0 * .05
    for i, fr in enumerate(FR):
        t = (fr - 1) / 30; out[:, i] = p; e = E[i]; ev = (E[min(i + 1, len(E) - 1)] - E[max(i - 1, 0)]) / (2 * dt); h = np.linalg.norm((p - e)[:, :2], axis=1); wake += np.exp(-(h / .42) ** 2)[:, None] * ev * .9 * dt * 4; wake *= math.exp(-dt / 1.3); v = f(p, t) * .035 + g(p, t) * (.012 + .5 * np.linalg.norm(wake, axis=1)[:, None]) + wake * .5; v[:, 2] += vs + .012; b = wind.indoor(t); near = np.exp(-((p[:, 0]) / .7) ** 2 + p[:, 1] * .8); v[:, 1] -= .9 * b * near; v[:, 0] += .25 * b * near; p = p + v * dt; p = lo + (p - lo) % (hi - lo)
    l_, h_ = lo[:, None], hi[:, None]; edge = np.minimum((out - l_) / (h_ - l_), (h_ - out) / (h_ - l_)).min(2); s, gl = _disc(out, E, D, 11.0, 1.2, .009); fl = .65 + .35 * np.sin(TAU * r.uniform(.3, 2.2, N)[:, None] * FR / 30 + r.uniform(0, TAU, N)[:, None]); return out, s, gl * ss(0, .05, edge) * fl
def pollen(N=300):
    r = np.random.default_rng(202); E = _eyes(); lo, hi = np.array([-8, 2.0, .05]), np.array([5.5, 15.0, 5.2]); p = r.uniform(lo, hi, (N, 3)); f = _curl(r, 2.6); D = np.clip(r.lognormal(math.log(3.4e-4), .55, N), 1.5e-4, 1.6e-3); out = np.zeros((N, len(FR), 3)); dt = STEP / 30
    for i, fr in enumerate(FR): t = (fr - 1) / 30; out[:, i] = p; a = wind.at(t, p[:, 0], p[:, 1]); vx, vy = wind.vec(t, p[:, 0], p[:, 1]); z = np.clip((np.maximum(p[:, 2], .05) / 1.5) ** .25, .35, 1.4); v = np.stack([vx, vy, 0 * vx], 1) * 4.6 * z[:, None] + f(p, t) * (.10 + .55 * a)[:, None]; p = p + v * dt; p = lo + (p - lo) % (hi - lo)
    edge = np.minimum((out - lo), (hi - out)).min(2); s, gl = _disc(out, E, D, 5.0, 1.1, .06); return out, s, gl * ss(0, .5, edge)
def gnats(N=34):
    """a dancing swarm: each one bobs up and down 10-25 cm, together they hang over one spot and lean with the wind"""
    r = np.random.default_rng(203); c = V(*P["swarm"]); T = (FR - 1) / 30; out = np.zeros((N, len(FR), 3)); w = np.array([wind.heavy(t, c[0], c[1], .5) for t in T]); m = np.stack([noise(r, T, .12, .06) + .22 * w, noise(r, T, .10, .06) - .08 * w, noise(r, T, .16, .05) - .10 * w], 1)
    for i in range(N): h = r.normal(0, (.15, .15, .20), 3); f = r.uniform(.8, 1.5); ph = r.uniform(0, TAU); bob = r.uniform(.05, .12) * np.sin(TAU * f * T + ph + 1.2 * np.sin(TAU * .23 * T + ph)); out[i] = c + h + m + np.stack([noise(r, T, .8, .035), noise(r, T, .8, .035), bob + noise(r, T, .6, .03)], 1)
    return out, np.full((N, len(FR)), 1.0), np.ones((N, len(FR)))
def seeds():
    """thistle down, slow, sinks 0.2 m/s but rides every breath of air"""
    r = np.random.default_rng(204); T = (FR - 1) / 30; out = []
    for t0, p0 in P.get("seeds", [(15.9, (-3.1, 6.1, 2.3)), (24.0, (-3.6, 8.1, 2.6)), (36.0, (-.3, 9.3, 1.9))]):
        q = np.zeros((len(FR), 3)); i0 = int(t0 * 30 / STEP); f = _curl(r, 1.6)
        for sg in (1, -1):
            p = V(*p0); i = i0
            while 0 <= i < len(FR): q[i] = p; t = T[i]; vx, vy = wind.vec(t, p[0], p[1]); v = np.array([vx * 2.6, vy * 2.6, -.10 + .10 * math.sin(.8 * t)]) + f(p[None], t)[0] * .16; p = p + sg * v * STEP / 30; p[2] = max(p[2], .35); i += sg
        out.append(q)
    return np.array(out), np.ones((len(out), len(FR))), np.ones((len(out), len(FR)))
