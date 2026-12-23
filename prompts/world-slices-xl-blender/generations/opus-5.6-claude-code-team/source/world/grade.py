"""Film finish: main + sky layers -> picture. Haze by distance (coloured by the real horizon), bloom, white-out, AgX, slight lens character, fine grain.
blender -b --factory-startup --python world/grade.py -- --src renders/tests --out renders/tests --frames 1,60 [--jpg] [--workers 1/4]
Uses Blender's own OpenImageIO + OpenColorIO, no GPU."""
import sys, os, json, math, argparse, time
import numpy as np
import OpenImageIO as oiio, PyOpenColorIO as ocio
H = os.path.dirname(os.path.abspath(__file__)); RT = os.path.dirname(H); sys.path[:0] = [H, os.path.join(RT, "flight")]; import beams, stamp
from clean_lights import clean_rgb                                                         # agent 6: the light passes are not denoised either, balance() would bring their grain back at night
from clean_alpha import clean_alpha                                                       # agent 6: Cycles denoises the colour of the land layer, not its coverage; edges in front of the sky would sparkle
import clean_wet                                                                          # agent 6: the water's own glow added up beyond the cut face (Australia, camera under water)
LOOK = dict(clean=1, n_core=.76, n_star=1.4, n_lamp=1.6, n_ball=.5, n_sky=.5, n_gain=2., n_con=.22, n_mid=.20, n_sat=.10, haze=2.4e-5, tint=(.80, 1.0, 1.28), bloom=.055, halation=.012, vignette=.14, ca=.55, grain=.0045, sat=1.18, cloud_top=-880., gain=1.62, sun_cap=5., layer=420., near_loc=.45, near_con=.30, under=1., deep=(.008, .022, .056), glow=.34, beam=1., dust=(1., .60, .30),
            sea=(.74, 1.42), air=(1.10, 1.14, 1.26), sea_con=1.28, gold=(1.12, .98, .74), blue=(.92, 1.0, 1.10), shadow=(.955, 1.0, 1.075), light=(1.06, 1.0, .91))


NIGHT = ((.0026, .0060, .0185), (.012, .020, .044), (.34, .115, .034))                   # as in envlib.py

WET = {*range(673, 704), *range(1311, 1316)}                                                                   # film frames with the camera under water (Brazil, Australia): the mist pass counts the water's absorption as kilometres there, and there is no air to haze (agent 6)


def read(p):
    i = oiio.ImageInput.open(p); A, N, k = [], [], 0                          # Blender writes one EXR part per pass
    while i.seek_subimage(k, 0):
        s = i.spec(); k += 1
        if not any("Noisy" in c for c in s.channelnames): A.append(np.asarray(i.read_image(k - 1, 0, 0, s.nchannels, oiio.FLOAT)).reshape(s.height, s.width, s.nchannels)); N += list(s.channelnames)
    i.close(); return np.concatenate(A, -1), N


def pick(a, n, *want):
    return a[..., [next(i for i, c in enumerate(n) if c.endswith(w)) for w in want]]


def quat(q, v):
    w, u = q[0], np.array(q[1:4]); t = 2 * np.cross(u, v); return v + w * t + np.cross(u, t)


def resize(a, w, h):
    b = oiio.ImageBuf(np.ascontiguousarray(a.astype(np.float32))); return np.asarray(oiio.ImageBufAlgo.resize(b, "", 0., oiio.ROI(0, w, 0, h, 0, 1, 0, a.shape[2])).get_pixels(oiio.FLOAT)).reshape(h, w, -1)


def gauss(a, s):
    """Wide blurs on a small copy, borders held."""
    h, w = a.shape[:2]; k = max(1, int(s / 3)); b = a if k == 1 else resize(a, max(8, w // k), max(8, h // k)); s = s / k; r = int(s * 3) + 1; g = np.exp(-.5 * (np.arange(-r, r + 1) / s) ** 2); g /= g.sum()
    for ax in (0, 1):
        p = np.pad(b, [(r, r) if i == ax else (0, 0) for i in range(3)], mode="edge"); b = sum(g[i] * np.take(p, np.arange(i, i + b.shape[ax]), ax) for i in range(2 * r + 1))
    return b if k == 1 else resize(b, w, h)


class Horizon:
    def __init__(s):
        z = np.load(os.path.join(H, "cache", "horizon.npz")); s.el = z["el"]; l = z["lut"].astype(np.float64); cap = LOOK["sun_cap"]; m = l.max(-1, keepdims=True); l = l * np.where(m > cap, (cap + np.maximum(m - cap, 0) ** .55) / m, 1.)      # keep the glow, not the needle
        k = np.exp(-.5 * (np.arange(-9, 10) / 3.) ** 2); k /= k.sum(); p = np.concatenate([l[:, 9:0:-1], l, l[:, -2:-11:-1]], 1); s.lut = sum(k[i] * p[:, i:i + 64] for i in range(19))
    def __call__(s, d, az, el):
        i = np.clip(np.searchsorted(s.el, el) - 1, 0, len(s.el) - 2); f = np.clip((el - s.el[i]) / (s.el[i + 1] - s.el[i]), 0, 1); T = s.lut[i] * (1 - f) + s.lut[i + 1] * f
        a = np.arccos(np.clip(d[..., 0] * math.sin(math.radians(az)) + d[..., 1] * math.cos(math.radians(az)), -1, 1)) / np.pi * 63; j = np.clip(a.astype(int), 0, 62); a = (a - j)[..., None]; return T[j] * (1 - a) + T[j + 1] * a


def sky_gain(el):
    return np.interp(el, (8, 14, 20, 32), (1.96, 1.86, 1.70, 1.53))


_cpu = {}
def agx(look):
    if look not in _cpu:
        v = f"{sys.version_info[0]}"; import bpy; c = ocio.Config.CreateFromFile(os.path.join(bpy.utils.resource_path("LOCAL"), "datafiles", "colormanagement", "config.ocio"))
        t = ocio.DisplayViewTransform(); t.setSrc("Linear Rec.709"); t.setDisplay("sRGB"); t.setView("AgX"); lt = ocio.LookTransform(); 
        g = ocio.LegacyViewingPipeline(); g.setDisplayViewTransform(t); g.setLooksOverrideEnabled(True); g.setLooksOverride(look); _cpu[look] = g.getProcessor(c, c.getCurrentContext()).getDefaultCPUProcessor()
    return _cpu[look]


def under(sk, e, c, d, L):
    """What shows between the open slices: the sea far below lies in the shadow of the disc, deep blue, with the glow of the core in the dust above it."""
    fo = max(abs(v) for v in e.get("folds") or [e.get("fold") or 0.]); on = float(np.clip((e["gap"] - 1.5) / 6., 0, 1) * np.clip((52. - fo) / 10., 0, 1) * (1 - min(1., (e.get("night") or 0.) / .3)) * np.clip((c[2] + 420.) / 200., 0, 1))
    if on <= 0 or not L["under"]: return sk, 0.
    z0 = -60.; tt = np.where(d[..., 2] < -1e-4, np.maximum(z0 - c[2], 0 if c[2] < z0 else -1e9) / np.minimum(d[..., 2], -1e-4), 1e9); tt = np.maximum(tt, 0.); r = np.hypot(c[0] + d[..., 0] * tt, c[1] + d[..., 1] * tt); m = np.clip((1300. * math.cos(math.radians(min(fo, 80.))) - r) / 190., 0, 1); m = (m * m * (3 - 2 * m) * (d[..., 2] < 0) * on * L["under"])[..., None]
    k = np.array(e["core_pos"], float) - np.array(c[:3]); s = np.maximum(d @ k, 0); b = np.linalg.norm(k - d * s[..., None], axis=-1); g = np.minimum(1.25, (e.get("core_power") or 1.)) * (1 + (b / (75. * (e.get("core_scale") or 1.))) ** 2) ** -1.15 + .10 * np.exp(-b / 520.)
    lum = (sk @ np.array([.2126, .7152, .0722]))[..., None]; lum = lum / (1 + .5 * lum)                                    # only the shapes of the clouds, in one deep blue
    return sk * (1 - m) + m * lum * np.array(L["deep"]) + m * g[..., None] * np.array([1., .34, .085]) * L["glow"], m


def balance(rgb, core, star, ball, n, L):
    """At night: core light, starlight and the countries' own lights weighed anew. The passes come without denoising, so they are cleaned first and only their softened ratio is used."""
    a, b, c, d = (1 + (L[k] - 1) * n for k in ("n_core", "n_star", "n_lamp", "n_ball"))
    if core is None or max(abs(x - 1) for x in (a, b, c, d)) < 1e-3: return rgb
    if L["clean"]: core, star, ball = map(clean_rgb, (core, star, ball))
    s = 1.6 * rgb.shape[1] / 1920.; cap = lambda x: np.minimum(np.nan_to_num(np.maximum(x, 0)), 60.); co, st, ba = cap(core), cap(star), cap(ball); re = np.maximum(cap(rgb) - co - st - ba, 0); w = lambda x: gauss(x, s)
    return rgb * (w(co * a + st * b + re * c + ba * d) + 1e-5) / (w(co + st + re + ba) + 1e-5)


def finish(main, sky, e, L=LOOK, haze_hz=[None], look="AgX - Medium High Contrast"):
    """main = (rgba, mist) or None, sky = rgb, e = flight.json entry. Returns display-referred rgb 0..1."""
    haze_hz[0] = haze_hz[0] or Horizon(); h, w = (main[0] if main else sky).shape[:2]
    if sky is not None and sky.shape[:2] != (h, w): sky = np.maximum(resize(sky, w, h), 0)
    c = e["cam"]; f = c[7] / 36. * w; X, Y = np.meshgrid((np.arange(w) + .5 - w / 2) / f, (h / 2 - np.arange(h) - .5) / f); d = np.stack([X, Y, -np.ones_like(X)], -1); d /= np.linalg.norm(d, axis=-1, keepdims=True); d = quat(c[3:7], d)
    H_ = haze_hz[0](d, e["sun_az"], e["sun_el"]) * e["sky"] * sky_gain(e["sun_el"]) * np.array(L["air"]); nt = e.get("night") or 0.; nd = min(1., nt / .5); nd = nd * nd * (3 - 2 * nd); az = math.radians(e["sun_az"]); dk = 1 - min(1., max(0., (nt - .45) / .55)) ** 2; H_ = H_ * (1 - nt) + nt * (np.array(NIGHT[1]) * (.3 + .7 * dk) + dk * np.array(NIGHT[2]) * (np.maximum(d[..., 0:1] * math.sin(az) + d[..., 1:2] * math.cos(az), 0) ** 2 * .8)); b = L["haze"] * e.get("haze", 1.) * np.array(L["tint"]); bc = L["haze"] * np.array(L["tint"])
    out = np.zeros((h, w, 3))
    if sky is not None:                                                       # the sea has no depth of its own: use the deck's plane
        top = L["cloud_top"] - (e.get("cloud_drop") or 0.); t = np.where(d[..., 2] < -1e-5, (top - c[2]) / np.minimum(d[..., 2], -1e-5), 1e9); t = np.where(t > 0, t, 0.)
        T = np.exp(-np.minimum(t, 4e5)[..., None] * bc); up = np.exp(-L["layer"] / np.maximum(d[..., 2:3], 1e-5) * bc); T = np.where(d[..., 2:3] > 0, up, T); T = T + (1 - T) * min(1., nt / .8); lum = sky @ np.array([.2126, .7152, .0722]); k = np.where(d[..., 2] < 0, 1., np.exp(-(np.maximum(d[..., 2], 0) / .10) ** 2))[..., None] * (1 - min(1., nt / .8)); sk = np.maximum(lum[..., None] + (sky - lum[..., None]) * (1 + (L['sea'][1] - 1) * k), 0) * (1 + (L['sea'][0] - 1) * k); dn = np.where(d[..., 2:3] < 0, 1., 0.) * (1 - min(1., nt / .8)); ex = 2 ** e.get('exposure', 0.); l2 = np.maximum(sk @ np.array([.2126, .7152, .0722]), 1e-5)[..., None] * ex; q = np.clip((l2 - .22) / .75, 0, 1); q = q * q * (3 - 2 * q); sk = sk * (1 + dn * ((np.array(L['blue']) * (1 - q) + np.array(L['gold']) * q) * np.clip(l2 / .5, .05, 3.) ** (L['sea_con'] - 1) - 1))
        day = 1 - min(1., nt / .5); nr = np.clip((9000. - t) / 6500., 0, 1); nr = (nr * nr * (3 - 2 * nr) * (d[..., 2] < 0) * day)[..., None]                       # clouds near the disc: deeper shadows, crisper towers; the far sea stays soft
        if day > 0: l3 = np.maximum(sk @ np.array([.2126, .7152, .0722]), 1e-4) * ex[..., None] if np.ndim(ex) else np.maximum(sk @ np.array([.2126, .7152, .0722]), 1e-4) * ex; sm = gauss(np.log(l3)[..., None].repeat(3, -1), 55 * w / 1920.)[..., :1]; sk = sk * np.exp(np.clip(L['near_loc'] * (np.log(l3)[..., None] - sm), -.7, .5) * nr) * np.clip(l3[..., None] / .62, .08, 2.2) ** (L['near_con'] * nr)
        sk, mu = under(sk, e, c, d, L); T = T + (1 - T) * mu * .85                                       # no sunlit haze in the shadow under the disc
        sk = sk * np.where(d[..., 2:3] > 0, 1 + (np.array(L['air']) - 1) * np.exp(-np.maximum(d[..., 2:3], 0) / .35), 1.); out = sk * T + H_ * (1 - T)      # above the horizon: a thin haze layer, so sea and sky meet without a line
    ns = 1 + (L["n_sky"] - 1) * nd; out = out * ns
    if main:
        rgba, mist, *lg = main; rgba = clean_wet.tame(rgba, e["f"]) if e["f"] in clean_wet.FRAMES else rgba; rgba = np.concatenate([balance(rgba[..., :3], *lg, nd, L), rgba[..., 3:4]], -1) if len(lg) == 3 and nt > 0 else rgba; a = np.clip(rgba[..., 3:4], 0, 1); m = np.clip((mist - (1 - a)) / np.maximum(a, 1e-3), 0, 1) * 8000.
        if e["f"] in WET: m = np.zeros_like(m)
        T = np.exp(-m * b); a = clean_alpha(a[..., 0])[..., None] if L["clean"] else a; out = rgba[..., :3] * T + H_ * (1 - T) * a + out * (1 - a)      # the distance needs the coverage as rendered, the mist pass was made with it
    bm = beams.light(e, w, h, f, quat, m[..., 0] if main else None, a[..., 0] if main else None) if L["beam"] else None
    if bm is not None: out = out + bm[..., None] * np.array(L["dust"]) * L["beam"] * ns
    out = np.maximum(out, 0) * 2 ** e.get("exposure", 0.) * (L["gain"] + (1.38 * L["n_gain"] - L["gain"]) * nd); out = np.where(np.isfinite(out), out, 0)
    s = w / 1920.; hi = np.minimum(out, 60.); B = .45 * gauss(hi, 5 * s) + .30 * gauss(hi, 22 * s) + .25 * gauss(hi, 90 * s); out = out * (1 - L["bloom"]) + B * L["bloom"]
    br = np.maximum(hi - 2.5, 0); out = out + gauss(br, 12 * s) * np.array([1., .32, .10]) * L["halation"]                                  # film halation round the hottest parts
    if e.get("white", 0) > 0: q = e["white"]; out = out * (1 + 2 * q ** 4) * (1 - q ** 30 * .8) + np.array([1., .93, .82]) * 30 * q ** 36      # the fire stays readable until the last moment, blank white only for a few frames
    if nd > 0:                                                                # night: deeper, richer darks round a fixed middle, the brightest parts held back
        y = np.maximum(out @ np.array([.2126, .7152, .0722]), 1e-6)[..., None]; g_ = np.clip(y / L["n_mid"], .02, 1.) ** (L["n_con"] * nd); dk_ = 1 / (1 + (y / .30) ** 2); out = np.maximum(y + (out - y) * (1 + L["n_sat"] * nd * dk_), 0) * g_
    r2 = (X ** 2 + Y ** 2) / (.5 * w / f) ** 2
    if L["ca"]:                                                               # a touch of lateral colour at the corners
        for ch, k in ((0, 1), (2, -1)):
            z = 1 + k * L["ca"] / 1920.; yy = np.clip((np.arange(h) + .5 - h / 2) / z + h / 2 - .5, 0, h - 1.001); xx = np.clip((np.arange(w) + .5 - w / 2) / z + w / 2 - .5, 0, w - 1.001); y0, x0 = yy.astype(int), xx.astype(int); fy, fx = (yy - y0)[:, None], (xx - x0)[None]
            g = out[..., ch]; g = g[y0] * (1 - fy) + g[y0 + 1] * fy; out[..., ch] = g[:, x0] * (1 - fx) + g[:, x0 + 1] * fx
    out *= (1 / (1 + L["vignette"] * r2 * .6) ** 2)[..., None]
    y = out @ np.array([.2126, .7152, .0722]); q = (y / (y + .35))[..., None]; out = out * (np.array(L["shadow"]) * (1 - q) + np.array(L["light"]) * q); out = np.maximum(y[..., None] + (out - y[..., None]) * L["sat"], 0).astype(np.float32)
    px = np.ascontiguousarray(out); agx(look).applyRGB(px)
    g = np.random.default_rng(int(e["f"])); L = dict(L, grain=L["grain"] * min(1., (w / 1920.) ** .5)); n = g.normal(size=(h, w, 1)) * .75 + g.normal(size=(h, w, 3)) * .35; n = (n + np.roll(n, 1, 0) + np.roll(n, 1, 1)) / 1.73; lum = px.mean(-1, keepdims=True)
    return np.clip(px + n * L["grain"] * (.35 + 1.3 * np.sqrt(np.clip(lum * (1 - lum), 0, 1))) + (g.random((h, w, 1)) - .5) / 255, 0, 1)


def load(src, f, layers=("main", "sky")):
    m = s = None; p = os.path.join(src, f"main_{f:04d}.exr")
    if "main" in layers and os.path.exists(p): a, n = read(p); lg = [pick(a, n, *(f"Combined_{g}.{c}" for c in "RGB")) for g in ("core", "sky", "ball")] if any("Combined_ball" in x for x in n) else []; m = (pick(a, n, "Combined.R", "Combined.G", "Combined.B", "Combined.A"), pick(a, n, "Mist.Z"), *lg)
    p = os.path.join(src, f"sky_{f:04d}.exr")
    if "sky" in layers and os.path.exists(p): a, n = read(p); s = pick(a, n, "Combined.R", "Combined.G", "Combined.B")
    return m, s


def write(p, a):
    a = (a * 255 + .5).astype(np.uint8); o = oiio.ImageOutput.create(p); s = oiio.ImageSpec(a.shape[1], a.shape[0], 3, oiio.UINT8); s.attribute("CompressionQuality", 95); o.open(p, s); o.write_image(np.ascontiguousarray(a)); o.close()


if __name__ == "__main__":
    A = argparse.ArgumentParser(); A.add_argument("--src", default="renders/tests"); A.add_argument("--out"); A.add_argument("--frames", default="all"); A.add_argument("--jpg", action="store_true"); A.add_argument("--part", default="0/1"); A.add_argument("--set", default=""); A.add_argument("--tag", default=""); A.add_argument("--layers", default="main,sky"); A.add_argument("--flight", default="flight/flight.json"); A.add_argument("--skip", action="store_true"); A.add_argument("--idle", action="store_true", help="only processor time nobody else wants")
    a = A.parse_args(sys.argv[sys.argv.index("--") + 1:]); src = os.path.join(RT, a.src); out = os.path.join(RT, a.out or a.src); os.makedirs(out, exist_ok=True)
    F = json.load(open(os.path.join(RT, a.flight))); F = {e["f"]: e for e in (F["frames"] if isinstance(F, dict) else F)}; L = dict(LOOK)
    for kv in filter(None, a.set.split(";")): k, v = kv.split("="); v = [float(x) for x in v.split(",")]; L[k] = v[0] if len(v) == 1 else tuple(v)
    fr = sorted({int(n[-8:-4]) for n in os.listdir(src) if n.endswith(".exr")}) if a.frames == "all" else [f for p in a.frames.split(",") for q in [p.split("x")] for r in [q[0].split("-")] for f in range(int(r[0]), int(r[-1]) + 1, int(q[1]) if len(q) > 1 else 1)]
    i, n = map(int, a.part.split("/"))
    if a.idle and os.name == "nt": import ctypes; k = ctypes.windll.kernel32; k.GetCurrentProcess.restype = ctypes.c_void_p; k.SetPriorityClass(ctypes.c_void_p(k.GetCurrentProcess()), 0x40)
    for f in fr[i::n]:
        p = os.path.join(out, f"film{a.tag}_{f:04d}.{'jpg' if a.jpg else 'png'}")
        if a.skip and os.path.exists(p) and all(os.path.getmtime(q) < os.path.getmtime(p) for x in ("main", "sky") if os.path.exists(q := os.path.join(src, f"{x}_{f:04d}.exr"))): continue      # a layer rendered again needs a new picture
        t = time.time(); m, s = load(src, f, a.layers.split(",")); S = stamp.load(src); old = [x for x, q in (("main", m), ("sky", s)) if q is not None and f"{x}_{f:04d}" in S and not stamp.fresh(src, x, F[f], S)]
        if old: print("OLD LAYER, made with another flight:", f, old, flush=True)
        if m is None and s is None: print("NO LAYERS", f); continue
        write(p, finish(m, s, F[f], L)); print("GRADE", f, round(time.time() - t, 1), flush=True)
