"""LOOK grade: scene-linear EXR (Combined + Mist) -> final display PNG. Pure function of (pixels, shot, frame): no auto anything.
  python post/grade.py --shot S06 --frames 1,40 --in a.exr b.exr --out a.png b.png [--set grain=0,exposure=.3]
  python post/grade.py --shot S06 --in-dir render/S06/exr --out-dir render/S06/png [--jobs 10] [--missing]
Settings: post/grade.json, "base" + one block per shot. Radii are in 1080p pixels and scale with the picture width."""
import os, sys, json, argparse, re, glob, zlib, time
os.environ.setdefault("OPENCV_IO_ENABLE_OPENEXR", "1"); os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")   # memory per thread
import numpy as np, cv2
from numba import njit
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)

def settings(shot, extra=None):
    d = json.load(open(os.path.join(HERE, "grade.json"))); return {**d["base"], **d.get(shot, {}), **(extra or {})}

DEPTH = {}      # path -> depth pass of the file read last (read() keeps its old two results for other people's tools)
def read(path):
    """-> rgb float32 HxWx3, mist HxW or None"""
    if not path.lower().endswith(".exr"):
        a = cv2.imread(path, cv2.IMREAD_UNCHANGED); s = 65535. if a.dtype == np.uint16 else 255.
        a = a[..., 2::-1].astype(np.float32) / s
        return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4).astype(np.float32), None
    import OpenEXR
    with OpenEXR.File(path, separate_channels=True) as f:
        ch = {}
        for p in f.parts:
            for k, c in p.channels.items(): ch[k] = np.asarray(c.pixels)
    def pick(s, pref=()):
        ks = [k for k in ch if k == s or k.endswith("." + s)]
        for w in pref:
            for k in ks:
                if w in k: return ch[k]
        return ch[ks[0]] if ks else None
    rgb = np.stack([pick(c, ("Combined",)) for c in "RGB"], -1).astype(np.float32)
    mk = [k for k in ch if "mist" in k.lower()]; dk = [k for k in ch if "depth" in k.lower()]; DEPTH.clear()
    if dk: DEPTH[path] = np.asarray(ch[dk[0]], np.float32)
    return np.nan_to_num(rgb, nan=0., posinf=60., neginf=0.), (np.asarray(ch[mk[0]], np.float32) if mk else None)

def blur(a, s):
    """wide gaussian on a reduced copy (stable: area down, linear up)"""
    if s < .3: return a
    k = max(1, int(s / 2.5)); h, w = a.shape[:2]
    if k > 1:
        b = cv2.resize(a, (max(8, w // k), max(8, h // k)), interpolation=cv2.INTER_AREA)
        return cv2.resize(cv2.GaussianBlur(b, (0, 0), s / k, borderType=cv2.BORDER_REPLICATE), (w, h), interpolation=cv2.INTER_LINEAR)
    return cv2.GaussianBlur(a, (0, 0), s, borderType=cv2.BORDER_REPLICATE)

@njit(cache=True, fastmath=True)
def finish(a, g, vig, con, piv, sat, toe, sh, hi, calm, gr, gc, out):
    """AgX-style film curve, colour, grain. a linear HxWx3 (changed), g noise HxWx3"""
    H, W, _ = a.shape
    for y in range(H):
        dy = (y + .5 - H / 2) / (W / 2)
        for x in range(W):
            dx = (x + .5 - W / 2) / (W / 2); v = 1 / (1 + vig * (dx * dx + dy * dy)) ** 2
            r, gg, b = a[y, x, 0] * v, a[y, x, 1] * v, a[y, x, 2] * v
            c = (0.842479 * r + 0.0784336 * gg + 0.0792237 * b, 0.0423303 * r + 0.878469 * gg + 0.0791661 * b, 0.0423757 * r + 0.0784336 * gg + 0.879142 * b)
            t = [0., 0., 0.]
            for i in range(3):
                q = (np.log2(max(c[i], 1e-9)) + 12.47393) / 16.5; q = min(1., max(0., q)); q2 = q * q; q4 = q2 * q2
                t[i] = 15.5 * q4 * q2 - 40.14 * q4 * q + 31.96 * q4 - 6.868 * q2 * q + .4298 * q2 + .1191 * q - .00232
            r = 1.19688 * t[0] - .0980209 * t[1] - .0990297 * t[2]; gg = -.0528969 * t[0] + 1.1519 * t[1] - .0989612 * t[2]; b = -.0529716 * t[0] - .0980435 * t[1] + 1.15107 * t[2]
            p = [max(0., r), max(0., gg), max(0., b)]
            for i in range(3):                       # contrast round a pivot: power below, soft shoulder above
                z = p[i]
                p[i] = piv * (z / piv) ** con if z < piv else 1 - (1 - piv) * (max(0., 1 - z) / (1 - piv)) ** con
            L = .2126 * p[0] + .7152 * p[1] + .0722 * p[2]
            s = sat
            if p[2] > p[0]: s *= 1 - calm * min(1., (p[2] - p[0]) / (p[2] + 1e-4) * 1.5)   # keep blue steel, not cyan
            ws = (1 - min(1., L / .55)) ** 1.5; wh = min(1., max(0., (L - .45) / .5))
            n0 = g[y, x, 0]; amp = gr * (.30 + 2.6 * np.sqrt(max(L, 0.) + .002) * max(0., 1 - L) ** .9)
            for i in range(3):
                z = L + (p[i] - L) * s; z *= 1 + (sh[i] - 1) * ws + (hi[i] - 1) * wh
                z = toe * (1 - z) + z + amp * (n0 + gc * g[y, x, 1 + i])
                out[y, x, 2 - i] = np.uint8(min(255., max(0., z * 255 + .5)))

@njit(cache=True, fastmath=True)
def despeckle(a, k, out):
    """Render noise is ONE hot pixel; a real glint is two or more. A pixel may be at most k times its 2nd brightest
    neighbour (+ a floor): a line one pixel wide (spark, rain, hair, blade edge) has two bright neighbours and is left alone."""
    H, W, _ = a.shape; n = 0
    for y in range(H):
        for x in range(W):
            L = max(a[y, x, 0], a[y, x, 1], a[y, x, 2]); f = 1.0
            if L > .12 and 0 < y < H - 1 and 0 < x < W - 1:
                m1 = m2 = m3 = 0.0
                for j in range(-1, 2):
                    for i in range(-1, 2):
                        if i or j:
                            q = max(a[y + j, x + i, 0], a[y + j, x + i, 1], a[y + j, x + i, 2])
                            if q > m1: m3 = m2; m2 = m1; m1 = q
                            elif q > m2: m3 = m2; m2 = q
                            elif q > m3: m3 = q
                lim = k * m2 + .04
                if L > lim: f = lim / L; n += 1
            for c in range(3): out[y, x, c] = a[y, x, c] * f
    return n

def noise(h, w, seed, px, k):
    rng = np.random.Generator(np.random.SFC64(seed)); a = rng.standard_normal((h, w, 4), dtype=np.float32); s = px * k * .62
    if s > .25:
        a = cv2.GaussianBlur(a, (0, 0), s); a /= a[::7, ::7].std()
    return a

def grade(rgb, mist, shot, frame, extra=None, depth=None):
    S = settings(shot, extra); h, w = rgb.shape[:2]; k = w / 1920.
    a = np.clip(rgb, 0, S["clip"]).astype(np.float32)
    if S["despeckle"]: b = np.empty_like(a); despeckle(a, float(S["despeckle"]), b); a = b
    if S.get("haze") and mist is not None and depth is not None:      # the air between lens and set, instead of a rendered volume
        import haze; a = haze.add(a, mist, depth, shot, frame, S["haze"])
    if S["fog"] > 0 and mist is not None:
        m = (np.clip(mist, 0, 1) ** S["fog_pow"] * S["fog"])[..., None]; a = a * (1 - m) + np.asarray(S["fog_rgb"], np.float32) * m
    a *= np.asarray([2 ** (S["exposure"] + S["temp"]), 2 ** (S["exposure"] + S["tint"]), 2 ** (S["exposure"] - S["temp"])], np.float32)
    if S["shade"]:                                   # opens the shadow side by so many stops, highlights and true black stay
        Y = cv2.GaussianBlur(a.max(-1), (0, 0), 3 * k); a *= (2 ** (S["shade"] / (1 + (Y / S["shade_knee"]) ** 2)))[..., None]
    if S["roll"]:                                    # highlight roll-off before the lens: 1 stays ~.9, 10 becomes ~4.7
        Y = a.max(-1, keepdims=True); a = a / (1 + Y / S["roll"])
    if S["ca"]:
        for i, z in ((0, 1 + S["ca"]), (2, 1 - S["ca"])):
            M = np.float32([[z, 0, (1 - z) * (w - 1) / 2], [0, z, (1 - z) * (h - 1) / 2]])
            a[..., i] = cv2.warpAffine(a[..., i], M, (w, h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    if S["soft"]: a = cv2.GaussianBlur(a, (0, 0), max(.2, S["soft"] * k))
    if S["glare"]:                                   # lens glare: energy moved, not added; narrow to very wide
        ws = np.array([.46, .27, .17, .10]) * np.array([1, 1, 2 * S["glare_wide"], 2 * S["glare_wide"]]); ws /= ws.sum()
        gl = sum(float(q) * blur(a, s * k) for q, s in zip(ws, (4, 16, 60, 200))); a = a * (1 - S["glare"]) + gl * S["glare"]
    if S["halation"]:                                # light through the film base: red first, a little orange
        Y = a.max(-1); e = np.maximum(Y - S["hal_knee"], 0); e = e / (1 + e / 12); hl = .65 * blur(e, S["hal_px"] * k) + .35 * blur(e, S["hal_px"] * 3 * k)
        a += (hl * S["halation"])[..., None] * np.float32([1.0, .30, .08])
    out = np.empty((h, w, 3), np.uint8); seed = zlib.crc32(f"{shot}:{int(frame)}".encode())
    finish(a, noise(h, w, seed, S["grain_px"], k), S["vignette"], S["contrast"], S["pivot"], S["sat"], S["toe"], np.float64(S["shadow_rgb"]), np.float64(S["high_rgb"]),
           S["blue_calm"], S["grain"], S["grain_chroma"], out)
    return out

def job(t):
    src, dst, shot, frame, extra = t; cv2.setNumThreads(1); rgb, m = read(src); o = grade(rgb, m, shot, frame, extra, DEPTH.get(src))
    os.makedirs(os.path.dirname(os.path.abspath(dst)), exist_ok=True); tmp = dst + f".{os.getpid()}.png"; cv2.imwrite(tmp, o, [cv2.IMWRITE_PNG_COMPRESSION, 2])
    for i in range(40):          # somebody may be reading the old picture
        try: os.replace(tmp, dst); return dst
        except PermissionError:
            if i == 39: os.remove(tmp); raise
            time.sleep(.25)

def main():
    p = argparse.ArgumentParser(); p.add_argument("--shot", default="base"); p.add_argument("--frames"); p.add_argument("--in", dest="i", nargs="*"); p.add_argument("--out", nargs="*")
    p.add_argument("--in-dir"); p.add_argument("--out-dir"); p.add_argument("--jobs", type=int, default=8); p.add_argument("--missing", action="store_true"); p.add_argument("--set", default="")
    z = p.parse_args(); ex = {k: float(v) for k, v in (q.split("=") for q in z.set.split(",") if q)}
    src = z.i or sorted(glob.glob(os.path.join(z.in_dir, "*.exr"))); num = lambda f: int((re.findall(r"\d+", os.path.splitext(os.path.basename(f))[0]) or [0])[-1])
    fr = [int(float(f)) for f in z.frames.split(",")] if z.frames else [num(f) for f in src]
    dst = z.out or [os.path.join(z.out_dir, os.path.splitext(os.path.basename(f))[0] + ".png") for f in src]
    if not len(src) == len(dst) == len(fr): sys.exit(f"grade: {len(src)} inputs, {len(dst)} outputs, {len(fr)} frames do not match")
    T = [(s, d, z.shot, f, ex) for s, d, f in zip(src, dst, fr) if not (z.missing and os.path.exists(d) and os.path.getmtime(d) > os.path.getmtime(s))]
    t = time.time(); n = min(z.jobs, 4, len(T))   # 4 = DIRECTOR's memory limit
    if n > 1:
        import multiprocessing as mp
        job(T[0])
        with mp.Pool(n) as P: [None for _ in P.imap_unordered(job, T[1:])]
    else: [job(q) for q in T]
    print(f"GRADED {len(T)} frames in {time.time()-t:.1f}s")
if __name__ == "__main__": main()
