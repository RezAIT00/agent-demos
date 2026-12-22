"""Fills a missing frame from its two finished neighbours by optical flow. ASM owns this file.
  python render/gapfill.py --exr render/frames --out render/filled --frames 812,814 [--jobs 3]       writes OUT/fNNNN.exr for every listed frame that --exr does not have
  python render/gapfill.py --test DIR 812     compares the filled frame with the real one in DIR (needs 811, 812, 813) and prints the error
Works on the linear render, before the eye and the grade: the filled frame is then developed as frame N like any other, so blink, exposure and grain are the right ones for that moment and it is not softer than its neighbours."""
import sys, os, time, json
import numpy as np, cv2
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "post"))
def name(f): return f"f{f:04d}.exr"
def show(x, k):
    """8 bit picture for the flow search: exposure k, soft roll-off"""
    y = np.maximum(cv2.transform(x, np.float32([[.2126, .7152, .0722]])), 0) * k; return np.clip(255 * (y / (y + .6)) ** (1 / 2.2), 0, 255).astype(np.uint8)
def flow(a, b):
    d = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); d.setFinestScale(0); d.setPatchSize(8); d.setPatchStride(3); d.setVariationalRefinementIterations(5); return d.calc(a, b, None)
def warp(im, fx, inter=cv2.INTER_CUBIC):
    h, w = fx.shape[:2]; X, Y = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32)); return cv2.remap(im, X + fx[..., 0], Y + fx[..., 1], inter, borderMode=cv2.BORDER_REPLICATE)
def between(a, b):
    """the picture half way from a to b, both linear RGB float32"""
    k = .35 / max(1e-4, float(np.median(cv2.transform((a + b) / 2, np.float32([[.2126, .7152, .0722]]))))); A, B = show(a, k), show(b, k); ab, ba = flow(A, B), flow(B, A)
    # motion seen from the middle frame: carry each flow half way along itself, then let both directions agree
    fa = warp(ab, -.5 * ab, cv2.INTER_LINEAR); fb = warp(ba, -.5 * ba, cv2.INTER_LINEAR)      # at time 1/2: a -> b and b -> a
    la, lb = np.log1p(np.maximum(a, 0) * 8), np.log1p(np.maximum(b, 0) * 8)
    cand = []
    for f in (fa, -fb):   # two motion guesses; for each fetch from a (backwards) and from b (forwards)
        pa, pb = warp(la, -.5 * f), warp(lb, .5 * f); e = cv2.GaussianBlur(np.abs(pa - pb).mean(2), (0, 0), 2.0); cand.append((pa, pb, e))
    w = 1 / (1 + np.exp(np.clip(40 * (cand[0][2] - cand[1][2]), -30, 30)))[..., None]; pa = cand[0][0] * w + cand[1][0] * (1 - w); pb = cand[0][1] * w + cand[1][1] * (1 - w)
    # something uncovered on one side only: trust the side whose own flow is consistent there
    ca = np.linalg.norm(ab + warp(ba, ab, cv2.INTER_LINEAR), axis=2); cb = np.linalg.norm(ba + warp(ab, ba, cv2.INTER_LINEAR), axis=2); ca = warp(ca, -.5 * fa, cv2.INTER_LINEAR); cb = warp(cb, -.5 * fb, cv2.INTER_LINEAR)
    m = np.clip(.5 + .5 * (cb - ca) / (ca + cb + 1.0), 0, 1); m = cv2.GaussianBlur(m, (0, 0), 1.5)[..., None]; return np.maximum(np.expm1(pa * m + pb * (1 - m)) / 8, 0).astype(np.float32)
def one(job):
    f, exr, out = job
    try:
        import exrio; cv2.setNumThreads(3); t = time.time(); a, b = (np.asarray(exrio.read(os.path.join(exr, name(g)))[0], np.float32)[..., :3] for g in (f - 1, f + 1)); tmp = os.path.join(out, f"_part_{f:04d}.exr"); exrio.write(tmp, between(a, b)); os.replace(tmp, os.path.join(out, name(f))); return f, round(time.time() - t, 1), ""
    except Exception as x: return f, 0, repr(x)[:300]
def main():
    av = sys.argv[1:]; o = lambda n, d=None: av[av.index("--" + n) + 1] if "--" + n in av else d
    if "--test" in av:
        import exrio; d, f = o("test"), int(av[av.index("--test") + 2]); r = lambda g: np.asarray(exrio.read(os.path.join(d, name(g)))[0], np.float32)[..., :3]
        a, m, b = r(f - 1), r(f), r(f + 1); t = time.time(); x = between(a, b); t = time.time() - t; k = .35 / max(1e-4, float(np.median(cv2.transform(m, np.float32([[.2126, .7152, .0722]]))))); D = lambda p, q: np.abs(show(p, k).astype(float) - show(q, k)); e = D(x, m)
        print(f"GAP f{f}: filled vs real {e.mean():.2f} of 255, p99 {np.percentile(e, 99):.0f} | for comparison: repeating the frame before {D(a, m).mean():.2f}, p99 {np.percentile(D(a, m), 99):.0f}; plain mix {D((a + b) / 2, m).mean():.2f} | {t:.1f}s"); q = os.path.join(d, "filled"); os.makedirs(q, exist_ok=True); exrio.write(os.path.join(q, name(f)), x); return
    exr, out = o("exr"), o("out"); os.makedirs(out, exist_ok=True); fr = [int(x) for x in o("frames").split(",")]; have = lambda g: os.path.exists(os.path.join(exr, name(g))); jobs = [(f, exr, out) for f in fr if not have(f) and not os.path.exists(os.path.join(out, name(f))) and have(f - 1) and have(f + 1)]; lost = [f for f in fr if not have(f) and not (have(f - 1) and have(f + 1))]
    if lost: print("CANNOT FILL (no neighbours)", lost, flush=True)
    from multiprocessing import Pool
    with Pool(int(o("jobs", 3))) as p:
        for f, t, e in p.imap_unordered(one, jobs): print("FILLED" if not e else "FILLFAIL", f, t, e, flush=True)
if __name__ == "__main__": main()
