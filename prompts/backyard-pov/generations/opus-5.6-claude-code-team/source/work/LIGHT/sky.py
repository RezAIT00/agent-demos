"""Turns a CC0 pure-sky HDRI into the film's sky: own sun removed (kept: aureole), azimuth/elevation moved to layout.SUN, white balance neutral, radiometric scale tied to the sun lamp.
bundled blender python:  bash work/LIGHT/bpy_run.sh work/LIGHT/sky.py SRC_ID SRC_RES OUT_W OUT.exr [preview.jpg]
Output is a cropped panorama: u = 0.5 - yaw/360 (yaw = degrees left of +Y), v = (el + 2) / (92 * PAD) from the bottom. Also writes work/LIGHT/light.json."""
import os, sys, json, math, numpy as np, OpenImageIO as oiio
from concurrent.futures import ThreadPoolExecutor
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); os.chdir(R); sys.path.insert(0, "core"); import layout as L
C = json.load(open("work/LIGHT/settings.json"))
src, res, W, out = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4]; pv = sys.argv[5] if len(sys.argv) > 5 else None
EL0, EL1, PADROWS = -2.0, 90.0, 4
A = oiio.ImageBuf(f"assets/hdri/{src}_{res}.exr").get_pixels(oiio.FLOAT)[..., :3]; h, w = A.shape[:2]; lum = np.array([.2126, .7152, .0722], np.float32)
def solid(h, w): t = (np.arange(h) + .5) / h * np.pi; return t, (np.sin(t) * (np.pi / h) * (2 * np.pi / w)).astype(np.float32)
def dirs(el, u): el, u = np.broadcast_arrays(el, u); ce = np.cos(el); return np.stack([ce * np.cos(u), ce * np.sin(u), np.sin(el)], -1)
# --- find the photographed sun
Y = A @ lum; i = np.unravel_index(Y[:h // 2].argmax(), Y[:h // 2].shape); mk = Y[:h // 2] > Y[i] * .25; ii = np.nonzero(mk); wt = Y[ii]
su = 2 * np.pi * ((ii[1] + .5) * wt).sum() / wt.sum() / w; sel = np.pi / 2 - np.pi * ((ii[0] + .5) * wt).sum() / wt.sum() / h; sd = dirs(sel, su)
t, om = solid(h, w); el = np.pi / 2 - t; u = (np.arange(w) + .5) / w * 2 * np.pi
r0 = C["sun_cut_deg"]; rows = np.nonzero(np.abs(np.degrees(el - sel)) < 12)[0]; D = dirs(el[rows][:, None], u[None]); ang = np.degrees(np.arccos(np.clip(D @ sd, -1, 1))).astype(np.float32)
sub = A[rows]; ys = sub @ lum; ring = (ang > r0) & (ang < r0 * 1.5); lev = float(np.median(ys[ring])); ringc = np.median(sub[ring], 0)
hi = float(np.percentile(ys[ring], 90)); cap = hi * (r0 / np.clip(ang, .5, None)) ** C["aureole_pow"]
def sm(x): x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)
wk = sm((2.4 * r0 - ang) / (1.2 * r0)); k = np.minimum(1, cap / np.maximum(ys, 1e-6)) ** wk; new = sub * k[..., None]     # soft limit, fades out by 2.4 r0: no visible patch edge
f = sm((r0 * 1.6 - ang) / (r0 * 1.2))[..., None]; hue = ringc / lev; new = new * (1 - f) + f * (new @ lum)[..., None] * (hue * .5 + .5 * np.array([1.03, 1, .95], np.float32))
Esun = float(((ys - ys * k) * om[rows][:, None]).sum()); suncol = ((sub - sub * k[..., None]) * om[rows][:, None, None]).sum((0, 1)); A[rows] = new
# --- white balance: gain chosen so that the photographed sun has the colour of our lamp (clouds in sun then match sunlit things in the yard)
lamp = np.array(C["sun_color"], np.float32); lampY = float(lamp @ lum); g = (lamp / lampY) / (suncol / float(suncol @ lum)); g = g ** C["wb_strength"]; g = g * np.array(C.get('tint', [1, 1, 1])); g = g / float(g @ lum); A *= g.astype(np.float32)
Esky = (A[:h // 2] * (om[:h // 2] * np.sin(el[:h // 2]))[:, None, None]).sum((0, 1)); EskyY = float(Esky @ lum)
scale = C["sun_energy"] * lampY * C["sky_over_sun"] / EskyY; A *= scale
# --- elevation warp source<->ours: monotone, fixes 0, sun, 90
from numpy import interp
tel = math.radians(L.SUN["elevation_deg"]); sat = math.radians(C.get("sat_el", 0))
def el_src(e):
    a, b = tel, float(sel); m0 = b / a; m1 = (math.pi / 2 - b) / (math.pi / 2 - a); s = np.clip((e - a) / math.radians(14) * .5 + .5, 0, 1); s = s * s * (3 - 2 * s)   # smooth knee around the sun
    lo = e * m0; hi = b + (e - a) * m1; return np.clip(lo * (1 - s) + hi * s, -math.pi / 2, math.pi / 2)
H = int(round(W * (EL1 - EL0) / 360)); eo = np.radians(EL1 - (np.arange(H) + .5) / H * (EL1 - EL0)); yaw = math.pi - (np.arange(W) + .5) / W * 2 * np.pi    # left edge = +180 left
uo = (su + (math.radians(L.SUN["azimuth_deg_left_of_Y"]) - yaw)) / (2 * np.pi) % 1 * w - .5; vo = (np.pi / 2 - el_src(eo)) / np.pi * h - .5
x0 = np.floor(uo).astype(int); fx = (uo - x0).astype(np.float32)[:, None]; xa, xb = x0 % w, (x0 + 1) % w
def row(j):
    y0 = int(np.floor(vo[j])); fy = np.float32(vo[j] - y0); ya, yb = max(0, min(h - 1, y0)), max(0, min(h - 1, y0 + 1)); p = A[ya] * (1 - fy) + A[yb] * fy; return p[xa] * (1 - fx) + p[xb] * fx
with ThreadPoolExecutor(12) as ex: O = np.stack(list(ex.map(row, range(H)))).astype(np.float32)
# below 1 degree the panorama is a mirror image: hold the 1 degree band, blurred sideways, so nothing readable sits on the horizon
# --- blue sky away from the sun: the photo is ~1.5 stops darker and more violet there than real captures (CRITIC's table). Lift and re-hue the blue only, clouds a little
def lift(j):
    a = O[j]; Yy = a @ lum; ce, se = math.cos(eo[j]), math.sin(eo[j]); saz_ = math.radians(L.SUN["azimuth_deg_left_of_Y"]); an = np.degrees(np.arccos(np.clip(se * math.sin(tel) + ce * math.cos(tel) * np.cos(yaw - saz_), -1, 1)))
    wa = sm((an - 25) / 55); blue = sm((a[:, 2] / np.maximum(a[:, 0], 1e-4) - C["blue_lo"]) / (C["blue_hi"] - C["blue_lo"])); gb = np.maximum(1, (C["blue_target"] / np.maximum(Yy, 1e-4))) ** C["blue_pull"]; gc = C["cloud_gain"]
    g = 1 + wa * ((gb - 1) * blue + (gc - 1) * (1 - blue)); T = np.array(C["blue_hue"]); T = T / float(T @ lum); k = (C["hue_pull"] * blue * (.35 + .65 * wa))[:, None]; ch = np.maximum(a / np.maximum(Yy, 1e-4)[:, None], 1e-3) ** (1 - k) * T ** k; ch /= (ch @ lum)[:, None]
    return (ch * (Yy * g)[:, None]).astype(np.float32)
with ThreadPoolExecutor(12) as ex: O = np.stack(list(ex.map(lift, range(H))))
O *= C["sun_energy"] * lampY * C["sky_over_sun"] / float(((O @ lum) * (np.cos(eo) * np.sin(eo).clip(0) * math.radians((EL1 - EL0) / H) * 2 * math.pi / W)[:, None]).sum())
e = np.degrees(eo); b = O[np.argmin(np.abs(e - 1.0))]; n = W // 9; ker = np.hanning(n); ker /= ker.sum(); b = np.stack([np.convolve(np.r_[b[-n:, c], b[:, c], b[:n, c]], ker, "same")[n:-n] for c in range(3)], -1); q = np.clip((1.6 - e) / 1.2, 0, 1)[:, None, None]; O = O * (1 - q) + b[None] * q
O = np.concatenate([np.repeat(O[:1].mean(1, keepdims=True), W, 1).repeat(PADROWS, 0), O]).astype(np.float32)   # padding above the zenith (texture wraps)
O = np.clip(O, 0, 60000); sp = oiio.ImageSpec(W, O.shape[0], 3, "half"); sp.attribute("compression", "zips"); o = oiio.ImageOutput.create(out); tmp = out[:-4] + ".tmp.exr"; o.open(tmp, sp); o.write_image(np.ascontiguousarray(O)); o.close(); 
import time
for _ in range(40):
    try: os.replace(tmp, out); break
    except PermissionError: time.sleep(.5)      # someone is rendering with it
def at(yawd, eld, rad=4):
    yy = math.radians(yawd); j = np.nonzero(np.abs(e - eld) < rad)[0] + PADROWS; c = int((0.5 - yawd / 360) * W); n = int(W * rad / 360); return [round(float(v), 3) for v in np.median(O[j][:, np.arange(c - n, c + n) % W], (0, 1))]
saz, sl = L.SUN["azimuth_deg_left_of_Y"], L.SUN["elevation_deg"]; a, l = math.radians(saz), math.radians(sl); sdw = [-math.sin(a) * math.cos(l), math.cos(a) * math.cos(l), math.sin(l)]
oe = np.r_[[math.pi / 2] * PADROWS, eo]; wgt = (np.cos(oe) * np.sin(oe).clip(0) * math.radians((EL1 - EL0) / H) * 2 * math.pi / W)[:, None, None]; Eh = (O * wgt).sum((0, 1))
J = dict(source=src, sun_dir=[round(v, 6) for v in sdw], sun_energy=C["sun_energy"], sun_color=C["sun_color"], sky_irradiance_horizontal=[round(float(v), 3) for v in Eh], sun_irradiance_horizontal=[round(C["sun_energy"] * c * sdw[2], 3) for c in C["sun_color"]],
  measured_in_photo=dict(sun_el=round(math.degrees(sel), 2), Esun=round(Esun, 3), Esky_h=round(EskyY, 3), sky_over_sun=round(EskyY / Esun, 3), suncol=[round(float(v / suncol[1]), 3) for v in suncol], wb_gain=[round(float(v), 3) for v in g]),
  horizon_toward_sun=at(saz, 3, 2), horizon_side=at(saz - 90, 3, 2), horizon_away=at(saz + 180, 3, 2), zenith=at(0, 84), sky_45_away=at(saz + 180, 45), tex=out, tex_w=W, tex_h=int(O.shape[0]), el0=EL0, padrows=PADROWS)
json.dump(J, open("work/LIGHT/light.json", "w"), indent=1); print(json.dumps(J, indent=1))
if pv:
    import PyOpenColorIO as ocio
    cfg = ocio.Config.CreateFromFile(r"{{BLENDER}}\5.2\datafiles\colormanagement\config.ocio"); tr = ocio.DisplayViewTransform(src="Linear Rec.709", display="sRGB", view="AgX"); cpu = cfg.getProcessor(tr).getDefaultCPUProcessor()
    def view(yawd, pitch, fov=78, vw=960, vh=540):
        f = vw / 2 / math.tan(math.radians(fov / 2)); X, Yp = np.meshgrid((np.arange(vw) + .5 - vw / 2) / f, (vh / 2 - np.arange(vh) - .5) / f); p = math.radians(pitch); y = math.radians(yawd)
        d = np.stack([X, np.cos(p) - Yp * np.sin(p), np.sin(p) + Yp * np.cos(p)], -1); d /= np.linalg.norm(d, axis=-1, keepdims=True); d = np.stack([d[..., 0] * math.cos(y) - d[..., 1] * math.sin(y), d[..., 0] * math.sin(y) + d[..., 1] * math.cos(y), d[..., 2]], -1)
        uu = (.5 - np.arctan2(-d[..., 0], d[..., 1]) / (2 * np.pi)) * W; vv = PADROWS + (EL1 - np.degrees(np.arcsin(np.clip(d[..., 2], -1, 1)))) / (EL1 - EL0) * H; im = O[np.clip(vv, 0, O.shape[0] - 1).astype(int), uu.astype(int) % W].copy()
        im[(d @ np.array(sdw)) > math.cos(math.radians(.2665))] = 30000; im = im * 2 ** C["preview_ev"]; im = np.ascontiguousarray(im.astype(np.float32)); cpu.applyRGB(im); return im
    vs = [(10, 5), (saz, sl), (24, 56), (-46, 8), (-112, 8), (-172, 12)]
    with ThreadPoolExecutor(6) as ex: ims = list(ex.map(lambda v: view(*v), vs))
    G = np.vstack([np.hstack(ims[:3]), np.hstack(ims[3:])]); G = np.ascontiguousarray((np.clip(G, 0, 1) * 255).astype(np.uint8)); o = oiio.ImageOutput.create(pv); o.open(pv, oiio.ImageSpec(G.shape[1], G.shape[0], 3, "uint8")); o.write_image(G); o.close()
