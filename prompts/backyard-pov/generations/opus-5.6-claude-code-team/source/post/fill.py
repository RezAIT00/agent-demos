"""Makes frames that were not rendered in time out of their rendered neighbours, as ordinary linear EXRs, so develop.py gives them their own exposure, glare, noise and lids like any other frame. VISION owns this file.
  python post/fill.py --exr render/frames --out render/filled --core render/scene_vN/core [--frames 1-1800] [--jobs 3] [--far 6]      (develop.py --fill render/filled calls it when the render is over)
How: the turn of the head is known exactly (camera.json), so both neighbours are first turned into the missing view; only what is left (steps, leaves, his legs) is estimated by optical flow in both directions and
moved part of the way, following his real path between the two frames. Blended in log light, where one neighbour is covered or outside the picture the other one counts. Never touches render/frames."""
import sys, os, json, time, math, subprocess
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np, cv2
def rot(q): w, x, y, z = np.asarray(q, float) / np.linalg.norm(q); return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
def seen(cam, f, half=.25):
    """camera row of film frame f as the blurred picture shows it: pose averaged over the open shutter. When the head speeds up that is several pixels away from the pose at the frame itself"""
    r = [float(v) for v in cam[f - 1]]; q = np.array(r[3:7]); e = [np.array(cam[max(0, min(len(cam) - 1, g))][3:7], float) for g in (f - 2, f)]; m = np.zeros(4)
    for n in e:
        n = n if n @ q > 0 else -n
        for u in (np.arange(8) + .5) / 8 * half: v = q + (n - q) * u; m += v / np.linalg.norm(v)
    r[3:7] = m / np.linalg.norm(m); return r
def turn_map(ca, cf, w, h):
    """where a pixel of the view of camera row cf lies in the picture taken with row ca (rotation only)"""
    fo = lambda c: w / 2 / math.tan(math.radians(float(c[7])) / 2); x, y = np.meshgrid(np.arange(w, dtype=np.float64) + .5 - w / 2, h / 2 - .5 - np.arange(h, dtype=np.float64)); d = np.stack([x / fo(cf), y / fo(cf), -np.ones_like(x)], -1) @ (rot(ca[3:7]).T @ rot(cf[3:7])).T
    z = np.minimum(d[..., 2], -1e-3); return (d[..., 0] / -z * fo(ca) + w / 2 - .5).astype(np.float32), (h / 2 - .5 - d[..., 1] / -z * fo(ca)).astype(np.float32)
def enc(a): return np.log2(np.maximum(a, 0) + 2 ** -8).astype(np.float32)
def dec(a): return np.maximum(np.exp2(a) - 2 ** -8, 0).astype(np.float32)
def warp(a, mx, my): r = cv2.remap(a, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); lo = cv2.remap(cv2.erode(a, np.ones((3, 3), np.uint8)), mx, my, cv2.INTER_NEAREST, borderMode=cv2.BORDER_REPLICATE); hi = cv2.remap(cv2.dilate(a, np.ones((3, 3), np.uint8)), mx, my, cv2.INTER_NEAREST, borderMode=cv2.BORDER_REPLICATE); return np.clip(r, lo, hi)
def inside(mx, my, w, h): return np.clip(np.minimum(np.minimum(mx, w - 1 - mx), np.minimum(my, h - 1 - my)) / 3 + 1, 0, 1).astype(np.float32)
def flow(a, b):
    """a(x) = b(x + flow), on 8 bit pictures made alike in light"""
    d = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); d.setFinestScale(0); d.setUseSpatialPropagation(True); return d.calc(a, b, None)
def gray(l):
    g = l @ np.float32([.3, .5, .2]); lo, hi = np.percentile(g[::7, ::7], (1, 99)); m = cv2.GaussianBlur(g, (0, 0), 24); return np.clip(128 + (g - m) * 30 + (np.clip(m, lo, hi) - (lo + hi) / 2) * 60 / max(hi - lo, .5), 0, 255).astype(np.uint8)
def between(A, B, ca, cb, cf, t, steps=(24, 12, 6, 3, 1), lam=.012, sig=1.6):
    """A, B linear pictures, camera rows of the two and of the missing frame, t = place in time 0..1 -> linear picture.
    Every pixel tries several motions (both flows, none, the general one, those of its surroundings, half pixel steps) and keeps the one with which the two neighbours agree best"""
    h, w = A.shape[:2]; la, lb = enc(A), enc(B); xa, ya = turn_map(ca, cf, w, h); xb, yb = turn_map(cb, cf, w, h); a, b = warp(la, xa, ya), warp(lb, xb, yb); va, vb = inside(xa, ya, w, h), inside(xb, yb, w, h); x, y = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    v = np.asarray(cb[:3], float) - np.asarray(ca[:3], float); n = float(v @ v); s = t if n < 1e-6 else float(np.clip((np.asarray(cf[:3], float) - np.asarray(ca[:3], float)) @ v / n, 0, 1)); s = t + (s - t) * min(1, n / 1e-4)      # his real path: a step is not evenly fast
    ga, gb = gray(a), gray(b); F, G = flow(ga, gb), flow(gb, ga); at = lambda f, u: cv2.remap(f, x + u[..., 0], y + u[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    # what the matching looks at: light in stops, softly limited, plus the fine structure
    look = lambda l: np.dstack([4 * np.tanh((l - 1) / 4), 1.5 * (l @ np.float32([.3, .5, .2]) - cv2.GaussianBlur(l @ np.float32([.3, .5, .2]), (0, 0), 3))]).astype(np.float32); ka, kb = look(a), look(b)
    def cost(m):      # m = motion from a to b of what is at x in the missing frame
        d = np.abs(at(ka, -s * m) - at(kb, (1 - s) * m)).sum(-1); return cv2.GaussianBlur(np.minimum(d, 4), (0, 0), sig) + lam * np.minimum(np.linalg.norm(m - ref, axis=-1), 30)
    c1 = at(F, -s * F); c1 = at(F, -s * c1); c2 = -at(G, (1 - s) * -G); c2 = -at(G, (1 - s) * c2); ref = cv2.GaussianBlur((c1 + c2) / 2, (0, 0), 12); best = c1; e = cost(c1)
    def take(m):
        nonlocal best, e
        c = cost(m); k = c < e - 1e-4; best = np.where(k[..., None], m, best); e = np.where(k, c, e)
    take(c2); take(np.zeros_like(c1)); take(ref); T = lambda m, dx, dy: cv2.warpAffine(m, np.float32([[1, 0, dx], [0, 1, dy]]), (w, h), borderMode=cv2.BORDER_REPLICATE)
    for r in steps:
        for dx, dy in ((r, 0), (-r, 0), (0, r), (0, -r)): take(T(best, dx, dy))
    for q in (1.0, .5):
        for dx, dy in ((q, 0), (-q, 0), (0, q), (0, -q)): take(best + np.float32([dx, dy]))
    m = np.dstack([cv2.medianBlur(best[..., i].astype(np.float32), 5) for i in (0, 1)]); U, V = -s * m, (1 - s) * m
    pa = warp(a, x + U[..., 0], y + U[..., 1]); pb = warp(b, x + V[..., 0], y + V[..., 1])
    ea = np.linalg.norm(at(F, U) - m, axis=-1); eb = np.linalg.norm(at(G, V) + m, axis=-1)      # does the neighbour's own flow agree with this motion? if not, something else is in front there
    wa = (1 - t) * np.exp(-(ea / 2.5) ** 2) * cv2.remap(va, x + U[..., 0], y + U[..., 1], cv2.INTER_LINEAR) + 1e-3 * (1 - t) + 1e-7; wb = t * np.exp(-(eb / 2.5) ** 2) * cv2.remap(vb, x + V[..., 0], y + V[..., 1], cv2.INTER_LINEAR) + 1e-3 * t + 1e-7
    k = wa / (wa + wb); d = cv2.GaussianBlur(np.abs(pa - pb).mean(-1), (0, 0), 2.0); c = np.clip((d - .10) / .25, 0, 1); K = cv2.GaussianBlur(k.astype(np.float32), (0, 0), 2.0); k = k * (1 - c) + 1 / (1 + np.exp(np.clip(-(K - .5 + (1e-3 if t <= .5 else -1e-3)) * 40, -30, 30))) * c
    k = cv2.GaussianBlur(k.astype(np.float32), (0, 0), .8)[..., None]; return dec(pa * k + pb * (1 - k))
def neighbours(f, have, far): a = next((g for g in range(f - 1, f - far - 1, -1) if g in have), None); b = next((g for g in range(f + 1, f + far + 1) if g in have), None); return a, b
def make(f, a, b, exr, cam):
    import exrio; rd = lambda g: np.nan_to_num(exrio.read(os.path.join(exr, f"f{g:04d}.exr"))[0], nan=0, posinf=65504, neginf=0)
    if a and b: return between(rd(a), rd(b), seen(cam, a), seen(cam, b), seen(cam, f), (f - a) / (b - a))
    g = a or b; A = rd(g); h, w = A.shape[:2]; return dec(warp(enc(A), *turn_map(seen(cam, g), seen(cam, f), w, h)))
def main():
    av = sys.argv[1:]; o = lambda n, d=None: av[av.index("--" + n) + 1] if "--" + n in av else d; import exrio; from develop import frames, say, die_with
    exr, out, core, far = o("exr"), o("out"), o("core"), int(o("far", 6)); fr = frames(o("frames", "1-1800")); os.makedirs(out, exist_ok=True); cam = json.load(open(os.path.join(core, "camera.json")))["data"]; die_with(o("parent"))
    n = int(o("jobs", 1)); i = int(o("part", 0))
    if n > 1 and "--part" not in av: P = [subprocess.Popen([sys.executable, "-u", os.path.abspath(__file__), *av, "--part", str(j)] + ([] if "--parent" in av else ["--parent", str(os.getpid())]), stdout=sys.stdout, stderr=sys.stderr, creationflags=0x4000 | 0x08000000) for j in range(n)]; sys.exit(max(p.wait() for p in P))
    have = {f for f in fr if os.path.exists(os.path.join(exr, f"f{f:04d}.exr"))}; todo = [f for f in fr if f not in have][i::n]; cv2.setNumThreads(2)
    for f in todo:
        p = os.path.join(out, f"f{f:04d}.exr"); a, b = neighbours(f, have, far); t = time.time()
        if os.path.exists(p): continue
        if not (a or b): say("no neighbour for", f); continue
        try: exrio.write(p + ".t.exr", make(f, a, b, exr, cam), codec="dwaa:45"); os.replace(p + ".t.exr", p); say("FILLED", f, "from", a, b, f"{time.time() - t:.1f}s")
        except Exception as x: say("FILL failed", f, repr(x)[:300])
if __name__ == "__main__": main()
