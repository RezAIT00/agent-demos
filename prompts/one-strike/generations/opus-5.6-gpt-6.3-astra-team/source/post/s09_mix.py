"""s09_mix.py: joins S09 rev 2 to rev 1 without a step. Frame A = all old, frame B = all new, straight line between.
  python post/s09_mix.py [--old render/frames/_old/S09_rev1_keep] [--new render/frames/S09] [--out render/graded/S09] [--a 84 --b 96]
Grades old and new A..B itself from the EXRs, with the same post/grade.json, so both sides always have the same grade and grain.
Never reads its own output: safe to run again. RUN IT AGAIN AFTER EVERY NEW GRADE OF S09 (a plain grade overwrites the mixed frames)."""
import os, sys, shutil, subprocess, argparse, tempfile, cv2, numpy as np
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); P = lambda *a: os.path.join(R, *a)
z = argparse.ArgumentParser(); z.add_argument("--old", default="render/frames/_old/S09_rev1_keep"); z.add_argument("--new", default="render/frames/S09"); z.add_argument("--out", default="render/graded/S09")
z.add_argument("--a", type=int, default=84); z.add_argument("--b", type=int, default=96); z = z.parse_args()
fs = list(range(z.a, z.b + 1)); src = {k: [P(d, f"{f:04d}.exr") for f in fs] for k, d in (("old", z.old), ("new", z.new))}
miss = [p for v in src.values() for p in v if not os.path.exists(p)]
if miss: sys.exit(f"NOT MIXED, {len(miss)} EXR missing, first {miss[0]}")
os.makedirs(P("tmp"), exist_ok=True); T = tempfile.mkdtemp(prefix="s09mix_", dir=P("tmp"))
try:
    dst = {k: [os.path.join(T, f"{k}_{f:04d}.png") for f in fs] for k in src}
    if subprocess.run([sys.executable, P("post", "grade.py"), "--shot", "S09", "--frames", ",".join(map(str, fs + fs)), "--in", *src["old"], *src["new"], "--out", *dst["old"], *dst["new"]], cwd=R).returncode: sys.exit("NOT MIXED, grade failed")   # one call = at most 4 workers
    os.makedirs(P(z.out), exist_ok=True)
    for f, a, b in zip(fs, dst["old"], dst["new"]):
        w = (f - z.a) / (z.b - z.a); x, y = cv2.imread(a, -1), cv2.imread(b, -1); o = np.rint(x * (1 - w) + y * w).astype(x.dtype)
        t = os.path.join(T, f"mix_{f:04d}.png"); cv2.imwrite(t, o, [cv2.IMWRITE_PNG_COMPRESSION, 2]); os.replace(t, P(z.out, f"{f:04d}.png"))
        d = np.abs(x.astype(int) - y); print(f"f{f} new {w:.2f}  old-new difference mean {d.mean():.3f} max {d.max()}")
finally: shutil.rmtree(T, ignore_errors=True)
print("MIXED", z.a, "to", z.b, "->", z.out)
