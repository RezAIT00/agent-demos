"""python world/slowmo/check.py      every picture in slow/real against its neighbours: is its brightness (whole picture and 16x9 tiles), sharpness and distance between theirs? Prints only what stands out; results are kept, so only new pictures are measured."""
import os, sys, json, glob, subprocess, numpy as np
from concurrent.futures import ThreadPoolExecutor
P = "world/cache/slow_check.json"; O = json.load(open(P)) if os.path.exists(P) else {}
def im(p): return np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-threads", "1", "-i", p, "-vf", "scale=960:540:flags=area", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True).stdout, np.uint8).reshape(540, 960, 3).astype(np.float32)
def one(f):
    p = float(f[-11:-4]); i = int(p); t = p - i; a, m, b = im(f"renders/frames_png/film_{i:04d}.png"), im(f), im(f"renders/frames_png/film_{i + 1:04d}.png"); d = lambda x, y: float(np.abs(x - y).mean()); T = lambda x: x.reshape(9, 60, 16, 60, 3).mean((1, 3, 4)); s = lambda x: float(np.abs(np.diff(x.mean(2), axis=1)).mean()); A, M, B = T(a), T(m), T(b)
    out = np.maximum(np.maximum(np.minimum(A, B) - M, M - np.maximum(A, B)), 0)                      # how far a tile is brighter or darker than both neighbours
    return p, dict(ab=d(a, b), am=d(a, m), mb=d(m, b), bright=[float(x.mean()) for x in (a, m, b)], sharp=[s(a), s(m), s(b)], tile=float(out.max()), at=[int(v) for v in np.unravel_index(out.argmax(), out.shape)], tab=float(np.abs(A - B).max()), low=float(M.min()))
new = [f for f in sorted(glob.glob("slow/real/film_*.png")) if f"{float(f[-11:-4]):.2f}" not in O]
with ThreadPoolExecutor(6) as X:
    for p, r in X.map(one, new): O[f"{p:.2f}"] = r
json.dump(O, open(P, "w")); n = 0
for k, r in sorted(O.items(), key=lambda x: float(x[0])):
    a, m, b = r["bright"]; w = []; sl, sm, sh = r["sharp"]
    if max(min(a, b) - m, m - max(a, b)) > 1.2: w.append(f"brightness {a:.1f} {m:.1f} {b:.1f}")
    if r["tile"] > 14 and r["tile"] > .5 * r["tab"]: w.append(f"tile {r['at']} {r['tile']:.0f} outside its neighbours (they differ by up to {r['tab']:.0f})")
    if not .90 * min(sl, sh) < sm < 1.10 * max(sl, sh): w.append(f"sharpness {sl:.2f} {sm:.2f} {sh:.2f}")
    if max(r["am"], r["mb"]) > 1.12 * r["ab"]: w.append(f"further from a neighbour ({r['am']:.1f} {r['mb']:.1f}) than they are from each other ({r['ab']:.1f})")
    if w: n += 1; print(k, "; ".join(w))
print(len(O), "pictures measured,", len(new), "new,", n, "stand out")
