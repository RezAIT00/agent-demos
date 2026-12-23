"""Night sky for the fold -> cache/nightsky.png: a full sphere of real stars and Milky Way (Poly Haven "Rogland Clear Night", CC0), without its landscape and air glow.
Second half of the sphere = the same sky turned by half a turn about the pole of the Milky Way, so the band closes to a full circle. Values are stored as a square root, 1.0 = 6 x the band's mean.
python -I world/night_gen.py            (system Python: numpy, cv2)"""
import os, sys, json, math, time
import numpy as np, cv2
H = os.path.dirname(os.path.abspath(sys.argv[0])); RT = os.path.dirname(H); t0 = time.time(); SRC = os.path.join(H, "downloads", "night_hdri", "rogland_clear_night_8k.hdr")
A = cv2.imread(SRC, cv2.IMREAD_UNCHANGED)[..., ::-1].astype(np.float32); h, w = A.shape[:2]; print("source", A.shape, A.mean((0, 1)), round(time.time() - t0, 1))
# air glow: smooth light by height, measured away from the band and smoothed sideways
S = cv2.resize(A, (512, 256), interpolation=cv2.INTER_AREA); lum = S @ np.array([.21, .72, .07], np.float32)
el = 90 - (np.arange(256) + .5) / 256 * 180; top = int(np.argmin(np.abs(el - 14)))
# band: brightest smooth pixel per column -> great circle by least squares
G = cv2.GaussianBlur(np.pad(lum, ((0, 0), (32, 32)), mode="wrap"), (0, 0), 3)[:, 32:-32]; D = np.empty((256, 512, 3), np.float32); az = (np.arange(512) + .5) / 512 * 2 * np.pi - np.pi; EL, AZ = np.meshgrid(np.radians(el), az, indexing="ij"); D = np.stack([np.cos(EL) * np.cos(AZ), np.cos(EL) * np.sin(AZ), np.sin(EL)], -1)
row = np.median(G, 1, keepdims=True); X = G / row; m = np.zeros_like(X, bool); m[:int(np.argmin(np.abs(el - 24)))] = True; q = np.where(m & (X > np.quantile(X[m], .93)), X, 0) * np.cos(EL)
pts, wt = D[q > 0], q[q > 0]; C = (pts * wt[:, None]).T @ pts; ev, V = np.linalg.eigh(C); pole = V[:, 0]; print("pole of the band", pole.round(3), "eigenvalues", (ev / ev.sum()).round(3))
for _ in range(6): d_ = np.abs(pts @ pole); k = d_ < .22; C = (pts[k] * wt[k][:, None]).T @ pts[k]; pole = np.linalg.eigh(C)[1][:, 0]
off = np.abs(D @ pole); bg = np.empty((256, 512, 3), np.float32)
for c in range(3):
    num = np.where(off > .30, S[..., c], 0); den = (off > .30).astype(np.float32); f = lambda a: cv2.GaussianBlur(np.pad(a, ((0, 0), (170, 170)), mode="wrap").astype(np.float32), (0, 0), 46, sigmaY=5)[:, 170:-170]; bg[..., c] = f(num) / np.maximum(f(den), 1e-3)
A = A - cv2.resize(bg, (w, h), interpolation=cv2.INTER_CUBIC) * .93; A = np.maximum(A, 0)
def patch(o):
    """the corner no turned copy reaches: stars of the opposite half (mirrored top to bottom, 3533 columns over), soft edge"""
    k = (cv2.resize(o, (1024, 512), interpolation=cv2.INTER_AREA).max(2) < .03).astype(np.uint8); k = cv2.morphologyEx(k, cv2.MORPH_OPEN, np.ones((7, 7), np.uint8)); k = cv2.GaussianBlur(cv2.dilate(k, np.ones((25, 25), np.uint8)).astype(np.float32), (0, 0), 5)
    k = np.clip(cv2.resize(k, o.shape[1::-1], interpolation=cv2.INTER_LINEAR) * 1.1 - .05, 0, 1)[..., None]; return o * (1 - k) + np.roll(o[::-1], 3533, 1) * k
W_, H_ = 8192, 4096; out = np.zeros((H_, W_, 3), np.float32); sumw = np.zeros((H_, W_, 1), np.float32)
def rot(ax, a): ax = np.asarray(ax, float) / np.linalg.norm(ax); K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); return np.eye(3) + math.sin(a) * K + (1 - math.cos(a)) * K @ K
ctr = np.cross(pole, np.cross([0, 0, 1.], pole)); ctr /= np.linalg.norm(ctr)              # highest point of the band
R = [np.eye(3)] + [rot(pole, math.radians(q)) for q in (180, 128, -128, 90, -90)] + [rot(ctr, math.pi), rot(pole, math.pi / 2) @ rot(ctr, math.pi), rot(np.cross(ctr, pole), .9), rot(np.cross(ctr, pole), -.9), rot(np.cross(ctr, pole), 2.2), rot(np.cross(ctr, pole), -2.2)]      # turning about the pole keeps the band in one line
for y0 in range(0, H_, 512):
    e_ = np.pi / 2 - (np.arange(y0, y0 + 512) + .5) / H_ * np.pi; a_ = (np.arange(W_) + .5) / W_ * 2 * np.pi - np.pi; E, Z = np.meshgrid(e_, a_, indexing="ij"); d = np.stack([np.cos(E) * np.cos(Z), np.cos(E) * np.sin(Z), np.sin(E)], -1).astype(np.float32); left = np.ones((512, W_, 1), np.float32)
    for i, M in enumerate(R):
        s = d @ M.astype(np.float32); se = np.degrees(np.arcsin(np.clip(s[..., 2], -1, 1))); g = np.clip((se - 21) / 12, 0, 1); g = (g * g * (3 - 2 * g))[..., None]
        if i > 5: g = g * np.clip((np.abs(s @ pole.astype(np.float32)) - .20) / .10, 0, 1)[..., None]                       # filler copies only bring star fields, never a second band
        k = g * left
        if k.max() < 1e-3: continue
        u = (np.arctan2(s[..., 1], s[..., 0]) + np.pi) / (2 * np.pi) * w - .5; v = (90 - se) / 180 * h - .5; out[y0:y0 + 512] += cv2.remap(A, u.astype(np.float32), v.astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_WRAP) * k; left = left - k
    sumw[y0:y0 + 512] = 1 - left
out = np.maximum(out, 0) / np.maximum(sumw, .25); d_ = None
q = np.abs(np.stack(np.meshgrid(np.arange(512), np.arange(256)), -1)[..., 0]) * 0; s_ = cv2.resize(out, (512, 256), interpolation=cv2.INTER_AREA); band = s_[off < .10].mean(); print("band mean", band, "field", s_[off > .4].mean(), "uncovered", float((sumw < .5).mean()))
out = np.sqrt(np.clip(out / band / 6., 0, 1)); out = patch(out); g = np.random.default_rng(1); cv2.imwrite(os.path.join(H, "cache", "nightsky.png"), np.clip(out[..., ::-1] * 255 + g.random(out.shape[:2] + (1,)), 0, 255).astype(np.uint8)); cv2.imwrite(os.path.join(H, "tests", "nightsky_small.jpg"), cv2.resize((out[..., ::-1] * 255).astype(np.uint8), (1600, 800), interpolation=cv2.INTER_AREA))
json.dump(dict(pole=pole.tolist(), top=ctr.tolist()), open(os.path.join(H, "cache", "nightsky.json"), "w")); print("NIGHT", round(time.time() - t0, 1), "s", os.path.getsize(os.path.join(H, "cache", "nightsky.png")) >> 20, "MB")
