"""Takes the faint crawling of soft patches out of plain walls. The denoiser guesses the large, soft part of the light anew in every frame (about 1 level of 255, patches 50-100 px): invisible in a still, visible as boiling in a film.
Idea and first test: CRITIC (work/CRITIC/stab.py). Only the soft part of the light (coarser than ~4 px) is averaged over R frames before and after, laid over each other with the exact turn of the head (camera.json) and a small global fit for
the step he takes meanwhile, and only where the frames agree within a few percent: leaves, moving shadows, anything that moves or changes stays as rendered. Fine detail always comes from the frame itself. VISION owns this file."""
import os, sys, collections
import numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import fill
R, S, SIG = 4, 4, 2.6; LO, HI = .055, .11      # frames to each side, size of the soft picture 1/S, weight falls off over time, agreement in stops: full below LO, none above HI
def soft(rgb): h, w = rgb.shape[:2]; return cv2.resize(cv2.GaussianBlur(np.log2(np.maximum(rgb, 1e-4)).astype(np.float32), (0, 0), S), (w // S, h // S), interpolation=cv2.INTER_AREA)
def eight(l): g = l @ np.float32([.3, .5, .2]); m = cv2.GaussianBlur(g, (0, 0), 20); return np.clip(128 + (g - m) * 40, 0, 255).astype(np.uint8)
class Calm:
    """read(f) -> linear picture or None. Keeps the last soft pictures, so frames in order cost one extra read each"""
    def __init__(s, read, cam): s.read, s.cam, s.mem = read, cam, collections.OrderedDict()
    def low(s, f, rgb=None):
        if f not in s.mem:
            a = rgb if rgb is not None else s.read(f); l = None if a is None else soft(a); s.mem[f] = None if l is None else (l, cv2.resize(eight(l), None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA))
            while len(s.mem) > 4 * R + 4: s.mem.popitem(last=False)
        return s.mem[f]
    def turned(s, g, f, shape):
        """soft picture of frame g as seen from frame f, and where it is valid"""
        q = s.low(g)
        if q is None: return None
        l, e = q; h, w = shape; x, y = fill.turn_map(fill.seen(s.cam, g), fill.seen(s.cam, f), w, h); a = np.degrees(np.arccos(np.clip((np.trace(fill.rot(s.cam[g - 1][3:7]).T @ fill.rot(s.cam[f - 1][3:7])) - 1) / 2, -1, 1)))
        if a > 12: return None
        t = s.low(f)[1]; e2 = cv2.remap(cv2.resize(e, (w, h)), x, y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); M = np.eye(2, 3, dtype=np.float32); e2 = cv2.resize(e2, (w // 2, h // 2), interpolation=cv2.INTER_AREA)
        try:
            _, M = cv2.findTransformECC(t, e2, M, cv2.MOTION_AFFINE, (3, 25, 1e-4), None, 5)
            if abs(M[:, :2] - np.eye(2)).max() > .08 or abs(M[:, 2]).max() > 25: M = np.eye(2, 3, dtype=np.float32)      # nonsense fit
        except cv2.error: M = np.eye(2, 3, dtype=np.float32)
        M[:, 2] *= 2; X, Y = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32)); u = M[0, 0] * X + M[0, 1] * Y + M[0, 2]; v = M[1, 0] * X + M[1, 1] * Y + M[1, 2]
        x2, y2 = cv2.remap(x, u, v, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE), cv2.remap(y, u, v, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); ok = fill.inside(x2, y2, w, h) * fill.inside(u, v, w, h); return cv2.remap(l, x2, y2, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE), ok
    def __call__(s, f, rgb):
        """rgb of frame f with calmed soft light"""
        l = s.low(f, rgb)[0]; h, w = l.shape[:2]; num, den = np.zeros_like(l), np.ones((h, w), np.float32)
        for g in range(max(1, f - R), min(len(s.cam), f + R) + 1):
            if g == f: continue
            q = s.turned(g, f, (h, w))
            if q is None: continue
            d = q[0] - l; e = cv2.GaussianBlur(np.abs(d).max(2), (0, 0), 3); m = np.clip((HI - e) / (HI - LO), 0, 1) * q[1] * np.float32(np.exp(-.5 * ((g - f) / SIG) ** 2)); num += d * m[..., None]; den += m
        d = cv2.GaussianBlur(num / den[..., None], (0, 0), 1); return (rgb * np.exp2(cv2.resize(d, rgb.shape[1::-1], interpolation=cv2.INTER_CUBIC))).astype(np.float32)
