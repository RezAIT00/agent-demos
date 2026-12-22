"""THE EYE. One clean scene-linear frame + that frame's state -> what he sees. Pure function of its inputs: the same frame always gives the same pixels, on any machine order.
All sizes are in degrees of visual angle or in 1080p pixels, so half-size tests look the same as full size.  VISION owns this file. Look at post/README.md first."""
import math, functools
import numpy as np, cv2, scipy.fft as sfft
LUMA = np.array([.2126, .7152, .0722], np.float32)
P = dict(
    glare=0.55, glare_warm=(1.05, 1.0, .93),     # share of the CIE disability-glare function, eye scatter is slightly warm
    sun_glare=0.34, sun_core=40.0, corona=1.0, lashes=1.0,
    vignette=0.05,                                # stops, far corners
    fringe=0.00020,                               # lateral colour: red wider, blue narrower, about a quarter pixel in the corners (eyesight, not a lens)
    blur0=16.0, blur1=46.0, blur=1.45,            # eccentricity (deg) where softening starts / is full, sigma in 1080p px
    la_hi=0.60, la_lo=0.40, la_a=1.35, la_b=-1.7, # local adaptation: slopes above +a and below b stops around middle grey
    n=1.18, mid=0.472, black=0.007, white=0.962,  # Naka-Rushton response, display-coded
    inset=0.06, leaf=0.07, sat=1.22, warm=(1.012, 1.0, .985), hue_mix=0.55,
    colour_adapt=0.70, sharp=0.18, noise=0.0032, chroma=0.55, floater=0.060, after=0.08, lid_k=0.19)
SUN_RADIANCE = 30000.0

def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def lum(a): return cv2.transform(a, LUMA.reshape(1, 3))
def gb(a, s): return cv2.GaussianBlur(a, (0, 0), s, borderType=cv2.BORDER_REPLICATE) if s > .05 else a
def focal(w, hfov): return w / 2 / math.tan(math.radians(hfov / 2))

@functools.lru_cache(8)
def grid(w, h, hfov):
    """view direction of every pixel: right, up, forward (unit)"""
    f = focal(w, hfov); x, y = np.meshgrid((np.arange(w, dtype=np.float32) + .5 - w / 2) / f, -(np.arange(h, dtype=np.float32) + .5 - h / 2) / f)
    n = 1 / np.sqrt(x * x + y * y + 1); return x * n, y * n, n
def angle(w, h, hfov, d):
    X, Y, Z = grid(w, h, hfov); return np.degrees(np.arccos(np.clip(X * d[0] + Y * d[1] + Z * d[2], -1, 1)))
def to_view(q, d):
    """world direction -> (right, up, forward) for a Blender camera quaternion w,x,y,z"""
    w, x, y, z = q; R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    v = R.T @ np.asarray(d, float); return np.array([v[0], v[1], -v[2]]) / np.linalg.norm(v)
def project(v, w, h, hfov):
    if v[2] <= .05: return None
    f = focal(w, hfov); return w / 2 + f * v[0] / v[2], h / 2 - f * v[1] / v[2]

def cie(t):
    """CIE general disability glare (young adult), veil per unit illuminance at the eye, t in degrees"""
    return 10 / t ** 3 + 5 / t ** 2 + .05 / t
@functools.lru_cache(4)
def glare_fft(w, h, hfov, pw, ph):
    f = focal(w, hfov); y, x = np.meshgrid(np.fft.fftfreq(ph, 1 / ph), np.fft.fftfreq(pw, 1 / pw), indexing="ij")
    r = np.degrees(np.arctan(np.hypot(x, y) / f)); px = math.degrees(1 / f); k = cie(np.maximum(r, px * .8)) / f ** 2 * (.15 + .85 * ss(.5, 3.2, r)); k[0, 0] = 0     # the innermost part belongs to the picture's own sharpness, full strength there looks like a mist filter

    k *= 1 - ss(38, 60, r); return sfft.rfft2(k.astype(np.float32), workers=4), float(k.sum())
def scatter(img, hfov, strength):
    """light scattered inside the eye: everything bright lays a veil over its surroundings"""
    h, w = img.shape[:2]; q = max(1, round(w / 480)); s = cv2.resize(img, (w // q, h // q), interpolation=cv2.INTER_AREA); lh, lw = s.shape[:2]; m = lw // 4
    s = cv2.copyMakeBorder(s, m, m, m, m, cv2.BORDER_REFLECT); ph, pw = sfft.next_fast_len(s.shape[0] + m, True), sfft.next_fast_len(s.shape[1] + m, True)
    F, tot = glare_fft(lw, lh, hfov, pw, ph); out = np.empty((lh, lw, 3), np.float32)
    for c in range(3): out[:, :, c] = sfft.irfft2(sfft.rfft2(s[:, :, c], (ph, pw), workers=4) * F, (ph, pw), workers=4)[m:m + lh, m:m + lw]
    return cv2.resize(out * strength * np.float32(P["glare_warm"]), (w, h), interpolation=cv2.INTER_CUBIC), tot * strength

@functools.lru_cache(1)
def needles():
    r = np.random.default_rng(77); n = 90; a = np.sort(r.uniform(0, 2 * math.pi, n)); return a, r.gamma(1.1, 1, n), r.uniform(1.6, 4.6, n), r.uniform(0, 6.28, n)
def corona(w, h, hfov, d, t, squint):
    """fine radial needles close to the sun (scatter in the lens) and a few long soft streaks from the lashes. Fixed to the eye, they breathe slowly."""
    c = project(d, w, h, hfov)
    if c is None or not (-w * .3 < c[0] < w * 1.3 and -h * .3 < c[1] < h * 1.3): return np.zeros((h, w), np.float32), np.zeros((h, w), np.float32)
    dg = math.degrees(1 / focal(w, hfov)); x, y = np.meshgrid((np.arange(w, dtype=np.float32) + .5 - c[0]) * dg, -(np.arange(h, dtype=np.float32) + .5 - c[1]) * dg)
    r = np.sqrt(x * x + y * y) + .25; a, g, L, ph = needles(); out = np.zeros((h, w), np.float32); R = int(8 / dg); x0, x1, y0, y1 = max(0, int(c[0]) - R), min(w, int(c[0]) + R), max(0, int(c[1]) - R), min(h, int(c[1]) + R)
    if x1 > x0 and y1 > y0:
        X, Y, Q = x[y0:y1, x0:x1], y[y0:y1, x0:x1], r[y0:y1, x0:x1]; s = np.zeros_like(X)
        for i in range(len(a)):
            u, v = X * math.cos(a[i]) + Y * math.sin(a[i]), Y * math.cos(a[i]) - X * math.sin(a[i])
            s += np.where(u > 0, g[i] * (1 + .35 * math.sin(.9 * t + ph[i])) * np.exp(-.5 * (v / (.13 + .02 * u)) ** 2 - u / (L[i] * .62)), 0).astype(np.float32)
        out[y0:y1, x0:x1] = s / (Q + .5) * (1 - ss(5.5, 8, Q))
    rr = np.random.default_rng(5); st = np.zeros((h, w), np.float32)
    for i in range(11):
        up = i % 2 == 0; b = math.radians((90 if up else 270) + rr.normal(0, 17) + .8 * math.sin(.5 * t + i)); k = rr.uniform(.35, 1) * (1 + .3 * math.sin(.7 * t + 2 * i)); ln = rr.uniform(4, 11) * (.7 + 1.2 * squint)
        u, v = x * math.cos(b) + y * math.sin(b), y * math.cos(b) - x * math.sin(b); st += np.where(u > 0, k * np.exp(-.5 * (v / (.30 + .055 * u)) ** 2 - u / ln), 0).astype(np.float32)
    return out, st / (r + 2.5)

def guided_base(l, w, r=0.075, eps=.55):
    """edge-keeping large-scale brightness in stops, fast guided filter. No halos: strong edges stay in the base."""
    h0, w0 = l.shape; q = max(1, round(w0 / 480)); s = cv2.resize(l, (w0 // q, h0 // q), interpolation=cv2.INTER_AREA); k = max(3, int(r * s.shape[1]) | 1); B = lambda a: cv2.blur(cv2.blur(a, (k, k), borderType=cv2.BORDER_REFLECT), (k, k), borderType=cv2.BORDER_REFLECT)
    m = B(s); v = B(s * s) - m * m; a = v / (v + eps); b = m - a * m; a, b = B(a), B(b)
    return cv2.resize(a, (w0, h0), interpolation=cv2.INTER_LINEAR) * l + cv2.resize(b, (w0, h0), interpolation=cv2.INTER_LINEAR)
def soft_knee(x, a, s, k=.8):
    """slope 1 up to a, slope s after it, smooth over about k stops"""
    return x - (1 - s) * k * np.logaddexp(0, (x - a) / k)
def local_adapt(v, over):
    """eyes adapt per region: bright windows come down, dark corners come up. While the eye is still behind (over>0 = blinded) it cannot do that yet."""
    l = np.log2(np.maximum(lum(v), 1e-5) / .18); l = np.clip(l, -10, 7); b = guided_base(l, v.shape[1]); r = 1 - .62 * float(np.clip(over / 2.2, 0, 1)); hi, lo = 1 - (1 - P["la_hi"]) * r, P["la_lo"]
    c = soft_knee(b, P["la_a"], hi); c = -soft_knee(-c, -P["la_b"], lo); return np.exp2(c - b).astype(np.float32)[:, :, None], b

def tone(v, desat=0.0):
    """cone response (Naka-Rushton) per channel after a little cross-talk, so strong light bleaches to white the way eyes and good film do. In: exposed linear. Out: display-coded 0..1"""
    d = P["inset"]; M = (1 - d) * np.eye(3, dtype=np.float32) + d * np.float32([[.34, .52, .14]] * 3); a = cv2.transform(v * np.float32(P["warm"]), M); n = P["n"]; s = .18 * ((1 - P["mid"]) / P["mid"]) ** (1 / n)
    R = lambda x: 1 / (1 + cv2.pow(s / np.maximum(x, 1e-6), n)); y = R(a); L = lum(a); yl = R(L); k = np.maximum(a / np.maximum(L, 1e-6)[:, :, None], 0)     # hue-true version, mixed in so that greens don't slide to yellow or skies to cyan
    e = yl[:, :, None] ** 1.0 * cv2.pow(k, .47); w = P["hue_mix"] * (1 - ss(.70, .95, yl))[:, :, None]; y = y * (1 - w) + e * w
    y = (y - P["black"]) / (P["white"] - P["black"]); g = lum(y.astype(np.float32))[:, :, None]; S = P["sat"] * (1 - .55 * desat) * (1 - .30 * ss(.80, 1.0, g)); c = (y - g) * S
    m = np.max(np.abs(c), 2, keepdims=True); c *= 1 / (1 + np.maximum(m - .22, 0) * 1.5)                                             # very pure colours are pulled in: nothing in a backyard is neon
    gr = np.maximum(c[:, :, 1:2] - np.maximum(c[:, :, 0:1], c[:, :, 2:3]), 0); c[:, :, 0:1] += gr * P["leaf"]; c[:, :, 1:2] -= gr * P["leaf"] * .3    # emerald -> the yellower green that leaves and lawns really photograph as
    return (g + c).astype(np.float32)

def lids(w, h, hfov, b, t):
    """share of light that still gets past the lids, for lid closure b 0..1. Lids sit millimetres from the pupil, so their edge is a broad soft shadow."""
    X, Y, Z = grid(w, h, hfov); el = np.degrees(np.arcsin(Y)); az = np.degrees(np.arctan2(X, Z)); up = 43 - 60 * b - .0085 * (az - 4) ** 2 * (.55 + .45 * b); lo = -44 + 27 * b + .006 * (az + 3) ** 2
    fan = az * (1 + .012 * (el - up)); lash = np.zeros_like(az)      # lashes fan out from the lid edge, far out of focus: only a slightly uneven border is left of them
    for f, p, k in ((.31, .3, 1.0), (.47, 1.9, .8), (.71, 4.1, .55), (.17, 2.2, 1.0)): lash += k * np.sin(2 * math.pi * f * .55 * fan + p + 1.3 * np.sin(.11 * az + p))
    e = (up - el) + lash * .62 * float(ss(.25, .6, b)); T = 1 / (1 + np.exp(-np.clip(e / 3.4, -40, 40))); T = T / (1 + np.exp(-np.clip((el - lo) / 3.6, -40, 40))); return (T * (1 - ss(.80, 1, b))).astype(np.float32)

@functools.lru_cache(1)
def floater_tex():
    """two or three wisps, 320x320 = 16 deg, dark thread with a brighter rim"""
    r = np.random.default_rng(12); im = np.zeros((640, 640), np.float32)
    for n, x, y, l in ((42, 200, 230, 5.5), (26, 390, 330, 4.5), (16, 300, 480, 4)):
        a = r.uniform(0, 6.28); p = [(x, y)]
        for _ in range(n): a += r.normal(0, .33); x += l * math.cos(a); y += l * math.sin(a); p.append((x, y))
        cv2.polylines(im, [np.int32(np.array(p) * 16)], False, 1.0, 3, cv2.LINE_AA, 4)
    for _ in range(5): cv2.circle(im, tuple(int(v) for v in r.uniform(180, 460, 2)), int(r.uniform(4, 8)), .7, 2, cv2.LINE_AA)
    a = gb(im, 3.4); return cv2.resize(1.9 * a - 1.25 * gb(im, 8), (320, 320), interpolation=cv2.INTER_AREA)

def noise(w, h, frame, y, gain):
    """sensor-like grain: strongest in the lower mids, almost gone in the whites, more when the eye is straining in the dark. New every frame, same for the same frame."""
    r = np.random.Generator(np.random.SFC64([20261221, int(frame)])); k = w / 1920; n = r.standard_normal((h, w), np.float32); n = .80 * n + .75 * gb(n, .75 * max(k, .6)); c = r.standard_normal((h // 2, w // 2, 3), np.float32); c = cv2.resize(gb(c, .9), (w, h), interpolation=cv2.INTER_LINEAR) * 2.1
    c -= lum(c)[:, :, None]; yy = np.clip(y, 0, 1); a = P["noise"] * (.30 + 1.15 * np.exp(-((yy - .24) / .26) ** 2)) * (1 - .75 * ss(.75, 1, yy)) * np.clip(np.exp2(.34 * gain), .7, 2.6); return a[:, :, None] * (n[:, :, None] + P["chroma"] * c)

def sun_seen(rgb, sv, hf):
    """visible part of the sun disc 0..1 in this picture, None when the disc is not completely inside it"""
    h, w = rgb.shape[:2]; k = w / 1920; c = project(sv, w, h, round(float(hf), 3)); rad = math.radians(.2665) * focal(w, round(float(hf), 3)); m = 45 * k
    if not c or not (m < c[0] < w - m and m < c[1] < h - m): return None
    R = int(rad * 3) + 3; a = rgb[max(0, int(c[1]) - R):int(c[1]) + R + 1, max(0, int(c[0]) - R):int(c[0]) + R + 1]; return min(1.0, float(np.clip((lum(a) - 200) / (SUN_RADIANCE * .9), 0, 1).sum()) / (math.pi * rad ** 2 / max(sv[2], .2) ** 3))

def finish(rgb, st, debug=None):
    """rgb: scene-linear Rec.709 float32. st: see post/adapt.py state(). Returns display-coded float32 0..1 (sRGB)"""
    h, w = rgb.shape[:2]; k = w / 1920; hf = round(float(st["hfov"]), 3); t = (st["frame"] - 1) / 30; img = np.maximum(rgb, 0).astype(np.float32); sun = st.get("sun"); dbg = (lambda n, a: debug.__setitem__(n, a.copy())) if debug is not None else (lambda n, a: None)
    # --- the sun itself: measured in this very frame when it is in view, so leaves crossing it make the glare flicker
    core = None; vis = slow = 0.0; sv = None
    if sun:
        sv = sun["view"]; vis = slow = float(sun.get("vis", 0)); c = project(sv, w, h, hf); rad = math.radians(.2665) * focal(w, hf)
        if c and -30 * k < c[0] < w + 30 * k and -30 * k < c[1] < h + 30 * k:
            R = int(rad * 3) + 3; x0, x1, y0, y1 = max(0, int(c[0]) - R), min(w, int(c[0]) + R + 1), max(0, int(c[1]) - R), min(h, int(c[1]) + R + 1)
            if x1 > x0 and y1 > y0:
                a = img[y0:y1, x0:x1]; m = np.clip((lum(a) - 200) / (SUN_RADIANCE * .9), 0, 1); cz = max(sv[2], .2); area = math.pi * rad ** 2 / cz ** 3; edge = float(ss(-2, 45, min(c[0], w - c[0], c[1], h - c[1]) / k)); vis = min(1.0, float(m.sum()) / area) * edge + vis * (1 - edge)      # hand over smoothly to LIGHT's number when the sun leaves the frame
                core = (m, (x0, x1, y0, y1)); img[y0:y1, x0:x1] = np.minimum(a, 200)
    veil, tot = scatter(np.minimum(img, 400), hf, P["glare"]); out = img * (1 - tot) + veil; dbg("veil", veil)
    if core is not None: m, (x0, x1, y0, y1) = core; out[y0:y1, x0:x1] += m[:, :, None] * P["sun_core"] * np.float32((1, .96, .86))
    if sun and max(vis, slow) > .002:
        slow = slow if sun.get("timed") else vis; E = np.float32(sun["irradiance"]); q = 4 if w >= 1200 else 2; lw, lh = w // q, h // q; th = angle(lw, lh, hf, sv); front = float(ss(75, 48, math.degrees(math.acos(np.clip(sv[2], -1, 1)))))     # brow and cheek shade the eye when the sun is far to the side
        G = lambda u: 2.6 / (u + .25) ** 3 + 5 / (u + .4) ** 2 + .12 / u; near = G(np.maximum(th, .30)); wide = G(np.sqrt(th * th + 49.0))     # wide = the same veil with a flat 7 degree middle
        cor, las = corona(lw, lh, hf, sv, t, st["blink"][len(st["blink"]) // 2])
        g = (((near - wide) * P["sun_glare"] + cor * .085 * P["corona"] + las * .34 * P["lashes"]) * vis + wide * P["sun_glare"] * (.20 * vis + .35 * slow)) * front      # next to the sun the glow flickers with the leaves, the wide veil follows the slower retina: no strobing, no hole when a leaf covers the sun
        g = cv2.resize(g.astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC)[:, :, None]; out += g * E * np.float32(P["glare_warm"]); dbg("sunveil", g * E)
    out *= 2.0 ** st["ev"]
    # --- where he looks is sharp, the far edge of vision is a touch soft
    gz = st.get("gaze", (0, 0)); gd = np.array([math.tan(math.radians(gz[0])), math.tan(math.radians(gz[1])), 1.0]); ec = angle(w, h, hf, gd / np.linalg.norm(gd))
    if P["fringe"]:
        f = P["fringe"]; x, y = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32)); cx, cy = (w - 1) / 2, (h - 1) / 2
        for ch, s in ((0, 1 - f), (2, 1 + f)):      # on compressed values and never outside the neighbouring pixels: next to the 25000 of the sun a plain cubic swings below zero (cyan leaf edges)
            v = np.maximum(out[:, :, ch], 0); v = v / (v + 1); r = cv2.remap(v, cx + (x - cx) * s, cy + (y - cy) * s, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); K = np.ones((3, 3), np.uint8)
            r = np.minimum(np.clip(r, cv2.erode(v, K), cv2.dilate(v, K)), .99999); out[:, :, ch] = r / (1 - r)
    s2 = (P["blur"] * k * ss(P["blur0"], P["blur1"], ec)) ** 2 + (.18 * k * max(0, st.get("dark", 0))) ** 2; a1, a2 = .75 * k, 1.6 * k; b1, b2 = gb(out, a1), gb(out, a2); w1 = np.clip(s2 / a1 ** 2, 0, 1); w2 = np.clip((s2 - a1 ** 2) / (a2 ** 2 - a1 ** 2), 0, 1)[:, :, None]
    out = (out + (b1 - out) * w1[:, :, None]) * (1 - w2) + b2 * w2
    out *= np.exp2(-P["vignette"] * ss(20, 47, angle(w, h, hf, (0, 0, 1.0))))[:, :, None]
    # --- adaptation inside the picture
    dark = max(0.0, st.get("dark", 0)); g, base = local_adapt(out, st.get("over", 0)); dbg("gain", g[:, :, 0]); out *= g
    if st.get("tint") is not None:      # eyes discount the colour of the room light, per region: warm room walls calm down, the garden in the window keeps its own colour
        c = np.asarray(st["tint"], np.float32); c = c / float(LUMA @ c); out *= np.exp(-P["colour_adapt"] * np.log(c) * (1 - ss(.1, 1.9, base))[:, :, None]).astype(np.float32)
    if dark > 0: L = lum(out)[:, :, None]; m = .30 * min(1, dark / 2.5) * (1 - ss(.02, .30, L)); out = out + (L * np.float32((.93, 1.0, 1.10)) - out) * m + np.float32((.0030, .0029, .0032)) * min(2.5, dark)     # still blind from outside: colours drained, blacks milky
    # --- spots left on the retina by the sun, then floaters, both locked to the eye
    lw, lh = w // 8, h // 8
    if P["after"] and st.get("after"):
        a = np.zeros((lh, lw), np.float32)
        for vx, vy, vz, wt in st["after"]:
            th = angle(lw, lh, hf, (vx, vy, vz)); a += wt * np.exp(-.5 * (th / .62) ** 2)
        a = cv2.resize(1 - np.exp(-a), (w, h), interpolation=cv2.INTER_CUBIC)[:, :, None] * P["after"]; out *= 1 - a * np.float32((.75, 1.12, .92))
    if P["floater"] and st.get("floater"):
        T = floater_tex(); s = focal(w, hf) * math.radians(16) / 320; ox, oy = w * .56 + math.radians(st["floater"][0]) * focal(w, hf), h * .40 - math.radians(st["floater"][1]) * focal(w, hf); M = np.float32([[s, 0, ox - 160 * s], [0, s, oy - 160 * s]]); f = cv2.warpAffine(T, M, (w, h), flags=cv2.INTER_LINEAR)
        L = cv2.resize(np.log2(lum(out) / .18 + 1e-3), (lw, lh), interpolation=cv2.INTER_AREA); sd = np.sqrt(np.maximum(gb(L * L, 5) - gb(L, 5) ** 2, 0)); m = ss(-.3, .7, gb(L, 3)) * (1 - ss(.10, .45, sd)); out *= 1 - (P["floater"] * f * cv2.resize(gb(m.astype(np.float32), 2), (w, h)))[:, :, None]
    # --- lids, averaged over the open shutter
    if max(st["blink"]) > .02:
        q = 4 if w >= 1200 else 2; T = np.mean([lids(w // q, h // q, hf, min(1, b), t) for b in st["blink"]], 0); T = cv2.resize(T, (w, h), interpolation=cv2.INTER_CUBIC)[:, :, None]; amb = float(st["amb"]) * 2.0 ** st["ev"]; red = np.float32((1.0, .23, .10)) * P["lid_k"] * amb * (.25 + st.get("facesun", 0) * float(ss(.35, .85, np.mean(st["blink"])))); out = out * T + red * (1 - T)
    y = tone(out, .5 * min(1, dark / 3)); Y = lum(y); dbg("toned", y)
    # --- a real sensor's mild edge sharpening, limited so it never rings
    if P["sharp"]: Y1 = gb(Y, .85 * k); d = np.clip((Y - Y1) * P["sharp"] * 2.2, -.045, .035); y = y + d[:, :, None]
    y = y + noise(w, h, st["frame"], Y, st.get("strain", 0) + np.log2(np.maximum(g[:, :, 0], .25))); return np.clip(y, 0, 1).astype(np.float32)
