"""Fold, second round (CP2): f 1435-1622. Up to f 1430 everything is version E. Each variant: dict(mats=f->8x4x4, core=f->(xyz, scale, power), rows=camera keys, lens..). Preview: python flight/fold2.py S G H"""
import os, sys, json, math, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fmath import *
from scipy.interpolate import Akima1DInterpolator
import poses as ps, fold_versions as fv
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
Z = np.array([0, 0, 1.]); E = fv.VERSIONS["E"](); T0 = 1428.
def base(k, f):                                  # version E's own fold, as pivot numbers
    r, z = ps.hinge(fv.gap_std(f), E["fold"](f)[k]); return np.array([r, z, float(E["fold"](f)[k]), 0.])
def P_(k, M, x, y, h): return (M[k] @ np.array([x, y, h, 1.]))[:3]
I = {c: i for i, c in enumerate(CODES)}

# rate of scene time per film frame through the fold, and film time u <-> scene frame f
_f = np.arange(1351, 1801, .25)
def RATE(f): f = np.asarray(f, float); return 1 - .38 * ss(1424, 1446, f) - .29 * ss(1468, 1492, f) + .67 * ss(1603, 1616, f)
_u = np.concatenate([[0], np.cumsum(.25 / RATE((_f[1:] + _f[:-1]) / 2))])
def U_OF(f): return np.interp(f, _f, _u)
def F_OF(u): return np.interp(u, _u, _f)

class V:
    """keys: rows of (f, azimuth, radius, height over zc, look at (country, x, y, h) or (azimuth, radius, height), roll from 'land is the floor', lens)"""
    def camkeys(s):
        out = []
        for f, a, r, z, look, roll, l in s.rows:
            M = s.mats(f); p = az(a, r, s.zc + z)
            t = P_(I[look[0]], M, *look[1:]) if isinstance(look[0], str) else az(look[0], look[1], s.zc + look[2])
            d = unit(t - p); n = -az(a); q = np.radians(roll); u = n * np.cos(q) + np.cross(d, n) * np.sin(q); out.append((f, p, d, u, l))
        return out
    def keys(s): return [k for k in E["keys"] if k[0] <= s.join] + s.camkeys()

class S(V):
    """Shell. Four countries keep standing and draw in, the other four turn tip up right behind their gaps and drop into them. Eight slices close into a hollow world round the sun. We slalom along its inside: land underfoot, beside us, overhead."""
    zc = -430.; join = 1436; IN = (1416, 1460); SPIN = (1430, 1476); DROP = (1450, 1486); OUT = 60.
    def mats(s, f):
        M = []
        for k in range(8):
            b = base(k, f); outer = k % 2 == 0; t = np.array(ps.shell(k, outer, s.zc, 22.))
            if outer:
                w = ss(*s.DROP, f); p = b * (1 - w) + t * w; q = ss(*s.SPIN, f); p[3] = 180. * q; p[0] += s.OUT * np.sin(np.pi * np.clip((f - s.SPIN[0]) / (s.DROP[1] - s.SPIN[0]), 0, 1)) ** 2; p[1] = b[1] * (1 - q) + t[1] * q
            else: w = ss(*s.IN, f); p = b * (1 - w) + t * w
            M.append(ps.free(k, *p))
        return M
    def core(s, f):                              # sinks with the tips, waits below the world, then rises through it like a sun
        z = -250 - 330. * ss(1392, 1446, f) - 380. * ss(1480, 1518, f) + (s.zc + 960.) * ss(s.RISE, s.RISE + 62, f); return np.array([0, 0, z]), 1 + .35 * ss(1392, 1450, f) + 1.15 * ss(1450, 1600, f), 1 + 1.4 * ss(1392, 1450, f) + 1.8 * ss(1450, 1560, f)
    RISE = 1532
    # first number: scene frame up to 1491, after that film frames since the beat before. Then land under or over us, x y h in it, look at, roll (0 = that land is the floor), lens
    beats = [(1450, "eg", -230, 830, 175, ("eg", 140, 870, 100), 0, 16), (1464, "eg", -20, 850, 230, ("is", 60, 760, 0), 8, 16), (1477, "eg", 160, 780, 245, ("is", -20, 740, 40), 35, 15.5), (1491, "is", 320, 720, 210, ("is", -80, 720, 100), 70, 15), (24, "is", 110, 700, 220, ("core", 0, 0, 170), 95, 15), (28, "br", -130, 850, 150, ("br", 85, 806, 165), 140, 17),
             (24, "br", 86, 902, 92, ("br", 85, 806, 160), 176, 20), (15, "br", 112, 914, 85, ("br", 85, 806, 160), 184, 20), (32, "br", 330, 790, 175, ("us", 60, 700, -70), 186, 16.5), (30, "us", -30, 700, 165, ("us", -220, 610, 20), 174, 15.5), (38, "in", -160, 900, 125, ("in", 50, 770, 165), 100, 15.5), (24, "in", 70, 900, 165, ("au", -40, 830, 90), 122, 15.5),
             (38, "au", 100, 790, 212, ("au", -190, 850, 180), 170, 15.5), (20, "au", -50, 760, 270, ("core", 130, 0, 70), 178, 16), (14, "au", -90, 720, 390, ("core", 0, 0, 0), 180, 17), (16, "core", 0, 0, 0, ("core", 0, 0, 0), 180, 20)]
    hold = True
    def __init__(s, beats=None, quiet=False):
        u, out = 0., []; q_ = os.path.join(ROOT, "flight/work", f"beats_{type(s).__name__}.json")
        if beats is None: beats = json.load(open(q_)) if os.path.exists(q_) else type(s).beats
        for b in beats: u = float(U_OF(b[0])) if b[0] > 999 else u + b[0]; out.append((float(F_OF(u)), *b[1:]))
        s.beats = out; quiet or print("beats", [(round(b[0], 1), b[1]) for b in out])
    def camkeys(s):
        out = []
        for f, c, x, y, h, t, roll, l in s.beats:
            M = s.mats(f); C = s.core(f)[0]
            if c == "core":                      # straight in, and on through the middle, so nothing slows down at the cut
                q = out[-1]; e = getattr(s, 'end', 20.); n = unit(q[1] - C); dt = float(U_OF(f) - U_OF(q[0])); w = (np.linalg.norm(q[1] - C) - e) / dt; out.append((f, C + n * e, -n, q[3], l))
                if getattr(s, 'FE', 0): out += [(float(F_OF(U_OF(f) + x)), C + n * (e - w * x), -n, q[3], l) for x in (10., 24.)]
                continue
            P = P_(I[c], M, x, y, h); T = C + np.array(t[1:]) if t[0] == "core" else P_(I[t[0]], M, *t[1:]); d = unit(T - P); n = M[I[c]][:3, 2]; u = unit(n - d * (n @ d)); w = np.cross(d, u); q = np.radians(roll); out.append((f, P, d, u * np.cos(q) + w * np.sin(q), l))
        return out
class O(S):
    """Orbit. The same hollow world, but the sun hangs in its middle from the first tilt on and stays in sight: every landmark passes in front of it."""
    hold = False; core_w = 5.
    def core(s, f): return np.array([0, 0, -250 + (s.zc + 250.) * ss(1392, 1450, f)]), 1 + .35 * ss(1392, 1450, f) + 1.15 * ss(1450, 1600, f), 1 + 1.4 * ss(1392, 1450, f) + 1.8 * ss(1450, 1560, f)
    beats = [(1450, "eg", -230, 830, 175, ("eg", 140, 870, 180), 0, 16), (1464, "eg", -60, 900, 200, ("core", 0, 0, 0), 0, 15), (1477, "eg", 120, 800, 230, ("core", 0, 60, 0), 25, 15), (1491, "is", 320, 720, 210, ("is", -80, 720, 160), 70, 15), (28, "is", 90, 800, 200, ("core", 60, 0, 60), 95, 15), (30, "br", -60, 900, 150, ("br", 85, 806, 240), 140, 16),
             (24, "br", 100, 930, 110, ("br", 85, 806, 230), 176, 17), (32, "br", 300, 800, 175, ("us", 60, 700, 0), 186, 16), (34, "us", 60, 820, 165, ("us", -120, 610, 160), 174, 15.5), (38, "in", -120, 920, 125, ("in", 50, 800, 200), 100, 15.5), (28, "in", 90, 940, 120, ("core", 0, 0, -60), 122, 15.5), (38, "au", 100, 820, 200, ("au", -150, 850, 220), 170, 15.5), (24, "au", -90, 860, 260, ("core", 60, 0, 30), 178, 16), (18, "au", -90, 740, 390, ("core", 0, 0, 0), 180, 17), (16, "core", 0, 0, 0, ("core", 0, 0, 0), 180, 20)]
class M(S):
    """Orbit and eclipse. The sun hangs in the middle while the world closes round it, sinks to the bottom so that Christ stands in front of it, then rises again and we fall in."""
    hold = True; core_w = 5.; even = .6; calm = 14.; FE = 1530.; end = 100.
    join = 1410; LOW = np.array([101., -167., -988.])      # where the core waits during the eclipse: low and off the middle, so that the line core -> Christ passes over the trees of Corcovado and the lands on the far side fill the picture below him
    def core(s, f):
        q = float(ss(1494, 1520, f) - ss(1537, 1590, f)); c = np.array([0, 0, -250 + (s.zc + 250.) * ss(1392, 1450, f)]); return c * (1 - q) + s.LOW * q, 1 + .35 * ss(1392, 1450, f) + 1.85 * ss(1450, 1530, f), 1 + 1.4 * ss(1392, 1450, f) + 1.8 * ss(1450, 1560, f)
def soft_step(x, e=.36):
    """0 -> 1 with steady speed in the middle and round ends (speed and acceleration both start and stop at zero)"""
    t = np.clip(x, 0, 1); h = lambda t: t / 2 - e / (2 * np.pi) * np.sin(np.pi * t / e); t = np.asarray(t, float); return np.where(t < e, h(np.minimum(t, e)), np.where(t > 1 - e, 1 - e - h(np.minimum(1 - t, e)), t - e / 2)) / (1 - e)
class N(M):
    """M, calmer: one slow somersault round the core with four still moments. Rows with "w" are places in the world: [f, "w", x, y, z, [target], [up], lens]. holds: middle (film frames after scene 1351), half length, ramp (film frames), place, drift per film frame, direction, up, lens."""
    even = 0.; calm = 9.; x0 = -62.; join = 1400
    def core(s, f):
        q = float(ss(1494, 1520, f) - ss(1537, s.BACK, f)); c = np.array([0, 0, -250 + (s.zc + 250.) * ss(1392, 1450, f)]); return c * (1 - q) + s.LOW * q, 1 + .35 * ss(1392, 1450, f) + 1.85 * ss(1450, 1530, f), 1 + 1.4 * ss(1392, 1450, f) + 1.8 * ss(1450, 1560, f)
    BACK = 1590.; holds = []
    def __init__(s, beats=None, quiet=False):
        q = os.path.join(ROOT, "flight/work/plan_N.json"); d = beats if beats is not None else json.load(open(q)); s.beats = d["keys"]; s.holds = d["holds"]; s.x0 = d.get("x0", -62.); s.BACK = d.get("back", 1590.); s.calm = 0; s.bow = d.get("bow", {}); s.IN_ = d.get("in", 44.); s.spin = d.get("spin", 0.)
    def camkeys(s):                              # only the way in: up to the first still moment
        out = []; m = lambda a: np.array(a, float)
        for f, _, x, y, z, T, u, l in s.beats: P = m([x, y, z]); d = unit(m(T) - P); u = m(u); out.append((f, P, d, unit(u - d * (u @ d)), l))
        out.append((1622., *out[-1][1:])); return out
    def nodes(s):
        """(start, end, function of film time -> place, axes right up back, lens) of every still moment"""
        out = []; ax = lambda d, u: (lambda r: np.stack([r, np.cross(r, d), -d], 1))(unit(np.cross(d, u)))
        for h in s.holds: c = float(U_OF(h["f"])); P, v_ = np.array(h["p"], float), np.array(h["v"], float); R = ax(unit(np.array(h["d"], float)), np.array(h["u"], float)); q = h["n"] + 25.; out.append((c - h["n"], c + h["n"], lambda g, c=c, P=P, v_=v_, q=q: P + (q * np.tanh((g - c) / q))[:, None] * v_, R, h["l"]))
        c = float(U_OF(s.FE)); m = np.array(s.mats(s.FE)[3]); H = P_(3, [None] * 3 + [m], 85., 806., 164.); r = unit(H - s.core(s.FE)[0]); up = m[:3, 2]; uh = -unit(up - r * (up @ r)); q = np.radians(7.); dh, uh = -r * np.cos(q) - uh * np.sin(q), uh * np.cos(q) - r * np.sin(q)      # 7 degrees past him: he hangs above the middle, the lands across the world fill the rest
        out.append((c - s.ECL, c + s.ECL, lambda g: H + r * (87. - 23. * np.tanh((g - c) * .5 / 30.))[:, None], ax(dh, uh), 18.5)); return sorted(out, key=lambda n: n[0])
    ECL = 17.
    def plan(s, g, p, d, u, l):
        """From still moment to still moment: place and view move on one soft curve (no jerk at either end), the view turns about one fixed axis."""
        from scipy.spatial.transform import Rotation as Ro; r = unit(np.cross(d, u)); R = np.stack([r, np.cross(r, d), -d], 2); S5 = soft_step; N_ = s.nodes(); t0 = N_[0][0] - s.IN_
        for a, b, P, A, L in N_:
            w = S5((g - t0) / (a - t0)); m = w > 0; q = P(g); bow = (4 * w * (1 - w))[:, None] * np.array(s.bow.get(str(len([n for n in N_ if n[0] < a])), [0, 0, 0]), float); p = p * (1 - w[:, None]) + q * w[:, None] + bow; l = l * (1 - w) + L * w
            R0 = Ro.from_matrix(R[m]); dR = (R0.inv() * Ro.from_matrix(A)).as_rotvec(); R = R.copy(); R[m] = (R0 * Ro.from_rotvec(dR * w[m][:, None])).as_matrix(); t0 = b
        return p, -R[:, :, 2], R[:, :, 1], l
    IN_ = 44.; bow = {}
class G(V):
    """Book. The far half of the world stands up in one piece and closes over us like the cover of a book. We fly between two lands, one underfoot, one overhead, towards the spine where the sun sits."""
    zc = -250.; join = 1420
    def mats(s, f):
        M = []; w = ss(1425, 1470, f)
        for k in range(8):
            p = base(k, f) * (1 - w) + np.array([*ps.hinge(60., 18.), 18., 0.]) * w; m = ps.free(k, *p)
            a = 45 * k; ang = 142. * ss(1428, 1545, f); d = np.cos(np.radians(a - 202.5))      # cover = the four countries on the far side
            if d > 0: H = az(112.5); piv = az(202.5, -70., 40.); m = ps._t(*piv) @ _rot(H, ang) @ ps._t(*-piv) @ m
            M.append(m)
        return M
    def core(s, f): q = ss(1420, 1560, f); return az(22.5, 330 * q, -250 + 480 * q), 1 + 1.3 * ss(1400, 1600, f), 1 + 3.2 * ss(1395, 1545, f)
    rows = [(1445, 25, 720, 300, ("eg", 150, 890, 60), 0, 17), (1470, 45, 700, 420, ("is", 0, 780, 60), 0, 16.5), (1500, 62, 560, 480, ("us", 0, 720, 0), 15, 16), (1530, 60, 400, 500, ("us", 0, 700, 0), 60, 16), (1555, 45, 420, 480, ("in", 50, 830, 40), 100, 16), (1580, 20, 560, 420, ("au", -90, 850, 80), 150, 17), (1605, 10, 520, 330, (22.5, 330, 480), 180, 18), (1622, 20, 380, 260, (22.5, 330, 480), 180, 21)]
def _rot(ax, deg):
    a = np.radians(deg); x, y, z = ax; c, s = np.cos(a), np.sin(a); K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); m = np.eye(4); m[:3, :3] = np.eye(3) + s * K + (1 - c) * K @ K; return m
class H(S):
    """Hug. Version E's ring, every slice on its rim hinge, but we stay 150-250 m off the walls, look along them and let the lands roll past."""
    zc = -430.; join = 1436
    def mats(s, f): b = [base(k, min(f, 1500.)) for k in range(8)]; g = 1 - ss(1440, 1520, f); return [ps.free(k, *(np.array([*ps.hinge(14. + (fv.gap_std(f) - 14) * g, min(x[2], 82.)), min(x[2], 82.), 0.]))) for k, x in enumerate(b)]
    def core(s, f): q = ss(1405, 1540, f); return np.array([0, 0, -250 * (1 - q) + s.zc * q]), 1 + 2.2 * ss(1400, 1600, f), 1 + 3.6 * ss(1395, 1545, f)
    rows = [(1455, 27, 860, 150, ("eg", 150, 890, 60), 0, 17), (1475, 45, 850, 110, ("is", -40, 780, 40), 30, 17), (1495, 68, 840, 100, ("is", -60, 800, 40), 80, 17), (1513, 92, 830, 130, ("br", 60, 850, 120), 130, 17), (1530, 116, 820, 150, ("br", 90, 840, 150), 165, 17), (1545, 140, 820, 100, ("us", 0, 720, 0), 180, 17), (1560, 164, 830, 100, ("us", 0, 720, -60), 180, 17), (1574, 188, 840, 140, ("in", 50, 830, 40), 150, 17), (1588, 212, 800, 140, ("in", 50, 830, 40), 120, 17), (1602, 232, 620, 60, ("au", -90, 850, 80), 150, 18), (1622, 250, 200, 0, (70, 60, 0), 180, 21)]
H.hold = False; H.core_w = 5.
def _beats(v, rows):                               # azimuth rows -> beats fixed to the lands
    out = []; u0 = None
    for f, a, r, z, look, roll, l in rows:
        M = v.mats(f); P = az(a, r, v.zc + z); T = P_(I[look[0]], M, *look[1:]) if isinstance(look[0], str) else az(look[0], look[1], v.zc + look[2]); L = [(np.linalg.inv(m) @ np.r_[P, 1])[:3] for m in M]; k = int(np.argmin([abs(q[2]) + 3 * max(0, abs(q[0]) - .42 * q[1]) + 3 * max(0, q[1] - 1100) + (900 if q[2] < 30 else 0) for q in L]))
        d = unit(T - P); n = -az(a); q = np.radians(roll); uw = n * np.cos(q) + np.cross(d, n) * np.sin(q); uw = unit(uw - d * (uw @ d)); m = M[k][:3, 2]; u = unit(m - d * (m @ d)); w = np.cross(d, u); ro = float(np.degrees(np.arctan2(uw @ w, uw @ u))); ro = ro + 360 * round((out[-1][6] - ro) / 360) if out else ro
        t = look if isinstance(look[0], str) else ("core", 0, 0, 0); U = float(U_OF(f)); out.append((f if u0 is None else max(10., U - u0), CODES[k], *map(float, L[k]), t, ro, l)); u0 = U
    out[-1] = (out[-1][0], "core", 0, 0, 0, ("core", 0, 0, 0), out[-1][6], 20); return out
VAR = dict(S=S, G=G, H=H, O=O, M=M, N=N); H.beats = _beats(H([], True), H.rows)

_KD = None
def nearest(v, f, p):
    """metres from the camera to the nearest real surface point, and which country"""
    global _KD
    if _KD is None:
        from scipy.spatial import cKDTree; import soft; P, N, C, E_, K = soft.world(1); _KD = [cKDTree(P[K == k][::2]) for k in range(8)]
    M = v.mats(f); d = [_KD[k].query((np.linalg.inv(M[k]) @ np.r_[p, 1])[:3])[0] for k in range(8)]; return float(min(d)), CODES[int(np.argmin(d))]
def pace(v, g, p, d, u, l, a=1480., c=1529., b=1602.):
    """Same path, steadier push: time is moved from where the camera crawls to where it races. Fixed at the ends and at the eclipse, because lands and core keep their own clock."""
    r = lambda A: np.linalg.norm(np.gradient(A, axis=0), axis=1); m = np.sqrt(r(p) ** 2 + (260 * r(d)) ** 2 + (120 * r(u)) ** 2) + 1e-6; w = (m / np.exp(gauss(np.log(m), 90))) ** v.even; ua, uc, ub = (float(U_OF(x)) for x in (a, c, b))
    x = ss(ua - 12, ua + 25, g) * (1 - ss(ub - 25, ub + 12, g)); w = 1 + (w - 1) * x; T = np.concatenate([[0], np.cumsum((w[1:] + w[:-1]) / 2)]) * (g[1] - g[0]) + g[0]
    q = [ua - 12, uc, ub + 12]; off = np.interp(q, g, g - T); k = np.interp(g, [g[0], *q, g[-1]], [0, *off, off[-1]]); T = T + gauss(k, 40); T[g <= ua - 12] = g[g <= ua - 12]; T[g >= ub + 12] = g[g >= ub + 12]; T = np.maximum.accumulate(gauss(T, 10)) + np.arange(len(T)) * 1e-9
    z = np.interp(g, T, g); F = lambda Y: np.stack([np.interp(z, g, Y[:, i]) for i in range(Y.shape[1])], 1); return gauss(F(p), 6.), unit(gauss(F(d), 6.)), unit(gauss(F(u), 6.)), np.interp(z, g, l)
def eclipse(v, g, p, d, u, l, n=18., ramp=None):
    """The long look: for 2 n film frames the camera sits on the line core -> Christ and creeps closer, the statue hangs head down in the middle, the core right behind it."""
    ramp = ramp or getattr(v, "ecl_ramp", 46.); uc = float(U_OF(v.FE)); m = np.array(v.mats(v.FE)[3]); H = P_(3, [None] * 3 + [m], 85., 806., 164.); r = unit(H - v.core(v.FE)[0]); x = g - uc; D = 87. - 23. * np.tanh(x * .5 / 30.); q = np.radians(7.)      # q: looking a little past him, so he hangs above the middle and the lands across the world come into view
    w = (ss(-n - ramp, -n, x) * (1 - ss(n, n + ramp, x)))[:, None]; up = m[:3, 2]; uh = -unit(up - r * (up @ r)); dh, uh = -r * np.cos(q) - uh * np.sin(q), uh * np.cos(q) - r * np.sin(q); return p * (1 - w) + (H + r * D[:, None]) * w, unit(d * (1 - w) + dh * w), unit(u * (1 - w) + uh * w), l * (1 - w[:, 0]) + 18.5 * w[:, 0]
def fall(v, g, p, d, x0=-62., touch=-4.):
    """The last two seconds: a real fall. Starts with the speed we have, then steady acceleration, and meets the surface 'touch' film frames before the cut."""
    x = g - float(U_OF(1622.)); f = F_OF(g); C = np.stack([v.core(float(q))[0] for q in f[x > x0 - 2]]); i = int(np.searchsorted(x, x0)); m = x > x0 - 2; q = p[m] - C; r = np.linalg.norm(q, axis=1); j = i - int(np.where(m)[0][0]); h = g[1] - g[0]
    r0, v0 = r[j], (r[j - 2] - r[j + 2]) / (4 * h); T = touch - x0; R = 44 * v.core(1622.)[1]; a = 2 * (r0 - R - v0 * T) / T ** 2; t = np.maximum(x[m] - x0, 0); D = np.where(x[m] > x0, r0 - v0 * t - .5 * a * t ** 2, r); p = p.copy(); d = d.copy(); n = q / r[:, None]; p[m] = C + n * D[:, None]; w = ss(x0, x0 + 40, x[m])[:, None]; d[m] = unit(d[m] * (1 - w) - n * w); b = np.maximum(0, 1 - np.maximum(np.abs(x - x0) - 10, 0) / 14)[:, None]; b = b * b * (3 - 2 * b); return p * (1 - b) + gauss(p, 12) * b, d      # b: the join is rounded off, no jerk where the fall starts
def track(v, fs):
    """camera at scene frames fs (dense, smooth)"""
    K = sorted(v.keys(), key=lambda k: k[0]); K = [k for k in K if k[0] >= 1364]; t = U_OF([k[0] for k in K]); g = np.arange(t[0], t[-1] + .01, .5); fs = U_OF(fs)
    q = lambda Y, s: gauss(Akima1DInterpolator(t, np.asarray(Y, float), method="makima")(np.minimum(g, t[-1])), s * 2)
    p, d, u, l = q([k[1] for k in K], 5.), unit(q([k[2] for k in K], 6.)), unit(q([k[3] for k in K], 7.)), q([k[4] for k in K], 7.);
    if getattr(v, "calm", 0):                       # wide smoothing inside the closed world only: one long swing instead of a string of surges
        x = (ss(float(U_OF(1452)), float(U_OF(1474)), g) * (1 - ss(float(U_OF(1596)), float(U_OF(1606)), g)))[:, None]; c = v.calm * 2; w = lambda Y: Y * (1 - x) + gauss(Y, c) * x; p, d, u = w(p), unit(w(d)), unit(w(u))
    if getattr(v, "even", 0): p, d, u, l = pace(v, g, p, d, u, l, c=getattr(v, "FE", 1529.))
    if getattr(v, "FE", 0): p, d, u, l = v.plan(g, p, d, u, l) if hasattr(v, "plan") else eclipse(v, g, p, d, u, l); p, d = fall(v, g, p, d, getattr(v, "x0", -62.))
    if getattr(v, "spin", 0): x = np.clip((g - float(U_OF(1622.)) - v.x0) / -v.x0, 0, 1.2); q = np.radians(v.spin * x ** 2.2)[:, None]; u = u * np.cos(q) + np.cross(d, u) * np.sin(q)      # and slowly turns while it falls
    F = lambda Y: np.stack([np.interp(fs, g, Y[:, i]) for i in range(Y.shape[1])], 1)
    p, d, u = F(p), unit(F(d)), F(u); s = unit(np.cross(d, u)); u = np.cross(s, d); return p, d, u, s, np.interp(fs, g, l)
def light(f):
    n = float(ss(1405, 1482, f)); el = 12 + (-8 - 12) * float(ss(1398, 1482, f)); return n, el
def frame(v, f, cam):
    p, d, u, s, l = cam; n, el = light(f); c, cs, cp = v.core(f); a, e = np.radians(290.), np.radians(el); glow = np.clip((el + 2) / 8, 0, 1)
    return dict(mats=np.array(v.mats(f)), cam=p, R=np.stack([s, u, -d], 1), lens=float(l), core=c, core_r=44 * cs, core_p=cp, sun_dir=(np.sin(a) * np.cos(e), np.cos(a) * np.cos(e), np.sin(e)), sun=1.6 * glow, night=n, cloud_z=-330. - 420 * ss(1375, 1480, f), white=0., expo=-.35 * n, turn=True)
def grid(name, fs, res=(480, 270), step=1, cols=6, out=None):
    import soft, time; from PIL import Image, ImageDraw
    v = VAR[name](); t0 = time.time(); fs = np.asarray(fs, float); C = track(v, fs); im = []; S_ = []
    for i, f in enumerate(fs): a, st = soft.render(frame(v, f, [c[i] for c in C]), *res, step=step); im.append(a); S_.append(st)
    w, h = res; rows = -(-len(im) // cols); G_ = Image.new("RGB", (cols * w, rows * h)); dr = ImageDraw.Draw(G_)
    for i, a in enumerate(im): x, y = i % cols * w, i // cols * h; G_.paste(Image.fromarray(a), (x, y)); s = S_[i]; dr.text((x + 5, y + 4), f"{name} f{fs[i]:.0f}  land {s['land'] * 100:.0f}  open {s['open'] * 100:.0f}  core {s['core'] * 100:.0f}  mid {s['med']:.0f} m  near {s['p5']:.0f} m", fill=(255, 255, 90))
    out = out or os.path.join(ROOT, "flight/work", f"fold2_{name}.jpg"); G_.save(out, quality=88); L = np.array([s["land"] for s in S_]); O = np.array([s["open"] for s in S_]); print(name, "land min", L.min().round(2), "mean", L.mean().round(2), "| open max", O.max().round(2), "mean", O.mean().round(2), "|", round(time.time() - t0, 1), "s", flush=True); return S_
def report(v, n, u0=None):
    """speeds and turns in FILM time"""
    import collide
    uu = np.arange(np.ceil(U_OF(1425)), U_OF(1620)); fs = F_OF(uu); C = track(v, fs); p = C[0]; sp = np.linalg.norm(np.diff(p, axis=0), axis=1) * 30; g = lambda A: np.degrees(np.arccos(np.clip((A[1:] * A[:-1]).sum(1), -1, 1))) * 30; w, r = g(C[1]), g(C[2]); ne = np.array([nearest(v, f, q)[0] for f, q in zip(fs[::4], p[::4])])
    print(n, "film frames f1425-1620:", len(uu), "| speed m/s", sp[::16].round().astype(int).tolist(), "max", round(sp.max()), "| turn deg/s max", round(w.max()), "at f", round(fs[w.argmax()]), "| up deg/s max", round(r.max()), "at f", round(fs[r.argmax()]), "| nearest surface min", round(ne.min()), "at f", round(fs[::4][ne.argmin()]), "median", round(np.median(ne)))
    w = collide.worst(v.mats, np.arange(1420, 1520, 5.)); print(n, "countries touching:", [x for x in w if x[1] > 0][:4])
if __name__ == "__main__":
    n = sys.argv[1]; a = [float(x) for x in sys.argv[2].split("-")] if len(sys.argv) > 2 else (1432, 1612); u = np.linspace(U_OF(a[0]), U_OF(a[1]), int(sys.argv[3]) if len(sys.argv) > 3 else 36); v = VAR[n]
    grid(n, F_OF(u)); report(v(), n)
