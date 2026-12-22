"""bpy_run.sh work/LIGHT/lum.py : stills/LIGHT/lum/*.exr -> core/luminance.json (format agreed with VISION)"""
import json, os, re, glob, sys, numpy as np, OpenImageIO as oiio
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); os.chdir(R); J = json.load(open("work/LIGHT/light.json")); fr = np.arange(1, 1801); px = lambda f: oiio.ImageBuf(f).get_pixels(oiio.FLOAT)[..., :3] @ np.array([.2126, .7152, .0722])
num = lambda f: int(re.search(r"[fs](\d{4})", os.path.basename(f)).group(1)); F, S = sorted(glob.glob("stills/LIGHT/lum/f*.exr")), sorted(glob.glob("stills/LIGHT/lum/s*.exr")); rows = []
for f in F:
    Y = px(f); h, w = Y.shape; yy, xx = np.mgrid[-1:1:h * 1j, -1:1:w * 1j]; ok = Y < 15000; g = np.exp(-(xx ** 2 + yy ** 2) * 1.2) * ok; rows.append([np.exp((np.log(Y + 1e-4) * g).sum() / g.sum()), (Y * g).sum() / g.sum(), Y[ok].mean(), np.percentile(Y[ok], 99), np.percentile(Y[ok], 5)])
x = np.array([num(f) for f in F]); rows = np.array(rows); it = lambda c: np.exp(np.interp(fr, x, np.log(rows[:, c] + 1e-6)))
full = np.pi * (.533 / 2) ** 2; sx = [1]; sv = [0.]
for f in S: Y = px(f); sx.append(num(f)); sv.append(min(1., (Y > 5000).mean() * 1.2 ** 2 / full))
sx.append(1800); sv.append(0.); vis = np.interp(fr, sx, sv); r4 = lambda a: [round(float(v), 4) for v in a]
la = it(0); ev = np.log2(.18 / la); out = [ev[0]]
for v in ev[1:]: tau = .35 if v < out[-1] else 1.3; out.append(out[-1] + (v - out[-1]) * (1 - np.exp(-1 / 30 / tau)))     # simple eye: quick to close, slow to open. VISION has the real one
D = dict(ev=[round(float(v), 3) for v in out], sun=dict(dir=J["sun_dir"], irradiance=[round(J["sun_energy"] * c, 3) for c in J["sun_color"]]), frames=1800, logavg=r4(it(0)), centre=r4(it(1)), avg=r4(it(2)), p99=r4(it(3)), p5=r4(it(4)), sunvis=r4(vis), sampled=[int(v) for v in x])
a = oiio.ImageBuf("stills/LIGHT/chart/room.exr").get_pixels(oiio.FLOAT)[..., :3]; h, w = a.shape[:2]; c = np.median(a[int(.45 * h):int(.62 * h), int(.18 * w):int(.29 * w)].reshape(-1, 3), 0) / .9
D["tint_in"] = [round(float(v), 4) for v in c / (c @ np.array([.2126, .7152, .0722]))]; print("tint_in", D["tint_in"], "card radiance", np.round(c, 4))
json.dump(D, open("core/luminance.json.tmp", "w")); os.replace("core/luminance.json.tmp", "core/luminance.json")
for a, b in zip(x, rows): print(f"f{a:04d} t={(a-1)/30:5.1f}s logavg {b[0]:8.4f} centre {b[1]:8.4f} avg {b[2]:8.4f} p99 {b[3]:8.3f} p5 {b[4]:8.4f} sunvis {vis[a-1]:.2f} EV18 {np.log2(.18/b[0]):+.2f}")
