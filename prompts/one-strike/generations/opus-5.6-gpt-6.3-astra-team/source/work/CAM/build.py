"""All cameras. venv python, no Blender.  python work/CAM/build.py  -> core/shots.json, core/cams/Sxx.json"""
import numpy as np, json, os, sys
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter1d
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
V = lambda *a: np.array(a, float)
def nrm(v): return v / np.linalg.norm(v)
def ang(a): return np.array([np.cos(np.radians(a)), np.sin(np.radians(a)), 0.])

# ---------- moves ----------
def keys(N, pts, sig=3.0):
    """pts {frame: value|vector}; heavy, smooth curve through keys (pchip + inertia blur). Returns N+2 samples (0..N+1)."""
    f = np.array(sorted(pts), float); v = np.array([np.atleast_1d(np.asarray(pts[k], float)) for k in sorted(pts)])
    pad = 40; n = np.arange(-pad, N + 2 + pad, dtype=float)
    if len(f) == 1: out = np.repeat(v, len(n), 0)
    else:
        P = PchipInterpolator(f, v, axis=0); D = P.derivative(); x = np.clip(n, f[0], f[-1]); out = P(x)
        out = out + D(x) * (n - x)[:, None]
    if sig: out = gaussian_filter1d(out, sig, axis=0, mode='nearest')
    out = out[pad:pad + N + 2]
    return out[:, 0] if out.shape[1] == 1 else out
def lin(N, a, b, soft_in=0.0, soft_out=0.0):
    """move already in motion at the cut: soft_in/out = fraction of the shot used to ease (0 = constant speed)"""
    u = np.linspace(-1 / (N - 1), 1 + 1 / (N - 1), N + 2)
    s = np.ones_like(u); 
    if soft_in: s *= .25 + .75 * smooth(np.clip(u / soft_in, 0, 1))
    if soft_out: s *= .25 + .75 * smooth(np.clip((1 - u) / soft_out, 0, 1))
    c = np.cumsum(s); c = (c - c[1]) / (c[-2] - c[1])
    a, b = np.asarray(a, float), np.asarray(b, float)
    return a + (b - a) * (c if a.ndim == 0 else c[:, None])
def smooth(x): return x * x * x * (x * (6 * x - 15) + 10)
def drift(N, seed, amp=1.0, hz=.35):
    """operator's hand: band-limited noise, 2 octaves, unit ~ amp"""
    r = np.random.default_rng(seed); n = np.arange(N + 2) / 24; o = np.zeros((N + 2, 3))
    for k, a in ((1, 1), (1.9, .45), (3.7, .13)):
        for j in range(3): o[:, j] += a * np.sin(2 * np.pi * (hz * k * r.uniform(.8, 1.2) * n + r.random()))
    return o * amp * .6
# ---------- camera math ----------
def basis(fwd, roll=0.):
    f = nrm(fwd); r = nrm(np.cross(f, V(0, 0, 1))); u = np.cross(r, f); c, s = np.cos(np.radians(roll)), np.sin(np.radians(roll))
    return r * c + u * s, u * c - r * s, f
def aim(loc, P, uv, lens, roll=0.):
    """camera basis so that P lands on screen at uv (fraction of frame WIDTH from centre, right/up positive)"""
    T = P.copy()
    for _ in range(12):
        r, u, f = basis(T - loc, roll); d = P - loc; z = d @ f; k = 36 / lens * z
        e = V(uv[0] - (d @ r) / k, uv[1] - (d @ u) / k, 0); T = T - (r * e[0] + u * e[1]) * k * ((T - loc) @ f) / z
    return basis(T - loc, roll)
def quat(r, u, f):
    m = np.array([r, u, -f]).T; t = np.trace(m)
    if t > 0: s = np.sqrt(t + 1) * 2; q = [s / 4, (m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s]
    else:
        i = int(np.argmax(np.diag(m))); j, k = (i + 1) % 3, (i + 2) % 3; s = np.sqrt(1 + m[i, i] - m[j, j] - m[k, k]) * 2
        q = [0] * 4; q[0] = (m[k, j] - m[j, k]) / s; q[i + 1] = s / 4; q[j + 1] = (m[j, i] + m[i, j]) / s; q[k + 1] = (m[k, i] + m[i, k]) / s
    return np.array(q)
SHOTS = {}; CAMS = {}
def full(N, x):
    x = np.asarray(x, float); return np.repeat(x[None], N + 2, 0) if x.ndim == 0 or (x.ndim == 1 and len(x) in (2, 3)) else x
def shot(name, owner, N, pose, loc, P, uv, lens, fstop, focus, dt, events, points, note, roll=0., shake=.0016, seed=1, tracks=None, handloc=0.0, shutter=.5):
    """focus: point (3,) / (N+2,3) or distances (N+2,)"""
    loc = full(N, loc) + drift(N, seed + 7, handloc); P = full(N, P); lens = full(N, lens); fstop = full(N, fstop); roll = full(N, roll); dt = full(N, dt)
    uv = np.repeat(np.asarray(uv, float)[None], N + 2, 0) if np.ndim(uv) == 1 else np.asarray(uv)
    uv = uv + drift(N, seed, shake)[:, :2]; roll = roll + drift(N, seed + 3, .12)[:, 0]
    focus = np.asarray(focus, float); fd = focus if focus.shape == (N + 2,) else None; fp = None if fd is not None else full(N, focus)
    t = np.concatenate([[0], np.cumsum(dt)[:-1]]); t = t - t[1]; F = []; pq = None
    for i in range(N + 2):
        r, u, f = aim(loc[i], P[i], uv[i], lens[i], roll[i]); q = quat(r, u, f)
        if pq is not None and q @ pq < 0: q = -q
        pq = q; d = fd[i] if fd is not None else (fp[i] - loc[i]) @ f
        F.append(dict(n=i, loc=[round(float(x), 6) for x in loc[i]], quat=[round(float(x), 7) for x in q], lens=round(float(lens[i]), 4),
                      fstop=round(float(fstop[i]), 4), focus=round(float(d), 6), t=float(f"{t[i]:.8g}"), dt=float(f"{dt[i]:.6g}")))
    d = dict(shot=name, frames=N, sensor=36, fps=24, shutter=shutter, f=F)
    if tracks: d["tracks"] = {k: np.round(full(N, v), 6).tolist() for k, v in tracks.items()}
    CAMS[name] = d
    SHOTS[name] = dict(owner=owner, frames=N, pose=pose, time=f"{1/24/dt[1]:.0f}x slow at start, {1/24/dt[N]:.0f}x at end", shutter=shutter,
                       events=events, points={k: np.round(np.asarray(v, float), 4).tolist() for k, v in points.items()}, note=note)
TAILCUT = dict(S04=56, S08=64)          # approved 10:30: the move is built on the full length, the end is cut off while still moving
FIRST = dict(S07=11)                    # first used frame; local numbers stay
def cut():
    for k, n in TAILCUT.items():
        if k in CAMS and SHOTS[k]["frames"] > n:
            SHOTS[k]["frames"] = CAMS[k]["frames"] = n; CAMS[k]["f"] = CAMS[k]["f"][:n + 2]
            for q in CAMS[k].get("tracks", {}): CAMS[k]["tracks"][q] = CAMS[k]["tracks"][q][:n + 2]
def write(theirs=('S06',)):
    """theirs = shots whose owner writes the camera; kept untouched once their file is not mine"""
    old = json.load(open(os.path.join(R, 'core/shots.json')))
    for k in theirs:
        f = os.path.join(R, f'core/cams/{k}.json')
        if os.path.exists(f) and k in old and 'owner' in old[k]: SHOTS[k] = {a: b for a, b in old[k].items() if a != 'start'}; CAMS.pop(k)
    cut(); s = 1
    for k in sorted(SHOTS):             # film frame of local frame f = start + f - 1, always
        a = FIRST.get(k, 1); SHOTS[k] = dict(start=s - (a - 1), used=[a, SHOTS[k]["frames"]], **SHOTS[k]); s += SHOTS[k]["frames"] - a + 1
    put_edit = os.path.join(R, 'post/edit.json'); e = json.load(open(put_edit)); e['trim'] = {k: v['used'] for k, v in SHOTS.items() if k in TAILCUT or k in FIRST}; json.dump(e, open(put_edit, 'w'), indent=1)
    os.makedirs(os.path.join(R, "core/cams"), exist_ok=True)
    def put(p, d, **kw):
        p = os.path.join(R, p); t = p + ".tmp"; json.dump(d, open(t, "w"), **kw); os.replace(t, p)
    for k, d in CAMS.items(): put(f"core/cams/{k}.json", d)
    put("core/shots.json", SHOTS, indent=1); print("film frames", s - 1)
def dof(name, frames, extra=0.05):
    if name not in CAMS: return
    """print frame height at focus, blur of a point `extra` m behind focus and at infinity, in 1080p px"""
    for n in frames:
        e = CAMS[name]["f"][n]; d = e["focus"]; A = e["lens"] / 1000 / e["fstop"]; H = 20.25 / e["lens"] * d
        print(f"{name} f{n:3d} lens {e['lens']:.0f} f/{e['fstop']:.1f} focus {d:.3f} frameH {H:.3f} m  blur +{extra*1000:.0f}mm {A*extra/(d+extra)/H*1080:.1f}px  inf {A/H*1080:.0f}px")
