"""Runs inside Blender with a locked scene open. Started by farm.py:  ... -b LOCKED.blend --python render/worker.py -- S06 OUTDIR W0 1,9,17,..."""
import bpy, sys, os, json, time, traceback
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "core"))
a = sys.argv[sys.argv.index("--") + 1:]; sid, out, who = a[:3]; frames = [int(x) for x in a[3].split(",")]; opt = json.load(open(a[4], encoding="utf-8"))["settings"]
R = os.environ.get("FARM_R", os.path.join(ROOT, "render"))
def ctl():
    for _ in range(5):
        try: return json.load(open(os.path.join(R, "farm.json"), encoding="utf-8"))
        except Exception: time.sleep(.1)
    return {}
def main():
    sys.path.insert(0, os.path.join(ROOT, "render")); import finalset
    s = bpy.context.scene; r = s.render; finalset.apply(s, opt)          # opt = settings frozen when the shot was locked
    log = os.path.join(R, "log", sid + ".csv")
    if os.environ.get("FARM_LEASE"): sys.path.insert(0, os.path.join(ROOT, "tools")); import qlock; main.held = qlock.lease(90); print("GPU alone", len(main.held))   # timing runs
    for f in frames:
        c = ctl()
        if c.get("pause") or sid in c.get("hold", []) or sid in (c.get("preempt") or []) or who in (c.get("recycle") or []): print("WORKER stops on request"); return
        dst = os.path.join(out, f"{f:04d}.exr"); lock = os.path.join(out, f"{f:04d}.lock")
        if os.path.exists(dst): continue
        try: fd = os.open(lock, os.O_CREAT | os.O_EXCL | os.O_WRONLY); os.write(fd, who.encode()); os.close(fd)
        except FileExistsError: continue
        if os.path.exists(dst): os.remove(lock); continue       # the other worker finished it just now
        t = time.time(); s.frame_set(f); tmp = os.path.join(out, f"_tmp_{who}_{f:04d}.exr"); r.filepath = tmp
        bpy.ops.render.render(write_still=True)
        if not os.path.exists(tmp) or os.path.getsize(tmp) < 20000: raise RuntimeError(f"frame {f}: no or tiny file")
        if opt.get("_despeckle"):                                # lone render dots on smooth steel; if it fails the frame stays as rendered
            import subprocess; c2 = tmp[:-4] + "_d.exr"; q = subprocess.run([os.path.join(ROOT, "venv", "Scripts", "python.exe"), os.path.join(ROOT, "render", "despeckle.py"), tmp, c2], capture_output=True, text=True, timeout=60); print("DESPECKLE", (q.stdout + q.stderr[-300:]).strip(), flush=True)
            if q.returncode == 0 and os.path.exists(c2) and os.path.getsize(c2) > .8 * os.path.getsize(tmp): os.replace(c2, tmp)
        os.replace(tmp, dst); os.remove(lock); dt = time.time() - t
        open(log, "a").write(f"{time.strftime('%H:%M:%S')},{who},{f},{dt:.2f}\n"); print(f"DONE {sid} {f} {dt:.1f}s", flush=True)
def bye(rc):
    if getattr(main, "held", None) is not None: import qlock; qlock.unlease(main.held)
    sys.stdout.flush(); os._exit(rc)
try: main(); bye(0)
except BaseException: traceback.print_exc(); bye(3)
