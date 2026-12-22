"""Renders chosen final frames again into their own folder: python lead/redo.py <folder> <first frame> <last frame> <step> [more triples]   (frame numbers at 60 fps)"""
import subprocess, sys, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); a = sys.argv[2:]; F = sorted({i for k in range(0, len(a), 3) for i in range(int(a[k]), int(a[k + 1]) + 1, int(a[k + 2]))})
for lo in range(0, len(F), 60):
    c = F[lo:lo + 60]
    if os.path.exists(os.path.join(ROOT, "lead", "STOP")): print("STOP file"); break
    r = subprocess.run([sys.executable, "shared/run_blender.py", "--who", "lead", "--max-min", "90", "--", "lead/shot.py", "--out", sys.argv[1], "--quality", "final", "--scale", "100", "--resume", "--t", ",".join(f"{i / 60:.6f}" for i in c), "--exr", "--samples", "64" if c[0] >= 420 else "48", "--thr", "0.03"], cwd=ROOT)
    print("REDO", len(c), "frames, exit", r.returncode, flush=True)
