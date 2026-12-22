"""Renders the film's frames in chunks, one Blender start per chunk, and picks up where it stopped.
python lead/final.py --out final --fps 60 [--quality final] [--scale 100] [--chunk 60] [--from 0 --to 24] [--extra "--samples 96"]
Frames: renders/<out>/t_SS.SSSS.exr (scene-linear, half float). Stops by itself when the disk has less than --min-gb free,
when a chunk makes no new frame twice, or when lead/STOP exists. A frame gets its name only when it is complete, so a stopped run never leaves half a frame."""
import argparse, glob, os, shutil, subprocess, sys, time, shlex
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
a = argparse.ArgumentParser()
a.add_argument("--out", default="final"); a.add_argument("--fps", type=float, default=60); a.add_argument("--quality", default="final"); a.add_argument("--scale", default="100")
a.add_argument("--chunk", type=int, default=60); a.add_argument("--from", dest="t0", type=float, default=0); a.add_argument("--to", dest="t1", type=float, default=24)
a.add_argument("--min-gb", type=float, default=12); a.add_argument("--extra", default=""); a.add_argument("--png", action="store_true")
o = a.parse_args(); d = os.path.join(ROOT, "renders", o.out); os.makedirs(d, exist_ok=True); ext = "png" if o.png else "exr"
n = round((o.t1 - o.t0) * o.fps); ts = [o.t0 + i / o.fps for i in range(n)]
name = lambda t: os.path.join(d, f"t_{t:07.4f}.{ext}")
ok = lambda t: os.path.exists(name(t)) and os.path.getsize(name(t)) > 1000
log = open(os.path.join(ROOT, "renders", o.out + ".log"), "a", encoding="utf8", errors="replace"); idle = 0; began = time.time(); made = 0
while True:
    todo = [t for t in ts if not ok(t)]
    if not todo: print("ALL FRAMES THERE", n); break
    free = shutil.disk_usage(ROOT).free / 1e9
    if free < o.min_gb: print(f"STOP: only {free:.1f} GB free"); break
    if os.path.exists(os.path.join(ROOT, "lead", "STOP")): print("STOP file"); break
    c = todo[:o.chunk]; s = time.time()
    r = subprocess.run([sys.executable, os.path.join("shared", "run_blender.py"), "--who", "lead", "--max-min", "60", "--", "lead/shot.py", "--out", o.out, "--quality", o.quality, "--scale", o.scale,
                        "--resume", "--t", ",".join(f"{t:.6f}" for t in c)] + ([] if o.png else ["--exr"]) + shlex.split(o.extra), cwd=ROOT, stdout=log, stderr=subprocess.STDOUT)
    log.flush(); k = sum(ok(t) for t in c); made += k; left = len(todo) - k
    print(f"{time.strftime('%H:%M:%S')} {c[0]:.2f}-{c[-1]:.2f} s: {k}/{len(c)} frames, {(time.time() - s) / max(k, 1):.1f} s each, exit {r.returncode}, left {left}, about {left * (time.time() - began) / max(made, 1) / 3600:.1f} h, {free:.0f} GB free", flush=True)
    idle = idle + 1 if k == 0 else 0
    if idle == 2: print("STOP: two chunks without a new frame, see the log"); break
