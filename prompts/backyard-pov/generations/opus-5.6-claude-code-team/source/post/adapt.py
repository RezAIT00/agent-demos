"""How his eyes follow the light. Reads core/camera.json + core/luminance.json (LIGHT) + optional core/gaze.json, writes core/eye.json.   python post/adapt.py [--plot]
Frame N depends only on frames 1..N of those files, never on rendered pictures, so frames can be finished in any order and exposure can never pump or flicker.
Without luminance.json a stand-in is used (inside 0.10, outside 1.5, door opening at the draft time)."""
import json, os, sys, math, functools
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); CORE = os.environ.get("BACKYARD_CORE") or os.path.join(ROOT, "core"); sys.path[:0] = [CORE, os.path.dirname(os.path.abspath(__file__))]
import layout as L, eye      # BACKYARD_CORE = the frozen copy of core/ the film was rendered from (encode.py --core sets it)
A = dict(alpha=.90, key=.20, ref=1.5,                       # settled picture: outdoors a little brighter than indoors, not normalised away
         fast=.45, f_up=.22, f_dn=.45, s_up=1.5, s_dn=1.7,   # seconds. fast = pupil + quick neural part, slow = photochemical part. up = getting used to light, dn = to dark
         murk=1.15,                                          # stops: the most the picture falls behind when he comes in from the sun
         lazy=.30)                                           # small changes (panning over the yard) are followed at 30 % of that rate: eyes don't pump like a phone camera
TINT_IN = (1.33, .945, .57)     # colour of the light on a white card in the room, until LIGHT's file has 'tint_in' (mean of wall and ceiling spots in ASM's round 1, light v2)
RETURN = ((1497, 0), (1505, .10), (1511, .30), (1521, .67), (1531, .92), (1546, .93), (1561, .90), (1576, .80), (1591, .70), (1606, .60), (1621, .50), (1651, .36), (1681, .25), (1711, .18), (1741, .16), (1771, .14), (1800, .12))
# MANAGER, 22:00: after the short dip at the door he sees well again within a second (frame, stops added; film frames of camera v9). A real eye needs longer, but on a small screen that looks like a mistake
def load(n):
    p = os.path.join(CORE, n); return json.load(open(p, encoding="utf-8")) if os.path.exists(p) else None

def settled(x): return math.log2(A["key"] / A["ref"]) - A["alpha"] * (np.asarray(x) - math.log2(A["ref"]))
def follow(x, dt=1 / L.FPS):
    """x = log2 scene brightness per frame -> (fast state, slow state), settled at frame 1"""
    x = np.asarray(x, float); f = np.empty_like(x); s = np.empty_like(x); a = b = x[0]; q = 8; prev = x[0]
    for i, v in enumerate(x):
        for j in range(q):
            u = prev + (v - prev) * (j + 1) / q
            for up, dn, z in ((A["f_up"], A["f_dn"], 0), (A["s_up"], A["s_dn"], 1)):
                c = b if z else a; d = u - c; g = A["lazy"] + (1 - A["lazy"]) * float(eye.ss(.6, 2.0, abs(d))); c += d * (1 - math.exp(-dt / q * g / (up if d > 0 else dn)))
                if z: b = c
                else: a = c
        prev = v; f[i], s[i] = a, b
    return f, s
def lowpass(x, tau, dt=1 / L.FPS, start=None):
    y = np.array(x, float); k = 1 - math.exp(-dt / tau)
    if start is not None: y[0] = start + (y[0] - start) * k
    for i in range(1, len(y)): y[i] = y[i - 1] + (y[i] - y[i - 1]) * k
    return y

def place(x, y):
    """(level of the place he is in, x seen from that level). y = his position, room below -.5, garden above 1.1 (at the step the doorway already fills his view). A glance at something dark counts a third, eyes need minutes for that.
    A bright view counts about half while it is less than a stop up, a door full of daylight almost fully."""
    x = np.asarray(x, float); w = 1 - eye.ss(-.5, 1.1, y); a = float(np.median(x[w > .95])) if (w > .95).any() else float(np.median(x)); b = float(np.median(x[w < .05])) if (w < .05).any() else float(np.median(x)); p = a * w + b * (1 - w); return p, p + glance(x - p)
def glance(d): return np.where(d < 0, .46 * d, d - .5 * np.tanh(d / .9))
def remember(x, start=None):
    """eyes are set by the whole place he is in, not by each single look: up to 0.7 stops of any change against the last few seconds are held back and fade in slowly. Looking around counts about half, the door almost fully."""
    return x - .7 * np.tanh(.5 * (x - lowpass(x, 6.0, start=start)) / .7)

def sun_dir(): a, e = math.radians(L.SUN["azimuth_deg_left_of_Y"]), math.radians(L.SUN["elevation_deg"]); return [-math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)]
def table():
    """BACKYARD_TABLE = json written by make_table() from finished frames"""
    p = os.environ.get("BACKYARD_TABLE"); return json.load(open(p)) if p else None
def make_table(files, out):
    """files {frame: exr}: brightness and visible part of the sun, measured on the frames. The exposure of the whole film then follows from these"""
    import exrio; cam = load("camera.json")["data"]; sd = sun_dir(); T = dict(frame=[], logavg=[], sunvis=[])
    for f in sorted(files):
        rgb = np.nan_to_num(exrio.read(files[f])[0], nan=0, posinf=65504); c = cam[f - 1]; v = eye.sun_seen(rgb, eye.to_view(c[3:7], sd), float(c[7])); T["frame"].append(f); T["logavg"].append(round(max(measure(rgb, float(c[7]))[0], 1e-4), 6)); T["sunvis"].append(None if v is None else round(v, 4))
    json.dump(T, open(out + ".t", "w")); os.replace(out + ".t", out); return T

@functools.lru_cache(1)
def track():
    cam = np.array(load("camera.json")["data"], float); n = len(cam); lj = load("luminance.json"); t = np.arange(n) / L.FPS
    if lj: la = np.array(lj["logavg"], float); vis = np.array(lj.get("sunvis", np.zeros(n)), float); sun = lj["sun"]; avg = np.array(lj.get("mean", lj.get("avg", la * 1.8)), float)
    else:
        y = cam[:, 1]; o = np.clip(np.maximum(.45 * eye.ss(11.2, 13.0, t) * (t < 40) * eye.ss(-2.5, -.6, y), eye.ss(-.6, .5, y)), 0, 1); la = np.exp2(math.log2(.10) + o * math.log2(15)); vis = np.where(y > .3, .8, 0.); avg = la * 1.8
        sun = dict(dir=sun_dir(), irradiance=[53., 48., 40.])
    fresh = float(np.dot(sun["dir"], sun_dir())) > math.cos(math.radians(.3)); sun = dict(sun, dir=sun_dir()); fx = fix(); T = table(); N = np.arange(1, n + 1)      # the sun stands where core/layout.py says, whatever an older table thinks
    if not fresh: vis = np.zeros(n)
    if T:      # brightness and sun measured on the rendered frames themselves: beats every estimate
        la = np.exp2(np.interp(N, T["frame"], np.log2(T["logavg"]))); g = [(f, v) for f, v in zip(T["frame"], T["sunvis"]) if v is not None]
        if g:
            gf = np.array([f for f, _ in g]); near = np.abs(N[:, None] - gf[None]).min(1); w = eye.ss(75, 10, near); vis = np.interp(N, gf, [v for _, v in g]) * w + vis * (1 - w)      # out of the picture: hold it, then back to LIGHT's number (or none)
    elif fx: la = la * 2 ** -np.interp(N, fx["frame"], fx["off"])
    p, x = place(np.log2(np.maximum(la, 1e-4)), cam[:, 1]); x = p + remember(x - p, 0.); f, s = follow(x); ad = A["fast"] * f + (1 - A["fast"]) * s; ev = settled(ad); lag = ev - settled(x); lag = np.where(lag < 0, -A['murk'] * np.tanh(-lag / A['murk']), lag); ev = settled(x) + lag      # never more than about a stop blind in the dark: he can still make the room out
    j = np.arange(1, n + 1.); up = np.interp(j, *zip(*RETURN)); g = np.exp(-.5 * (np.arange(-9, 10) / 3.) ** 2); up = np.convolve(np.pad(up, 9, mode="edge"), g / g.sum(), "valid") if n == 1800 else np.zeros(n); ev = ev + up; lag = np.where(lag < 0, np.minimum(lag + up, 0), lag)
    lid = cam[:, 10].copy(); shut = np.where(lid >= .98)[0]      # a blink is fully shut for two frames at most (the last one, at the end of the film, stays shut)
    for r in np.split(shut, np.where(np.diff(shut) > 1)[0] + 1):
        if not len(r) or r[-1] >= n - 1: continue
        if len(r) > 2: lid[r[2:]] = np.linspace(.80, lid[r[-1] + 1], len(r) - 1)[:-1]
        for q in (r[0] - 1, r[min(len(r), 2) - 1] + 1): lid[q] = min(lid[q], .80)      # the frame before and after already lets light through, also in the dim room
    lag = lowpass(lag, .12); pf = lowpass(f, .25); pupil = np.clip(3.0 + 1.8 * (math.log2(1.5) - pf) / (math.log2(1.5) - math.log2(.06)), 2.8, 5.0)
    V = np.array([eye.to_view(r[3:7], sun["dir"]) for r in cam]); fw = np.array([eye.to_view(r[3:7], (0, 0, 1)) for r in cam])      # pitch from the up vector
    q = cam[:, 3:7]; d = np.stack([-2 * (q[:, 1] * q[:, 3] + q[:, 0] * q[:, 2]), -2 * (q[:, 2] * q[:, 3] - q[:, 0] * q[:, 1]), -(1 - 2 * (q[:, 1] ** 2 + q[:, 2] ** 2))], 1)      # forward vector
    yaw = np.degrees(np.unwrap(np.arctan2(d[:, 0], d[:, 1]))); pit = np.degrees(np.arcsin(np.clip(d[:, 2], -1, 1))); gz = load("gaze.json"); gz = np.array(gz["data"], float) if gz else np.zeros((n, 2)); hp = lambda a: a - lowpass(a, .9)
    fl = np.stack([-13 * np.tanh(hp(yaw + gz[:, 0]) * .35 / 13), -9 * np.tanh(hp(pit + gz[:, 1]) * .35 / 9) - 2.0 * np.sin(t * .21)], 1)
    ti = np.array(lj.get("tint_in", TINT_IN) if lj else TINT_IN, float); inside = 1 - eye.ss(-.6, .3, cam[:, 1]); out_, in_ = lowpass(inside, 3.5), lowpass(inside, .5); inside = np.maximum(out_, in_)      # colour adaptation takes a few seconds on the way out, on the way back in it keeps pace with RETURN: white walls read as white again
    face = np.maximum(vis, .55 * eye.ss(-1.2, -.3, cam[:, 1])) * np.maximum(V[:, 2], 0)      # sun on his face: measured when it is in view, otherwise dappled light as soon as he stands at the open door
    tint = np.exp(np.log(ti / (eye.LUMA @ ti))[None] * inside[:, None])
    return dict(n=n, cam=cam, lid=lid, face=face, tint=tint, ti=ti, ev=ev, lag=lag, pupil=pupil, avg=avg, la=la, place=p, vis=vis, slow=lowpass(vis, .18), sun=sun, view=V, gaze=gz, floater=fl, real=bool(lj), yaw=yaw, pitch=pit, dirs=d)

def state(frame, shutter=.5):
    """everything eye.finish needs for film frame 1..1800"""
    k = track(); i = frame - 1; c = k["cam"][i]; b = k["lid"]; ts = np.linspace(-shutter / 2, shutter / 2, 7); bl = [float(np.interp(i + u, np.arange(k["n"]), b)) for u in ts]; aft = []
    for j in range(max(0, i - 30 * 14), i - 5, 2):     # 14 s of sun history on the retina
        v = k["view"][j]
        if k["vis"][j] > .02 and v[2] > .6:      # the spot sits on the retina: it moves over the picture together with the gaze
            az, el = math.degrees(math.atan2(v[0], v[2])) - k["gaze"][j][0], math.degrees(math.asin(v[1])) - k["gaze"][j][1]; wt = 2 / 30 / .7 * float(k["vis"][j]) * math.exp(-(i - j) / 30 / 4.2) * (1 - float(eye.ss(9, 24, math.hypot(az, el))))
            az, el = math.radians(az + k["gaze"][i][0]), math.radians(el + k["gaze"][i][1]); aft.append((math.sin(az) * math.cos(el), math.sin(el), math.cos(az) * math.cos(el), wt))
    face = float(k["face"][i]); lag = float(k["lag"][i])
    return dict(frame=frame, hfov=float(c[7]), ev=float(k["ev"][i]), over=max(0, lag), dark=max(0, -lag), strain=.45 * float(k["ev"][i] - settled(math.log2(A["ref"]))), blink=bl, gaze=tuple(k["gaze"][i]), amb=1.5 * float(k["la"][i]), facesun=face, tint=k["tint"][i],
                sun=dict(view=k["view"][i], irradiance=k["sun"]["irradiance"], vis=float(k["slow"][i]), timed=True), after=[a for a in aft if a[3] > 5e-4], floater=tuple(k["floater"][i] + k["gaze"][i]))

def measure(rgb, hfov=78):
    """same number LIGHT writes: centre-weighted log average, sun disc left out"""
    import cv2; h, w = rgb.shape[:2]; a = eye.lum(np.minimum(rgb, 200).astype(np.float32)); a = cv2.resize(a, (192, 108), interpolation=cv2.INTER_AREA); W = np.exp(-.5 * (eye.angle(192, 108, hfov, (0, 0, 1.0)) / 22) ** 2); return float(np.exp((np.log(a + 1e-4) * W).sum() / W.sum())), float((a * W).sum() / W.sum())
def stale(rgb, frame):
    """how many stops LIGHT's table is brighter than this very picture (blink and glare apart)"""
    k = track(); return float(math.log2(k["la"][frame - 1] / max(measure(rgb, float(k["cam"][frame - 1][7]))[0], 1e-4)))
def corrected(rgb, frame):
    """exposure change when the table does not fit this picture, judged like the table itself (a dark glance counts little)"""
    k = track(); i = frame - 1; p = k["place"][i]; g = lambda v: float(glance(np.float64(math.log2(max(v, 1e-4)) - p))); return A["alpha"] * (g(k["la"][i]) - g(measure(rgb, float(k["cam"][i][7]))[0]))
FIX = os.path.join(os.path.dirname(os.path.abspath(__file__)), "lum_fix.json")
def fix():
    """stop-gap: how far a finished round of stills was from LIGHT's table. Ignored as soon as LIGHT writes a new table"""
    if not os.path.exists(FIX): return None
    j = json.load(open(FIX)); return j if j["table"] == os.path.getmtime(os.path.join(CORE, "luminance.json")) else None
def make_fix(folder):
    import glob, re, exrio
    if os.path.exists(FIX): os.remove(FIX)
    track.cache_clear(); F = sorted((int(re.search(r"f(\d{4})", os.path.basename(p)).group(1)), p) for p in glob.glob(os.path.join(folder, "f????.exr"))); off = [round(stale(exrio.read(p)[0], f), 3) for f, p in F]
    json.dump(dict(source=folder.replace(os.sep, "/"), table=os.path.getmtime(os.path.join(CORE, "luminance.json")), frame=[f for f, _ in F], off=off), open(FIX, "w")); track.cache_clear()
def still_state(rgb, hfov=78, ev=None, view=None, frame=1, blink=0.0, inside=False):
    """for free cameras: eyes fully settled on this very picture"""
    la, avg = measure(rgb, hfov); e = float(settled(math.log2(la))) if ev is None else ev; lj = load("luminance.json"); sun = None
    if view is not None:
        k = track(); sun = dict(view=eye.to_view(view, k["sun"]["dir"]), irradiance=k["sun"]["irradiance"], vis=0.0)
    return dict(frame=frame, hfov=hfov, ev=e, over=0, dark=0, strain=.45 * (e - float(settled(math.log2(A["ref"])))), blink=[blink], amb=1.5 * la, facesun=0, sun=sun, tint=track()["ti"] if inside else None)

def live(): return os.path.normcase(os.path.abspath(CORE)) == os.path.normcase(os.path.join(ROOT, "core"))      # never write into a frozen scene: the render checks its fingerprint and would stop
def write():
    if not live(): return
    k = track(); r = lambda a, d=4: [round(float(x), d) for x in a]; p = os.path.join(CORE, "eye.json")
    json.dump(dict(source="LIGHT luminance.json" if k["real"] else "stand-in light, waiting for LIGHT", note="written by post/adapt.py (VISION). fstop = lens_mm / pupil_mm. ev = settled + lagging exposure in stops", pupil_mm=r(k["pupil"], 3), ev=r(k["ev"]), lag=r(k["lag"])), open(p + ".tmp", "w"))
    if os.path.exists(p) and open(p).read() == open(p + ".tmp").read(): os.remove(p + ".tmp"); return      # same content: leave the file and its date alone
    os.replace(p + ".tmp", p); print("core/eye.json refreshed", flush=True)
def refresh():
    """rewrites core/eye.json when the camera, gaze or light is newer than it"""
    if not live(): return
    m = lambda n: os.path.getmtime(os.path.join(CORE, n)) if os.path.exists(os.path.join(CORE, n)) else 0
    if max(list(map(m, ("camera.json", "gaze.json", "luminance.json"))) + [os.path.getmtime(p) for p in (FIX, __file__) if os.path.exists(p)]) > m("eye.json"): write()

if __name__ == "__main__":
    if "--from" in sys.argv: make_fix(sys.argv[sys.argv.index("--from") + 1])      # python post/adapt.py --from stills/ASM/round_1
    write(); k = track()
    print("eye.json from", "LIGHT" if k["real"] else "STAND-IN"); print("  t     logavg   ev    lag  pupil  sunvis")
    for s in (0, 5, 10, 11, 12, 13, 13.5, 14, 14.5, 15, 16, 18, 22, 27, 34, 42, 45, 47, 48, 49, 50, 50.5, 51, 51.5, 52, 53, 54, 56, 59): i = int(s * 30); print(f"{s:5.1f} {k['la'][i]:8.3f} {k['ev'][i]:6.2f} {k['lag'][i]:6.2f} {k['pupil'][i]:5.2f} {k['vis'][i]:6.2f}")
